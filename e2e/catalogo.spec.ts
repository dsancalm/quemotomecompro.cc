import { expect, type Locator, type Page, test } from '@playwright/test';
import { violations } from './axe';

const total = (page: Page) => page.locator('.toolbar [role=status]');
/** Debajo del podio de una lista, los filtros se ponen en marcha al llegar a ellos. */
const ready = async (page: Page) => {
  await page.locator('.explorer').evaluate((list) => list.scrollIntoView());
  await page.locator('.explorer[data-live]').waitFor();
};

/** Abre los filtros, que en el móvil están en un panel. */
async function filters(page: Page, isMobile: boolean) {
  await ready(page);
  if (!isMobile) return page.getByRole('complementary', { name: 'Filtros' });
  await page.getByRole('button', { name: /^Filtros/ }).click();
  return page.getByRole('dialog', { name: 'Filtros' });
}

test('filtra todo el catálogo por tipo, potencia y marca', async ({
  page,
  isMobile,
}) => {
  await page.goto('./catalogo/');
  const before = await total(page).textContent();
  const panel = await filters(page, isMobile);
  await panel.getByRole('checkbox', { name: /^Naked/ }).check();
  await panel.getByRole('textbox', { name: 'Potencia: desde' }).fill('100');
  await page.keyboard.press('Tab');
  await panel.getByText(/^Más filtros/).click();
  await panel.getByText('Marca', { exact: true }).click();
  await panel.getByRole('searchbox', { name: 'Buscar en marca' }).fill('duc');
  await panel.getByRole('checkbox', { name: /^Ducati/ }).check();
  await expect(page).toHaveURL(/\?tipo=naked&marca=Ducati&potencia=100-$/);
  expect(await violations(page)).toEqual([]);
  if (isMobile) await panel.getByRole('button', { name: /^Ver \d+/ }).click();
  await expect(total(page)).not.toHaveText(before ?? '');
  for (const name of await page.locator('.card h3').allTextContents())
    expect(name).toMatch(/^Ducati/);
});

// La cabecera, la barra y la respuesta no deben ocupar la pantalla entera de un móvil.
test('al buscar se ve la primera moto sin deslizar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    './catalogo/?q=scooter barato que gaste poco con el carnet de coche',
  );
  await expect(page.locator('.summary')).not.toContainText('Buscando');
  const dock = await page.locator('.dock').boundingBox();
  const name = await page.locator('.card h3').first().boundingBox();
  expect((name?.y ?? 0) + (name?.height ?? 0)).toBeGreaterThan(0);
  expect((name?.y ?? 0) + (name?.height ?? 0)).toBeLessThan(dock?.y ?? 0);
  // El titular es la frase escrita, y no «Resultados».
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'scooter barato que gaste poco con el carnet de coche',
  );
  await page.getByRole('button', { name: /^Quitar «scooter/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Todas las motos',
  );
});

// Si el grupo está plegado, no se encuentra el filtro que ya está puesto.
// La primera crece con las de al lado, y con una sola no había nada que la hiciera crecer.
for (const query of ['mt-07', 'ducati superleggera v4', 'yamaha r9'])
  test(`la foto de «${query}» se ve aunque sea la única`, async ({ page }) => {
    for (const width of [390, 820, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`./catalogo/?q=${query}`);
      const card = page.locator('.cards > .card').first();
      await expect(card.locator('.tile')).toBeVisible();
      const tile = await card.locator('.tile').boundingBox();
      const name = await card.getByRole('heading').boundingBox();
      expect(tile?.height).toBeGreaterThan(120);
      const photo = card.locator('.tile img');
      if (await photo.isVisible()) {
        expect((await photo.boundingBox())?.height).toBeGreaterThan(80);
        expect(name?.y).toBeGreaterThanOrEqual(
          (tile?.y ?? 0) + (tile?.height ?? 0),
        );
      }
    }
  });

