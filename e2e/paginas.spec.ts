import { expect, type Page, test } from '@playwright/test';
import { violations } from './axe';

const PAGES = [
  './',
  './catalogo/',
  './catalogo/?tipo=naked&potencia=70-120',
  './catalogo/?vista=tabla&orden=peso',
  './catalogo/?q=trail para el A2 que gaste poco',
  './listas/',
  './listas/para-curvas/',
  './listas/primera-moto-a2/',
  './comparar/',
  './comparar/?q=z900 vs cb650r',
  './estadisticas/',
  './marcas/',
  './marcas/honda/',
  './marcas/yamaha/',
  './motos/kawasaki-z900-2017/',
  './404.html',
];
const settle = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
};

for (const path of PAGES) {
  test(`${path} no tiene errores ni fallos de accesibilidad`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', ({ message }) => errors.push(message));
    // Aquí aparecen también los incumplimientos de la política de contenido.
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await settle(page, path);
    expect(errors).toEqual([]);
    expect(await violations(page)).toEqual([]);
  });

  test(`${path} cabe en un móvil de 320 px y en uno de 390 px`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'La anchura es la misma en los dos proyectos.');
    for (const [width, height] of [
      [320, 640],
      // La altura es la de una página ampliada al 400 %.
      [320, 256],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await settle(page, path);
      // Algunas listas no se ponen en marcha hasta que se llega a ellas.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
          scrollTo(0, y);
          await new Promise(requestAnimationFrame);
        }
      });
      await page.waitForLoadState('networkidle');
      // Se compara con el ancho pedido, porque el móvil aleja la página para que quepa y entonces
      // `innerWidth` también crece.
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      // El menú inferior es fijo, y lo que se sale de él no cuenta como página.
      const menu = await page
        .getByRole('button', { name: 'Menú', exact: true })
        .boundingBox();
      expect((menu?.x ?? 0) + (menu?.width ?? 0)).toBeLessThanOrEqual(width);
    }
  });
}

test('los menús se abren, se recorren y se cierran con el teclado', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el móvil el menú es la barra inferior.');
  await page.goto('./');
  const lists = page.getByRole('button', { name: 'Menú de listas' });
  await lists.focus();
  await page.keyboard.press('Enter');
  const first = page.locator('.masthead').getByRole('link', {
    name: 'Para la ciudad',
  });
  await expect(first).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(first).toBeHidden();
  await expect(lists).toBeFocused();
  await lists.click();
  await first.click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Para la ciudad' }),
  ).toBeVisible();
});

// Un menú que se queda abierto tapa lo que se enfoca después.
test('al salir de un menú con el tabulador, se cierra', async ({
  page,
  isMobile,
}) => {
  await page.goto('./');
  const [name, menu] = isMobile
    ? (['Menú', '#menu'] as const)
    : (['Menú de listas', '#menu-listas'] as const);
  await page.getByRole('button', { name, exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator(menu)).toBeVisible();
  if (isMobile)
    await expect(
      page.getByRole('button', { name: 'Cerrar el menú' }),
    ).toBeFocused();
  await page.locator(`${menu} a`).last().focus();
  await expect(page.locator(menu)).toBeVisible();
  // El de móvil está al final de la página, y el primer paso sale de ella.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator(menu)).toBeHidden();
  await expect(page.locator(':focus')).toHaveCount(1);
});

// Quien quiere todas las motos no tiene que buscar en el panel.
test('el rótulo de un menú lleva a su página, y el ratón abre el panel', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el móvil el menú es la barra inferior.');
  await page.goto('./comparar/');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  const catalog = nav.getByRole('link', { name: 'Catálogo', exact: true });
  await catalog.hover();
  await expect(page.locator('#menu-catalogo')).toBeVisible();
  await nav.getByRole('link', { name: 'Marcas', exact: true }).hover();
  await expect(page.locator('#menu-marcas')).toBeVisible();
  await expect(page.locator('#menu-catalogo')).toBeHidden();
  await page.mouse.move(600, 700);
  await expect(page.locator('#menu-marcas')).toBeHidden();
  await catalog.click();
  await expect(page).toHaveURL(/catalogo\/$/);
});

