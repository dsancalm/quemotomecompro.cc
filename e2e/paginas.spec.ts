import { expect, type Page, test } from '@playwright/test';
import { violations } from './axe';

const PAGES = [
  './',
  './catalogo/',
  './catalogo/?tipo=naked&potencia=70-120',
  './catalogo/?vista=tabla&orden=peso',
  './catalogo/?q=trail para el A2 que gaste poco',
  './listas/',
  './listas/primera-moto-a2/',
  './comparar/',
  './comparar/?q=z900 vs cb650r',
  './estadisticas/',
  './marcas/',
  './marcas/honda/',
  './motos/kawasaki-z900-2017/',
  './privacidad/',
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

  test(`${path} cabe en un móvil de 320 px`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'La anchura es la misma en los dos proyectos.');
    // La segunda altura es la de una página ampliada al 400 %.
    for (const height of [640, 256]) {
      await page.setViewportSize({ width: 320, height });
      await settle(page, path);
      // Con `innerWidth` no se detectaría, porque el móvil aleja la página para que quepa.
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      // El menú inferior es fijo, y lo que se sale de él no cuenta como página.
      const menu = await page.locator('.dock > button').boundingBox();
      expect((menu?.x ?? 0) + (menu?.width ?? 0)).toBeLessThanOrEqual(320);
    }
  });
}

// Lo afirma la página de privacidad. Si deja de cumplirse, también hay que cambiar su texto.
test('la web solo guarda las motos elegidas y no llama a otros servidores', async ({
  page,
  context,
}) => {
  const hosts = new Set<string>();
  page.on('request', (request) => hosts.add(new URL(request.url()).host));
  await settle(page, './catalogo/?q=naked que gaste poco');
  await page.locator('.card .compare').first().click();
  for (const path of ['./', './motos/kawasaki-z900-2017/', './comparar/'])
    await settle(page, path);
  await page.getByRole('link', { name: 'Privacidad' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Privacidad' }),
  ).toBeVisible();
  expect(await context.cookies()).toEqual([]);
  expect(
    await page.evaluate(() => [
      ...Object.keys(localStorage),
      ...Object.keys(sessionStorage),
    ]),
  ).toEqual(['garage']);
  expect([...hosts]).toEqual([new URL(page.url()).host]);
});

test('los menús se abren, se recorren y se cierran con el teclado', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'En el móvil el menú es la barra inferior.');
  await page.goto('./');
  const lists = page.getByRole('button', { name: 'Listas' });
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
    : (['Listas', '#menu-listas'] as const);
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

test('en el móvil, la lupa deja el cursor en el buscador', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Desde 1200 px, el buscador siempre se ve.');
  await page.goto('./listas/');
  await page.locator('.seek-button').click();
  await expect(page.locator('#buscar')).toBeFocused();
});

// El fondo de un menú no recoge los toques, y al cerrarlo se podría abrir la moto que hay debajo.
test('en el móvil, tocar fuera de un menú lo cierra y no pulsa nada', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Con el ratón se prueba igual que con el dedo.');
  await page.goto('./listas/');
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
  for (const [opener, menu, below] of [
    ['.seek-button', '#buscador', '.card .tile'],
    ['.seek-button', '#buscador', '.card .credit summary'],
    ['.dock button', '#menu', '.home-link'],
  ] as const) {
    await page.locator(opener).first().tap();
    await expect(page.locator(menu)).toBeVisible();
    const box = await page.locator(below).first().boundingBox();
    if (!box) throw new Error(`No se ve ${below}`);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(menu)).toBeHidden();
    expect(await (await pressed).jsonValue()).toEqual([]);
  }
});

test('en el móvil, el menú llega a las marcas y a cada tipo', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador el menú está en la cabecera.');
  await page.goto('./');
  await page.getByRole('button', { name: 'Menú' }).click();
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
    const compared = page.locator('.versus .card h3 a');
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
  await expect(page.locator('.versus .card h3 a')).toHaveCount(2);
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
  const links = page.locator('.versus .card h3 a');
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
    ['frente-a-frente', 'Las dudas de siempre'],
    ['marcas', 'Por marca'],
  ] as const) {
    await page.goto(`./#${id}`);
    await expect(
      page.locator(`#${id}`).getByRole('heading', { name: title }),
    ).toBeInViewport();
  }
});

test('el mando de la portada cambia de moto y lleva a su tramo', async ({
  page,
}) => {
  await page.goto('./');
  const dial = page.getByRole('slider');
  const shown = page.locator('.hero .go:visible');
  const before = await shown.textContent();
  await dial.focus();
  await page.keyboard.press('ArrowRight');
  await expect(shown).not.toHaveText(before ?? '');
  // El valor es lo único que se anuncia, así que dice también qué moto ha salido.
  const bike = await page.locator('.dial .who:visible').textContent();
  await expect(dial).toHaveAttribute(
    'aria-valuetext',
    new RegExp(`CV: ${bike?.trim()}$`),
  );
  await shown.click();
  await expect(page).toHaveURL(/catalogo\/\?potencia=/);
});

test('en el móvil, el dato de la gráfica se lee al levantar el dedo', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'Con el ratón se oculta al salir de la gráfica.');
  await page.goto('./estadisticas/');
  await page.locator('.line-chart .area').first().tap();
  await expect(page.locator('.line-chart .tip').first()).toBeVisible();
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
      .locator('.best')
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
  await expect(page.locator('.best .card').first()).toBeInViewport({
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