test('la estatura escrita en una búsqueda la usa después la ficha', async ({
  page,
}) => {
  await page.goto('./catalogo/?q=mido 1,60 y tengo el A2');
  await page.locator('.cards h3 a').first().click();
  await page.waitForURL('**/motos/**');
  expect(await page.evaluate(() => localStorage.stature)).toBe('160');
});

test('los grupos con algo elegido salen abiertos', async ({
  page,
  isMobile,
}) => {
  await page.goto('./catalogo/?cilindros=2');
  const panel = await filters(page, isMobile);
  const box = panel.getByRole('checkbox', { name: /^2/ });
  await expect(box).toBeVisible();
  // Quitarlo no lo cierra mientras se está usando.
  await box.uncheck();
  await expect(page).toHaveURL(/catalogo\/$/);
  await expect(box).toBeVisible();
  await expect(
    panel.getByRole('searchbox', { name: 'Buscar en marca' }),
  ).toBeHidden();
});

test('el control de la potencia filtra al arrastrarlo', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Con el dedo se prueba igual que con el ratón.');
  await page.goto('./catalogo/');
  await ready(page);
  const thumb = page.locator('.range .thumb').first();
  await thumb.scrollIntoViewIfNeeded();
  const box = await thumb.boundingBox();
  if (!box) throw new Error('El control no se ve');
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 130, y, { steps: 5 });
  // Mientras se arrastra no cambia la lista. Se calcula una sola vez, al soltar.
  await expect(page).not.toHaveURL(/potencia/);
  await page.mouse.up();
  await expect(page).toHaveURL(/\?potencia=\d+-$/);
});

test('una lista llega hasta su última moto, no solo a 12', async ({ page }) => {
  await page.goto('./listas/para-viajar/');
  await ready(page);
  const count = Number((await total(page).textContent())?.match(/\d+/)?.[0]);
  expect(count).toBeGreaterThan(12);
  // Las 12 primeras van aparte y no se repiten debajo.
  await expect(page.locator('.podium .card')).toHaveCount(12);
  const more = page.getByRole('button', { name: 'Ver más motos' });
  while (await more.isVisible()) await more.click();
  await expect(page.locator('.card')).toHaveCount(count);
});

test('al volver de una ficha se sigue donde se estaba', async ({ page }) => {
  await page.goto('./catalogo/?tipo=trial,cross');
  await ready(page);
  await page.getByRole('button', { name: 'Ver más motos' }).click();
  const card = page.locator('.card h3 a').nth(60);
  await card.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => scrollY);
  await card.click();
  await page.waitForURL('**/motos/**');
  await page.goBack();
  await expect
    .poll(() => page.evaluate((y) => Math.abs(scrollY - y), scrolled))
    .toBeLessThan(20);
  await expect(page.locator('.card')).not.toHaveCount(24);
});

test('al recargar se sigue donde se estaba', async ({ page }) => {
  await page.goto('./catalogo/');
  await ready(page);
  const more = page.getByRole('button', { name: 'Ver más motos' });
  await more.click();
  await more.click();
  await page.locator('.card h3 a').nth(110).scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => scrollY);
  await page.reload();
  await expect
    .poll(() => page.evaluate((y) => Math.abs(scrollY - y), scrolled))
    .toBeLessThan(20);
});

// Con una conexión lenta, la lista llega cuando ya se está mirando otra parte de la página.
test('al recargar, la lista no mueve a quien ya se ha movido', async ({
  page,
}) => {
  await page.goto('./catalogo/');
  await ready(page);
  await page.evaluate(() => scrollTo(0, 3000));
  let arrive = () => {};
  const late = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  await page.route('**/indice.json*', async (route) => {
    await late;
    await route.continue();
  });
  await page.reload();
  await page.locator('.explorer .card').first().waitFor();
  await page.evaluate(() => {
    dispatchEvent(new WheelEvent('wheel'));
    scrollTo(0, 200);
  });
  arrive();
  await ready(page);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBeLessThan(400);
});

