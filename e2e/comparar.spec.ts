import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { mmPerPixel } from '../src/bike/scale';
import { readCatalog } from '../src/catalog/store';
import { violations } from './axe';

test('aparta dos motos de sitios distintos y las compara', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900, 2017' })
    .click();
  await page.goto('./listas/mas-vendidas/');
  await page.locator('.card .compare').first().click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  await expect(tray).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await tray.getByRole('link', { name: 'Comparar 2' }).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  // Mientras se muestra la comparativa, la barra no es necesaria.
  await expect(tray).toBeHidden();
});

test('añade motos escribiendo su nombre, hasta cuatro', async ({ page }) => {
  // La lista se abre sin estilos que bloquee la política de contenido.
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('./comparar/');
  for (const [name, model] of [
    ['mt07', 'MT-07'],
    ['z650', 'Z650'],
    ['sv 650', 'SV650'],
    ['cb650r', 'CB650R'],
  ] as const) {
    await page.getByRole('combobox').pressSequentially(name);
    await page.getByRole('option').first().click();
    await expect(page.locator('.versus h3', { hasText: model })).toBeVisible();
    // Se puede seguir con el teclado desde donde se estaba.
    await expect(page.locator(':focus')).toHaveAccessibleName(
      model === 'CB650R' ? /^Quitar Yamaha MT-07/ : 'Añadir otra moto',
    );
  }
  await expect(page.getByRole('combobox')).toHaveCount(0);
  expect(errors).toEqual([]);
  await expect(page.locator('.verdict').first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.goBack();
  await expect(page.getByRole('columnheader')).toHaveCount(3);
});

// La foto se adelanta a la página. Si no es la misma que pide la moto, el móvil descarga dos.
test('cada moto de un enlace descarga una sola foto', async ({ page }) => {
  const photos: string[] = [];
  page.on('request', (request) => {
    if (/\/(?:photos|mediana)\/.*\.webp$/.test(request.url()))
      photos.push(request.url().split('/').at(-1) ?? '');
  });
  await page.goto(
    './comparar/?id=honda-cb650f-2014&id=ducati-monster-797-2017',
  );
  await expect(page.locator('.versus .shot img')).toHaveCount(2);
  await page.waitForLoadState('networkidle');
  const shown = await page
    .locator('.versus .shot img')
    .evaluateAll((images: HTMLImageElement[]) =>
      images.map(({ currentSrc }) => currentSrc.split('/').at(-1)),
    );
  for (const name of shown)
    expect(photos.filter((one) => one === name)).toHaveLength(1);
});

// Si se vieran las comparativas propuestas, la página cambiaría entera al llegar el catálogo.
test('con motos apartadas no se enseña antes el comparador vacío', async ({
  page,
}) => {
  await page.route('**/indice.json*', () => {});
  const duels = page.getByRole('heading', { name: 'Las dudas de siempre' });
  await page.goto('./comparar/');
  await expect(duels).toBeVisible();
  await page.evaluate(() => {
    localStorage.garage = JSON.stringify([
      { id: 'yamaha-mt-07-2014', name: 'Yamaha MT-07' },
    ]);
  });
  await page.reload();
  await expect(duels).toBeHidden();
  await page.unroute('**/indice.json*');
  await page.reload();
  await expect(
    page.getByRole('columnheader', { name: /^Yamaha MT-07/ }),
  ).toBeVisible();
});

// Al volver se debe ver la comparativa anterior, y no la moto recién quitada ni las de la barra.
test('«Atrás» deshace cada cambio, también en la barra', async ({ page }) => {
  const parked = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('garage') ?? '[]').length,
    );
  const shows = async (count: number) => {
    await expect(page.locator('.versus h3')).toHaveCount(count);
    await expect.poll(parked).toBe(count);
  };
  const pick = async (name: string) => {
    await page.getByRole('combobox').pressSequentially(name);
    await page.getByRole('option').first().click();
  };
  await page.goto('./comparar/');
  await pick('mt07');
  await shows(1);
  await pick('z650');
  await shows(2);
  await page.goBack();
  await shows(1);
  await page.goBack();
  await shows(0);
  await page.goForward();
  await shows(1);
  // Las motos que venían de la barra también quedan en la dirección.
  await page.goto('./comparar/');
  await shows(1);
  await page.getByRole('button', { name: /^Quitar/ }).click();
  await shows(0);
  await page.goBack();
  await shows(1);
});

// Con doce opciones, tres de cada cuatro Vespa no aparecerían y nada lo diría.
test('ofrece todas las motos con ese nombre o dice que hay más', async ({
  page,
}) => {
  await page.goto('./comparar/');
  const field = page.getByRole('combobox');
  const more = page.getByText('Hay más motos. Escribe el año o la cilindrada.');
  await field.pressSequentially('honda');
  await expect(page.getByRole('option')).toHaveCount(50);
  await expect(more).toBeVisible();
  await field.fill('vespa');
  await expect(more).toBeHidden();
  expect(await page.getByRole('option').count()).toBeGreaterThan(12);
});

test('una comparativa impresa se lee sin los fondos', async ({ page }) => {
  await page.goto('./comparar/?q=z900 vs cb650r');
  const verdict = page.locator('.verdict').first();
  await verdict.waitFor();
  await page.emulateMedia({ media: 'print' });
  await expect(verdict).toHaveCSS('color', 'rgb(5, 6, 8)');
  await expect(page.locator('.foot')).toBeHidden();
  await expect(page.locator('.versus .space')).toBeHidden();
});

test('se elige con el teclado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'En el móvil no hay flechas.');
  await page.goto('./comparar/');
  await page.getByRole('combobox').pressSequentially('africa twin');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(
    page.locator('.versus h3', { hasText: 'Africa Twin' }),
  ).toBeVisible();
});