// El fondo de un menú no recoge los toques, y al cerrarlo se podría abrir la moto que hay debajo.
test('en el móvil, tocar fuera de un menú lo cierra y no pulsa nada', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Con el ratón se prueba igual que con el dedo.');
  await page.goto('./listas/');
  const phone = page.viewportSize() ?? { width: 412, height: 839 };
  // En una tableta, el buscador deja ver la página por debajo.
  const tablet = { width: 820, height: 1180 };
  const pressed = page.evaluateHandle(() => {
    const names: string[] = [];
    addEventListener(
      'click',
      ({ target }) => {
        const control = (target as Element).closest('a, summary');
        if (control) names.push(control.outerHTML);
      },
      true,
    );
    return names;
  });
  for (const [opener, menu, below, size] of [
    ['Buscar', '#buscador', '.card .tile', tablet],
    ['Buscar', '#buscador', '.card .credit summary', tablet],
    ['Menú', '#menu', '.home-link', phone],
  ] as const) {
    await page.setViewportSize(size);
    await page.getByRole('button', { name: opener, exact: true }).tap();
    await expect(page.locator(menu)).toBeVisible();
    const box = await page.locator(below).first().boundingBox();
    if (!box) throw new Error(`No se ve ${below}`);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(menu)).toBeHidden();
    expect(await (await pressed).jsonValue()).toEqual([]);
  }
});

// Con la letra del navegador al doble, la barra inferior se salía de la pantalla.
test('en el móvil, con la letra al doble la cabecera y las barras caben', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador hay sitio de sobra.');
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Page.enable');
  await devtools.send('Page.setFontSizes', {
    fontSizes: { standard: 32, fixed: 26 },
  });
  await page.goto('./listas/primera-moto-a2/');
  for (const button of (await page.locator('.card .compare').all()).slice(0, 2))
    await button.click();
  await expect(page.locator('.tray')).toBeVisible();
  const outside = await page.evaluate(() =>
    [...document.querySelectorAll('.masthead > *, .dock > *, .tray > *')]
      .filter((piece) => {
        const { left, right, width } = piece.getBoundingClientRect();
        return width > 0 && (left < 0 || right > innerWidth);
      })
      .map((piece) => piece.outerHTML),
  );
  expect(outside).toEqual([]);
});

test('en el móvil, con la letra al doble ninguna de estas páginas se ensancha', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador hay sitio de sobra.');
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Page.enable');
  await devtools.send('Page.setFontSizes', {
    fontSizes: { standard: 32, fixed: 26 },
  });
  const width = page.viewportSize()?.width ?? 0;
  for (const path of [
    './marcas/',
    './marcas/yamaha/',
    './marcas/niu/',
    './estadisticas/',
    './no-existe/',
  ]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(width);
  }
});

test('en el móvil, el menú llega a las marcas y a cada tipo', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador el menú está en la cabecera.');
  await page.goto('./');
  await page.getByRole('button', { name: 'Menú', exact: true }).click();
  await expect(page.locator('#menu')).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page
    .locator('#menu')
    .getByRole('link', { name: /^Trail/ })
    .click();
  await expect(page).toHaveURL(/catalogo\/\?tipo=adventure$/);
});

test('el buscador de la portada no admite más de 200 caracteres', async ({
  page,
}) => {
  await page.goto('./');
  const box = page.locator('#query');
  await box.pressSequentially('a'.repeat(205));
  await expect(box).toHaveValue('a'.repeat(200));
});

// En la versión anterior, las búsquedas se abrían en la portada, y puede haber enlaces guardados.
for (const [old, now] of [
  ['./?q=naked', /\/catalogo\/\?q=naked$/],
  [
    './?q=z900%20vs%20cb650r&id=kawasaki-z900-2017&id=honda-cb650r-2019',
    /\/comparar\/\?q=/,
  ],
] as const)
  test(`el enlace antiguo ${old} sigue funcionando`, async ({ page }) => {
    await page.goto(old);
    await expect(page).toHaveURL(now);
  });

// Las motos de un enlace compartido no las ha elegido quien lo abre, aunque la portada o el catálogo
// lo reenvíen al comparador.
for (const link of [
  './?q=z900%20vs%20cb650r&id=kawasaki-z900-2017&id=honda-cb650r-2019',
  './?q=z900%20vs%20cb650r',
  './catalogo/?q=z900%20vs%20cb650r',
  './comparar/?id=kawasaki-z900-2017&id=honda-cb650r-2019',
])
  test(`el enlace ${link} no llena la barra de comparar`, async ({ page }) => {
    await page.goto(link);
    const compared = page.locator('.versus .lane h3 a');
    await expect(compared).toHaveCount(2);
    await page.reload();
    await expect(compared).toHaveCount(2);
    expect(
      await page.evaluate(() => localStorage.getItem('garage')),
    ).toBeNull();
  });