test('en una lista se vuelve a sus filtros sin que se mueva', async ({
  page,
}) => {
  await page.goto('./listas/electricas/');
  await ready(page);
  const before = (await total(page).textContent()) ?? '';
  const top = async () =>
    (await page.locator('.results').boundingBox())?.y ?? 0;
  await page.locator('.toolbar').scrollIntoViewIfNeeded();
  const start = await top();
  const back = page.getByRole('button', { name: 'Volver a los de la lista' });
  await expect(back).toBeHidden();
  await page
    .getByRole('button', { name: 'Quitar Eléctrica', exact: true })
    .click();
  await expect(total(page)).not.toHaveText(before);
  await expect(back).toBeInViewport({ ratio: 1 });
  expect(await top()).toBeCloseTo(start, 0);
  await back.click();
  await expect(total(page)).toHaveText(before);
  await expect(page).toHaveURL(/listas\/electricas\/$/);
  await expect(back).toBeHidden();
});

// La marca está en el titular y en la dirección. Al quitarla, la página hablaría de otras motos.
test('en la página de una marca se filtra sin salir de ella', async ({
  page,
  isMobile,
}) => {
  await page.goto('./marcas/yamaha/');
  const panel = await filters(page, isMobile);
  await panel.getByRole('checkbox', { name: /^Naked/ }).check();
  await expect(page).toHaveURL(/marcas\/yamaha\/\?tipo=naked$/);
  await expect(panel.getByText('Marca', { exact: true })).toHaveCount(0);
  if (isMobile) await panel.getByRole('button', { name: /^Ver \d+/ }).click();
  await expect(page.getByRole('button', { name: 'Quitar Yamaha' })).toHaveCount(
    0,
  );
  for (const name of await page.locator('.explorer .card h3').allTextContents())
    expect(name).toMatch(/^Yamaha/);
});

// El mapa se descarga aparte, y al volver atrás la lista sigue donde estaba.
test('la vista de mapa se abre y se cierra con Atrás', async ({ page }) => {
  await page.goto('./catalogo/?tipo=naked');
  await ready(page);
  await page.getByText('Mapa', { exact: true }).click({ force: true });
  await expect(page).toHaveURL(/vista=mapa$/);
  await expect(page.locator('.bike-map[data-ready]')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.explorer .card').first()).toBeVisible();
});

test('Atrás deshace el último filtro', async ({ page }) => {
  await page.goto('./catalogo/?tipo=naked&carnet=A2');
  await ready(page);
  const both = await total(page).textContent();
  await page.getByRole('button', { name: 'Quitar Naked' }).click();
  await expect(total(page)).not.toHaveText(both ?? '');
  await page.goBack();
  await expect(total(page)).toHaveText(both ?? '');
});

// La lista se rehace después de pintar, y el botón pulsado desaparece con ella.
test('al quitar un filtro sin resultados, el foco pasa al recuento', async ({
  page,
}) => {
  await page.goto('./catalogo/?tipo=trial&velocidad=250-');
  await ready(page);
  await page.getByRole('button', { name: /^Quitar «Velocidad/ }).press('Enter');
  await expect(page.locator('.card').first()).toBeVisible();
  await expect(total(page)).toBeFocused();
});

test('en el móvil, Atrás cierra los filtros y conserva lo elegido', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador los filtros no se abren.');
  await page.goto('./');
  await page.goto('./catalogo/');
  const all = await total(page).textContent();
  const panel = await filters(page, isMobile);
  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/catalogo\/$/);

  // Desde el medio de la lista, varios filtros seguidos cuentan como un solo paso.
  await page.evaluate(() => scrollTo(0, 3000));
  await filters(page, isMobile);
  await panel.getByRole('checkbox', { name: /^Naked/ }).check();
  await panel.getByRole('checkbox', { name: /^A2/ }).check();
  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/\?tipo=naked&carnet=A2$/);
  await expect(total(page)).toBeInViewport();
  await page.goBack();
  await expect(total(page)).toHaveText(all ?? '');

  // Cerrarlo sin cambiar nada no añade un paso.
  await filters(page, isMobile);
  await panel.getByRole('button', { name: 'Cerrar los filtros' }).click();
  await expect(panel).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => history.state?.shown))
    .toBeDefined();
  await page.goBack();
  await expect(page.locator('.hero')).toBeVisible();
});