test('una ficha lleva a compararla con otra parecida', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('link', { name: /^Compararlas/ })
    .first()
    .click();
  await expect(
    page.getByRole('columnheader', { name: /^Kawasaki Z900/ }),
  ).toBeVisible();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
});

test('muestra solo las filas en las que se diferencian', async ({ page }) => {
  await page.goto('./comparar/?q=z900 vs cb650r');
  const rows = page.locator('.facts tbody tr:visible');
  await expect(rows.first()).toBeVisible();
  const all = await rows.count();
  const box = page.getByRole('checkbox', {
    name: 'Mostrar solo las diferencias',
  });
  await box.check();
  expect(await rows.count()).toBeLessThan(all);
  await box.uncheck();
  expect(await rows.count()).toBe(all);
});

test('con la página muy ampliada, la barra de comparar no la tapa', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 200 });
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900, 2017' })
    .click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  await expect(tray).toBeVisible();
  await expect(tray).not.toBeInViewport();
});

// Hay modelos con cinco generaciones, que salen seguidas en las listas.
test('cada botón de comparar dice de qué generación es', async ({ page }) => {
  await page.goto('./catalogo/?q=honda cbr600rr');
  await page.locator('.card h3').first().waitFor();
  const names = await page
    .locator('.card .compare')
    .evaluateAll((all) => all.map(({ ariaLabel }) => ariaLabel));
  expect(names.length).toBeGreaterThan(1);
  expect(new Set(names).size).toBe(names.length);
});

// Con una celda menos arriba, un lector de pantalla asociaría cada cifra a la moto de al lado.
test('la fila de los títulos tiene tantas celdas como las demás', async ({
  page,
}) => {
  await page.goto('./comparar/?q=z900 vs cb650r');
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  for (const row of await page.getByRole('row').all())
    await expect(
      row
        .getByRole('columnheader')
        .or(row.getByRole('rowheader'))
        .or(row.getByRole('cell')),
    ).toHaveCount(3);
});

// Con cuatro motos, la cifra de una tapaba la de la moto de al lado y parecía suya. La página no se
// desplazaba de lado, y ninguna otra prueba lo detectaba.
for (const [width, ids] of [
  [320, 2],
  [320, 3],
  [320, 4],
  [390, 4],
  [820, 4],
] as const)
  test(`con ${ids} motos a ${width} px, ningún texto se sale de su sitio`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    // Tienen los nombres, los precios y las diferencias más largos de las motos con todos los datos.
    const bikes = [
      'honda-crf1100l-africa-twin-2019',
      'bmw-r-1250-gs-adventure-2018',
      'yamaha-mt-07-2014',
      'honda-xl750-transalp-2023',
    ].slice(0, ids);
    await page.goto(`./comparar/?${bikes.map((id) => `id=${id}`).join('&')}`);
    await expect(page.locator('.versus .lane h3')).toHaveCount(ids);
    // También los de la tabla que está plegada.
    await page.evaluate(() => {
      for (const one of document.querySelectorAll('.lonely'))
        one.toggleAttribute('open', true);
    });
    const spilled = await page
      .locator('.facts :is(th, td), .versus .lane')
      .evaluateAll((boxes) =>
        boxes.flatMap((box) => {
          const { left, right } = box.getBoundingClientRect();
          const text = document.createRange();
          const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            // Lo que solo es para el lector de pantalla mide un píxel, y su texto no se ve.
            if ((walker.currentNode.parentElement?.offsetWidth ?? 0) < 2)
              continue;
            text.selectNodeContents(walker.currentNode);
            for (const rect of text.getClientRects())
              if (rect.left < left - 1 || rect.right > right + 1)
                return [walker.currentNode.textContent];
          }
          return [];
        }),
      );
    expect(spilled).toEqual([]);
  });

test('la estatura dice a cuáles se llega y se recuerda en la ficha', async ({
  page,
}) => {
  await page.goto(
    './comparar/?id=honda-cb650f-2014&id=ducati-monster-797-2017',
  );
  const stature = page.getByRole('slider', { name: /^Tu estatura/ });
  const reaches = page.locator('.versus .ending');
  await stature.fill('150');
  await expect(reaches).toHaveText([
    'Te queda alto con 1,50 m',
    'Te queda alto con 1,50 m',
  ]);
  await stature.fill('180');
  await expect(reaches).toHaveText([
    'Llegas bien con 1,80 m',
    'Llegas bien con 1,80 m',
  ]);
  await page.getByRole('link', { name: 'Honda CB650F' }).click();
  await expect(page.locator('#stature')).toHaveValue('180');
});

// Una moto girada junto a otra de lado parecería más corta de lo que es.
test('a escala, la moto sin foto de lado se dibuja y se dice', async ({
  page,
}) => {
  // Las fotos cambian: se busca una moto que hoy esté girada y se pueda dibujar.
  const cutouts = JSON.parse(readFileSync('src/catalog/cutouts.json', 'utf8'));
  const turned = readCatalog().find(({ photo, specs }) => {
    const cutout = photo && cutouts[photo.file];
    return (
      cutout &&
      specs.wheelbaseMm &&
      specs.seatHeightMm &&
      !mmPerPixel({ photo: { ...photo, cutout }, specs })
    );
  });
  await page.goto(`./comparar/?id=${turned?.id}&id=kawasaki-z650-2017`);
  const photos = page.locator('.versus .lane .shot img');
  await expect(photos).toHaveCount(2);
  await page.getByRole('radio', { name: 'A escala' }).check({ force: true });
  await expect(photos).toHaveCount(1);
  await expect(page.locator('.versus .lane .elevation')).toHaveCount(1);
  await expect(page.getByText('No hay una foto de lado de la')).toBeVisible();
});