test('una comparación escrita en la web sí llena la barra', async ({
  page,
}) => {
  await page.goto('./');
  await page.locator('#query').fill('z900 vs cb650r');
  await page.locator('#query').press('Enter');
  await expect(page.locator('.versus .lane h3 a')).toHaveCount(2);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('garage')))
    .toContain('kawasaki-z900');
});

// Solo con el texto saldría la MT-09 de 2021.
test('un enlace antiguo abre la misma generación que se guardó', async ({
  page,
}) => {
  const ids = ['yamaha-mt-09-2017', 'kawasaki-z900-2017'];
  await page.goto(
    `./?q=Yamaha MT-09 vs Kawasaki Z900&${ids.map((id) => `id=${id}`).join('&')}`,
  );
  const links = page.locator('.versus .lane h3 a');
  await expect(links).toHaveCount(2);
  for (const [index, id] of ids.entries())
    await expect(links.nth(index)).toHaveAttribute(
      'href',
      new RegExp(`/motos/${id}/$`),
    );
});

test('los enlaces antiguos a una parte de la portada llegan a ella', async ({
  page,
}) => {
  for (const [id, title] of [
    ['tipos', 'Empieza por el tipo'],
    ['listas', 'Listas ya hechas'],
    ['frente-a-frente', '¿CB650F o Monster 797?'],
    ['marcas', 'Por marca'],
  ] as const) {
    await page.goto(`./#${id}`);
    await expect(
      page.locator(`#${id}`).getByRole('heading', { name: title }),
    ).toBeInViewport();
  }
});

// Con una estatura supuesta, media fila parecía rota.
test('ningún tipo se da por alto hasta que se dice la estatura', async ({
  page,
}) => {
  await page.goto('./');
  const naked = page.locator('.types .card', { hasText: 'Naked' });
  await expect(naked).toContainText(/Asiento a \d+ mm/);
  await expect(page.locator('.types [data-reach]')).toHaveCount(0);
  const stature = page.locator('#stature');
  await stature.fill('170');
  await stature.dispatchEvent('change');
  await expect(naked).toContainText('Llegas justo');
  await expect(naked.locator('.shot')).toHaveCSS('opacity', '1');
  await stature.fill('150');
  await expect(naked).toContainText('Te queda alto');
  await expect(naked.locator('.shot')).toHaveCSS('opacity', '0.32');
});

test('el mando de la portada cambia de moto y lleva a su tramo', async ({
  page,
}) => {
  await page.goto('./');
  const dial = page.getByRole('slider', { name: 'Potencia' });
  const shown = page.locator('.hero .go:visible');
  const before = await shown.textContent();
  await dial.focus();
  await page.keyboard.press('ArrowRight');
  await expect(shown).not.toHaveText(before ?? '');
  // El valor es lo único que se anuncia, así que dice también qué moto ha salido.
  const bike = await page.locator('.dial .who:visible').textContent();
  await expect(dial).toHaveAttribute(
    'aria-valuetext',
    // En pantalla, el guion lleva detrás un carácter invisible que impide partir el nombre.
    new RegExp(`CV: ${bike?.trim().replaceAll('\u2060', '')}$`),
  );
  await shown.click();
  await expect(page).toHaveURL(/catalogo\/\?potencia=/);
});

test('en el móvil, el año de las gráficas sigue elegido al levantar el dedo', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Con el ratón basta con pasar por encima.');
  await page.goto('./estadisticas/');
  await page
    .locator('.evolution .area')
    .first()
    .tap({ position: { x: 2, y: 40 } });
  await expect(page.locator('.evolution .control output')).toHaveText('1990');
  await expect(page.getByLabel(/^Año/)).toHaveValue('1990');
});