// Debajo de la cabecera de la página no cabe ninguna moto, y solo se vería cambiar el recuento.
test('en un móvil pequeño, al cerrar los filtros se ve la primera moto', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador los filtros no se abren.');
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('./catalogo/');
  const panel = await filters(page, isMobile);
  await panel.getByRole('checkbox', { name: /^Naked/ }).check();
  await panel.getByRole('button', { name: /^Ver \d+/ }).click();
  const dock = await page.locator('.dock').boundingBox();
  await expect
    .poll(async () => {
      const shot = await page.locator('.card .tile').first().boundingBox();
      return (shot?.y ?? 0) + (shot?.height ?? 0) * 0.9;
    })
    .toBeLessThanOrEqual(dock?.y ?? 0);
});

// Si el panel se cerrara antes de aplicar el límite, este se perdería sin avisar.
for (const { control, change } of [
  {
    control: 'el campo',
    change: (panel: Locator) =>
      panel.getByRole('textbox', { name: 'Potencia: desde' }).fill('100'),
  },
  {
    control: 'el control',
    change: (panel: Locator) =>
      panel.getByRole('slider', { name: 'Potencia, mínimo' }).press('ArrowUp'),
  },
])
  for (const [way, close] of [
    ['Atrás', (page: Page) => page.goBack()],
    ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ] as const)
    test(`en el móvil, ${way} aplica lo que se acaba de poner en ${control}`, async ({
      page,
      isMobile,
    }) => {
      test.skip(!isMobile, 'En el ordenador los filtros no se abren.');
      await page.goto('./listas/');
      await page.goto('./catalogo/');
      const all = await total(page).textContent();
      const panel = await filters(page, isMobile);
      await change(panel);
      await close(page);
      await expect(panel).toBeHidden();
      await expect(page).toHaveURL(/catalogo\/\?potencia=\d+-$/);
      await expect(total(page)).not.toHaveText(all ?? '');
    });

// Sin animación, el panel desaparece antes de que se retire su paso del historial.
test('con menos movimiento, Escape también aplica lo que se acaba de escribir', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador los filtros no se abren.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./listas/');
  await page.goto('./catalogo/');
  const panel = await filters(page, isMobile);
  await panel.getByRole('textbox', { name: 'Potencia: desde' }).fill('70');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/catalogo\/\?potencia=70-$/);
  await page.goBack();
  await expect(page).toHaveURL(/catalogo\/$/);
});

// En «A la venta desde 2025», los dos tiradores están casi juntos, y uno tapaba al otro.
test('con los dos tiradores juntos se puede bajar el mínimo', async ({
  page,
  isMobile,
}) => {
  await page.goto('./catalogo/?anos=2025-');
  const panel = await filters(page, isMobile);
  const thumb = panel
    .locator('details[open]', { hasText: 'Años a la venta' })
    .locator('.thumb')
    .first();
  await thumb.scrollIntoViewIfNeeded();
  const box = await thumb.boundingBox();
  if (!box) throw new Error('No se ve el tirador');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 80, y, { steps: 8 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\?anos=20[01]\d-$/);
});