test('la zona marcada en el mapa enseña las mismas motos en el catálogo', async ({
  page,
}) => {
  await page.goto('./estadisticas/');
  const map = page.locator('.bike-map');
  await map.scrollIntoViewIfNeeded();
  // Vacíos, los campos dicen entre qué límites se puede elegir.
  await expect(map.getByLabel('Peso máximo, en kg')).toHaveAttribute(
    'placeholder',
    /^\d{3}$/,
  );
  await map.getByLabel('Peso máximo, en kg').fill('180');
  await map.getByLabel('Potencia mínima, en CV').fill('90');
  const link = map.locator('.act a');
  await expect(link).toBeVisible();
  const count = (await link.innerText()).match(/\d+/)?.[0];
  await link.click();
  await page.waitForURL('**/catalogo/?*');
  await expect(page.locator('.found')).toContainText(`${count} motos`);
});

test('al quitar la zona del mapa con el teclado, el foco pasa al mapa', async ({
  page,
}) => {
  await page.goto('./estadisticas/');
  const map = page.locator('.bike-map');
  await map.scrollIntoViewIfNeeded();
  await map.getByLabel('Peso máximo, en kg').fill('180');
  await expect(map.getByRole('status')).toContainText('en la zona');
  await map.getByRole('button', { name: 'Quitar la zona' }).press('Enter');
  await expect(map.getByRole('application')).toBeFocused();
  await expect(map.getByRole('status')).toBeEmpty();
});

test('el mapa se recorre con las flechas y Intro abre la ficha', async ({
  page,
}) => {
  await page.goto('./estadisticas/');
  const dots = page.getByLabel(/^Mapa de motos/);
  await dots.scrollIntoViewIfNeeded();
  await expect(page.locator('.bike-map .who')).toHaveText(/./);
  const before = await page.locator('.bike-map .who').innerText();
  await dots.focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('.bike-map .who')).not.toHaveText(before);
  await page.keyboard.press('Enter');
  await page.waitForURL('**/motos/*/');
});

// Un «CV» que baja de línea se lee como si fuera de otra cosa.
test('la unidad de cada récord va en la línea de su cifra', async ({
  page,
}) => {
  for (const [path, selector] of [
    ['./marcas/harley-davidson/', '.records dd:has(small)'],
    ['./estadisticas/', '.records .big'],
  ] as const) {
    await page.goto(path);
    const lines = await page.locator(selector).evaluateAll((figures) =>
      figures.map((figure) => {
        const range = document.createRange();
        range.selectNodeContents(figure);
        const [first, last] = [
          range.getClientRects()[0],
          [...range.getClientRects()].at(-1),
        ];
        return Number(last?.top) < Number(first?.bottom);
      }),
    );
    expect(lines).toHaveLength(4);
    expect(lines).not.toContain(false);
  }
});

test('la moto de la cabecera de una marca llena su sitio', async ({ page }) => {
  for (const [width, height] of [
    [390, 844],
    [1024, 768],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('./marcas/yamaha/');
    // Las reglas de las tarjetas de las listas la dejaron una vez en 58 px.
    const shot = page.locator('.scene .tile');
    const box = await shot.boundingBox();
    expect(box?.width).toBeGreaterThan(width * 0.4);
    expect(box?.height).toBeGreaterThan(width * 0.25);
  }
});

test('un tramo de la línea de tiempo lleva a su generación', async ({
  page,
}) => {
  await page.goto('./marcas/yamaha/');
  await page.locator('.sagas a').last().click();
  await page.waitForURL('**/motos/yamaha-*/');
});

// Quien llega de un enlace antiguo a una ficha la encuentra sin volver a escribir su nombre.
test('una ficha que no existe propone buscar esa moto', async ({ page }) => {
  await page.goto('./motos/yamaha-mt-07-2099/');
  const box = page.getByLabel('Buscar en el catálogo');
  await expect(box).toHaveValue('yamaha mt 07');
  await box.press('Enter');
  await expect(page.locator('.found .card').first()).toContainText('MT-07');
});

// Cada pestaña se enseña con su propia regla de CSS, y sin ella quedaría vacía.
test('cada pestaña de las estadísticas enseña su gráfica', async ({ page }) => {
  await page.goto('./estadisticas/');
  for (const tab of await page.locator('.tabs label').all()) {
    await tab.click();
    const value = await tab.locator('input').inputValue();
    await expect(page.locator('.tab:visible')).toHaveClass(
      new RegExp(`tab-${value}\\b`),
    );
  }
});

test('con menos movimiento no se anima nada', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => (animation as CSSAnimation).animationName),
  );
  expect(running).toEqual([]);
});