test('«Saltar a las motos» no recoge la lista', async ({ page, isMobile }) => {
  test.skip(isMobile, 'En el móvil los filtros no están antes de la lista.');
  await page.goto('./catalogo/?tipo=naked');
  await ready(page);
  await page.getByRole('button', { name: 'Ver más motos' }).click();
  await expect(page.locator('.card')).toHaveCount(72);
  await page.getByRole('link', { name: 'Saltar a las motos' }).press('Enter');
  await expect(page).toHaveURL(/#motos$/);
  await expect(page.locator('.card')).toHaveCount(72);
});

// Al salir del campo se aplica el límite y la lista de filtros se mueve. El clic debe llegar a la casilla.
for (const [from, limit, option, key] of [
  [3000, '70', 'Naked', 'naked'],
  [0, '100', 'Trail', 'adventure'],
] as const)
  test(`se puede marcar «${option}» justo después de escribir un límite`, async ({
    page,
    isMobile,
  }) => {
    await page.goto('./catalogo/');
    const panel = await filters(page, isMobile);
    if (!isMobile) await page.evaluate((y) => scrollTo(0, y), from);
    await panel.getByRole('textbox', { name: 'Potencia: desde' }).fill(limit);
    const name = panel.getByText(option, { exact: true });
    await name.scrollIntoViewIfNeeded();
    const box = await name.boundingBox();
    if (!box) throw new Error(`No se ve ${option}`);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    if (isMobile) await page.touchscreen.tap(x, y);
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      // Más que la pausa del teclado, para que no se aplique mientras se pulsa.
      await page.waitForTimeout(600);
      await page.mouse.up();
    }
    await expect(page).toHaveURL(new RegExp(`tipo=${key}&potencia=${limit}-$`));
  });

test('en el móvil, los filtros y el orden siguen a mano al bajar', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador los filtros están al lado.');
  await page.goto('./catalogo/');
  await ready(page);
  await page.evaluate(() => scrollTo(0, 1500));
  await expect(page.getByRole('button', { name: 'Filtros' })).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole('combobox')).toBeInViewport({ ratio: 1 });
});

test('la tabla enseña la columna que la ordena', async ({ page }) => {
  await page.goto('./catalogo/?vista=tabla&orden=autonomia');
  await ready(page);
  await expect(page.locator('.listing [aria-sort]')).toBeInViewport({
    // Al ancho de las columnas le quedan décimas de píxel.
    ratio: 0.99,
  });
});

// Sin los títulos no se sabría de qué dato es cada cifra.
test('al bajar por la tabla se siguen viendo los títulos', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el móvil, cada cifra lleva su unidad.');
  await page.goto('./catalogo/?vista=tabla');
  await ready(page);
  await page.evaluate(() => scrollTo(0, 600));
  await expect(
    page.getByRole('columnheader', { name: /^Potencia/ }),
  ).toBeInViewport({ ratio: 1 });
});

test('Atrás y Adelante conservan las motos cargadas', async ({ page }) => {
  await page.goto('./catalogo/?tipo=naked,sport');
  await ready(page);
  await page.getByRole('button', { name: 'Quitar Naked' }).click();
  await page.goBack();
  await page.getByRole('button', { name: 'Ver más motos' }).click();
  await expect(page.locator('.card')).toHaveCount(72);
  await page.goForward();
  await expect(page.locator('.card')).toHaveCount(24);
  await page.goBack();
  await expect(page.locator('.card')).toHaveCount(72);
});

test('la autoría de cada foto se abre en su «i»', async ({ page }) => {
  await page.goto('./catalogo/?foto=si');
  await ready(page);
  const card = page.locator('.card').first();
  await card.getByText('Foto:').waitFor({ state: 'hidden' });
  await card.locator('.credit summary').click();
  await expect(card.getByText('Foto:')).toBeVisible();
  await expect(card.locator('.credit a')).toHaveAttribute('rel', 'license');
  // Al abrir otra, la anterior se cierra.
  await page.locator('.credit summary').nth(1).click();
  await expect(card.getByText('Foto:')).toBeHidden();
});

// El dato que falta se conoce al llegar el catálogo, y la lista bajaría cuando ya se está mirando.
test('la explicación del precio y el dato que falta no empujan la lista', async ({
  page,
}) => {
  let arrive = () => {};
  const arrival = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  await page.route('**/indice.json*', async (route) => {
    await arrival;
    await route.continue();
  });
  await page.goto('./catalogo/?precio=-6000&asiento=-800');
  const note = page.getByText(/Tarifa en Países Bajos/).last();
  await expect(note).toBeVisible();
  const topOf = async () => (await page.locator('.results').boundingBox())?.y;
  const before = await topOf();
  arrive();
  await expect(page.getByText(/^A otras \d+ les falta/)).toBeAttached();
  expect(await topOf()).toBeCloseTo(before ?? 0, 0);
});

test('si el catálogo tarda, ya se ven las primeras motos', async ({ page }) => {
  await page.route('**/indice.json*', () => {});
  await page.goto('./listas/para-curvas/');
  await expect(page.locator('.card h3').first()).toBeVisible();
  await expect(total(page)).toHaveText(/^\d+ motos$/);
});

// Sin el botón para reintentar, la página se quedaría en blanco.
for (const path of ['./catalogo/?q=naked', './comparar/?q=z900 vs cb650r'])
  test(`si el buscador no se descarga, ${path} se puede reintentar`, async ({
    page,
  }) => {
    await page.route('**/answer.*.js', (route) => route.abort());
    await page.goto(path);
    await expect(
      page.getByText('No se ha podido cargar el buscador'),
    ).toBeVisible();
    await page.unroute('**/answer.*.js');
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.locator('.card, .lane').first()).toBeVisible();
  });

// Con un corte de cobertura o un HTML guardado de una versión anterior, la espera no acabaría nunca.
for (const [path, file] of [
  ['./catalogo/', 'Explorer'],
  ['./catalogo/?tipo=naked', 'Explorer'],
  ['./listas/para-viajar/?orden=peso', 'client'],
  ['./comparar/', 'Comparator'],
  ['./comparar/?q=z900 vs cb650r', 'Comparator'],
] as const)
  test(`si ${file} no se descarga, ${path} se puede reintentar`, async ({
    page,
  }) => {
    await page.route(`**/${file}.*.js*`, (route) => route.abort());
    await page.goto(path);
    if (path.includes('listas/'))
      await page.locator('.toolbar').scrollIntoViewIfNeeded();
    await expect(page.getByRole('alert')).toContainText(
      'No se ha podido cargar la página.',
    );
    await expect(page.locator('html')).not.toHaveAttribute('data-pending');
    // Sin filtrar, la lista no sería la que pide la dirección.
    await expect(page.locator('.results, .comparator')).toHaveCount(
      path.includes('?') ? 0 : 1,
    );
    expect(await violations(page)).toEqual([]);
    await page.unroute(`**/${file}.*.js*`);
    await page.getByRole('button', { name: 'Reintentar' }).click();
    if (path.includes('listas/')) await ready(page);
    await expect(
      page.locator('.explorer[data-live], .comparator [role=combobox]').first(),
    ).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

test('si el catálogo falla, una búsqueda se puede reintentar', async ({
  page,
}) => {
  await page.route('**/indice.json*', (route) => route.abort());
  await page.goto('./catalogo/?q=naked');
  await expect(
    page.getByRole('heading', { name: /No se ha podido cargar/ }),
  ).toBeVisible();
  await page.unroute('**/indice.json*');
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.locator('.card').first()).toBeVisible();
});

test('con los filtros abiertos se sigue anunciando cuántas motos quedan', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador los filtros están al lado.');
  await page.goto('./catalogo/');
  await filters(page, isMobile);
  const isHidden = (part: string) =>
    page
      .locator(part)
      .evaluate((node) => Boolean(node.closest('[aria-hidden=true]')));
  await expect.poll(() => isHidden('.results')).toBe(true);
  expect(await isHidden('.toolbar [role=status]')).toBe(false);
});

test('se puede saltar de los filtros a las motos', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el móvil los filtros están en un panel.');
  await page.goto('./catalogo/');
  await ready(page);
  const skip = page.getByRole('link', { name: 'Saltar a las motos' });
  await skip.focus();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('combobox', { name: 'Ordenar por' }),
  ).toBeFocused();
});