test('con el teclado, la cabecera y la barra no tapan el enlace enfocado', async ({
  page,
}) => {
  await page.goto('./');
  await page.locator('footer a').last().focus();
  const hidden: string[] = [];
  for (let step = 0; step < 150; step += 1) {
    await page.keyboard.press('Shift+Tab');
    const name = await page.evaluate(async () => {
      const link = document.activeElement;
      if (!link || link === document.body) return undefined;
      if (link.closest('.masthead, .dock')) return '';
      // Son los dos cuadros que tarda en asentarse el desplazamiento.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const isSeen = [...link.getClientRects()].some(
        ({ x, y, width, height }) => {
          const top = document.elementFromPoint(x + width / 2, y + height / 2);
          return link.contains(top) || top?.contains(link);
        },
      );
      return isSeen ? '' : link.textContent || link.outerHTML;
    });
    if (name === undefined) break;
    if (name) hidden.push(name.trim());
  }
  expect(hidden).toEqual([]);
});

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('se ven las primeras motos de una lista y se llega a cualquier otra', async ({
    page,
  }) => {
    await page.goto('./listas/para-ciudad/');
    await expect(page.locator('.card h3 a').first()).toBeVisible();
    await expect(page.locator('.card')).toHaveCount(24);
    await page.locator('.no-script a').click();
    await expect(page).toHaveURL(/marcas\/$/);
  });
});

test('en una pantalla más ancha nunca caben menos motos', async ({ page }) => {
  await page.goto('./catalogo/');
  let before = 0;
  for (const width of [390, 640, 641, 768, 1023, 1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    // A partir de aquí, los filtros ocupan su propia columna.
    if (width === 1024) before = 0;
    const columns = await page
      .locator('.explorer .cards')
      .evaluate(
        (list) => getComputedStyle(list).gridTemplateColumns.split(' ').length,
      );
    expect(columns, `${width} px`).toBeGreaterThanOrEqual(before);
    expect(12 % columns, `última fila a ${width} px`).toBe(0);
    before = columns;
  }
});

test('en un portátil se ve una moto entera al abrir el catálogo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./catalogo/');
  await expect(page.locator('.explorer .card').first()).toBeInViewport({
    ratio: 1,
  });
});

// Si el mando no se viera al abrir la página, la portada parecería una foto fija.
test('en un portátil bajo, el mando de la portada se ve entero', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el móvil, el mando está debajo de la foto.');
  for (const [width, height] of [
    [1280, 720],
    [1366, 650],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await expect(page.locator('.dial .control')).toBeInViewport({ ratio: 1 });
  }
});

test('en una tableta apaisada, el nombre de la web se lee entero', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('./catalogo/');
  const cut = await page
    .locator('.home-link span')
    .evaluate((name) => name.scrollWidth - name.clientWidth);
  expect(cut).toBe(0);
});

// Al compartir una página sin foto propia se debe ver la imagen de la web.
test('la web anuncia su mapa y una imagen para compartir que existe', async ({
  page,
  request,
}) => {
  const robots = await (await request.get('./robots.txt')).text();
  const map = robots.match(/^Sitemap: (.+)$/m)?.[1];
  expect(map).toBeTruthy();
  const local = (url: string) => new URL(url).pathname;
  expect((await request.get(local(`${map}`))).ok()).toBe(true);
  await page.goto('./listas/mas-potentes/');
  await expect(page).toHaveTitle(/motos/);
  const meta = (name: string) =>
    page.locator(`meta[property="og:image${name}"]`).getAttribute('content');
  const image = await request.get(local(`${await meta('')}`));
  expect(image.headers()['content-type']).toBe('image/jpeg');
  expect([await meta(':width'), await meta(':height')]).toEqual([
    '1200',
    '630',
  ]);
});

// Sobre el listado blanco, una cabecera azul parece de otra página.
for (const path of [
  '',
  'motos/yamaha-mt-07-2014/',
  'marcas/yamaha/',
  'marcas/niu/',
  'estadisticas/',
])
  test(`al bajar en «/${path}», la cabecera deja el color de la moto`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'En el móvil, la cabecera se va con la página.');
    await page.goto(`./${path}`);
    const color = () =>
      page
        .locator('.masthead')
        .evaluate((head) => getComputedStyle(head).backgroundColor);
    expect(await color()).not.toBe('rgb(255, 255, 255)');
    await page.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
    );
    await expect.poll(color).toBe('rgb(255, 255, 255)');
  });