test('Escape cierra la autoría y devuelve el foco a su «i»', async ({
  page,
}) => {
  await page.goto('./catalogo/?foto=si');
  await ready(page);
  const credit = page.locator('.card .credit').first();
  await credit.locator('summary').click();
  await credit.locator('a').focus();
  await page.keyboard.press('Escape');
  await expect(credit.getByText('Foto:')).toBeHidden();
  await expect(credit.locator('summary')).toBeFocused();
});

// Los botones van en una fila propia, y la «i», debajo de la foto.
test('en una tarjeta estrecha nada tapa la moto', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador las tarjetas son anchas.');
  await page.goto('./catalogo/?tipo=scooter&foto=si');
  await ready(page);
  const card = page.locator('.card:has(.tile:not(.tone-photo))').first();
  const boxOf = async (part: string) => {
    const box = await card.locator(part).boundingBox();
    if (!box) throw new Error(`No se ve ${part}`);
    return box;
  };
  const shot = await boxOf('.shot');
  for (const part of ['.compare', '.place']) {
    const { y, height } = await boxOf(part);
    expect(y + height).toBeLessThanOrEqual(shot.y + 0.5);
  }
  expect((await boxOf('.credit summary')).y).toBeGreaterThanOrEqual(
    shot.y + shot.height,
  );
});

// Si la tabla no se desplazara, el botón enfocado quedaría detrás del nombre de la moto.
test('la columna fija de la tabla no tapa el botón que recibe el foco', async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await page.goto('./catalogo/?vista=tabla&orden=autonomia');
  await ready(page);
  await page.locator('.listing thead button').last().focus();
  for (let index = 0; index < 3; index += 1) {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const button = page.locator('.listing .compare').nth(index);
    await expect(button).toBeFocused();
    await expect
      .poll(() =>
        button.evaluate((node) => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return node.contains(
            document.elementFromPoint(x + width / 2, y + height / 2),
          );
        }),
      )
      .toBe(true);
  }
});

test('en el móvil, el filtro activo que recibe el foco se ve entero', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador ocupan varias filas.');
  await page.goto(
    './catalogo/?tipo=naked,sport,touring&carnet=A&potencia=100-&peso=-250',
  );
  await ready(page);
  const chips = page.locator('.chips button');
  await chips.first().focus();
  const count = await chips.count();
  for (let index = 0; index < count; index += 1) {
    await expect(chips.nth(index)).toBeFocused();
    await expect(chips.nth(index)).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab');
  }
});

// Si los botones del panel fueran fijos, entre ellos y la cabecera no cabría ningún filtro.
test('con la página muy ampliada, los filtros se pueden usar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto('./catalogo/?asiento=-800&precio=3000-9000');
  const panel = await filters(page, true);
  await expect(panel.getByText(/les falta algún dato/)).toBeAttached();
  await panel.getByRole('checkbox', { name: /^Trail/ }).focus();
  const row = panel.locator('label', { hasText: 'Trail' });
  await expect(row).toBeInViewport({ ratio: 1 });
  await panel.getByRole('button', { name: /^Ver \d+/ }).click();
  await expect(panel).toBeHidden();
});

// Al girar, el navegador sigue a lo que había arriba. Si la barra de los filtros dejara de ser fija,
// llevaría la página al principio.
test('al girar el móvil, la página no vuelve arriba', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./catalogo/');
  await ready(page);
  await page.evaluate(() => scrollTo(0, 2000));
  await page.waitForFunction(() => scrollY > 1900);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.toolbar')).not.toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(1500);
});

// Debajo de la columna fija de los nombres, 2458 cc se leería como 458.
test('en la tabla, la columna que ordena se ve entera', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./catalogo/?vista=tabla&orden=cilindrada');
  await ready(page);
  const edges = () =>
    page.evaluate(() => {
      const names = document.querySelector('.listing tbody th');
      const active = document.querySelector('.listing [aria-sort]');
      return (
        (active?.getBoundingClientRect().left ?? 0) -
        (names?.getBoundingClientRect().right ?? 0)
      );
    });
  await expect.poll(edges).toBeGreaterThanOrEqual(0);
});
