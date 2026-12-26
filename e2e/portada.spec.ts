import { expect, type Locator, type Page, test } from '@playwright/test';
import { violations } from './axe';

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('ninguna página incumple su política de contenido', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const path of [
    './',
    './?q=z900 vs cb650r',
    './marcas/',
    './marcas/honda/',
    './motos/kawasaki-z900-2017/',
    './404.html',
  ]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(errors).toEqual([]);
});

test('con el tabulador se ve siempre la moto enfocada del paseo', async ({
  page,
}) => {
  await page.goto('./');
  await page.locator('.walk .track').focus();
  for (const link of await page.locator('.walk h3 a').all()) {
    while (!(await link.evaluate((a) => a === document.activeElement)))
      await page.keyboard.press('Tab');
    await expect(link).toBeInViewport({ ratio: 0.9 });
  }
});

test('las flechas pasean por los años', async ({ page, isMobile }) => {
  test.skip(isMobile, 'En el móvil el paseo se arrastra con el dedo.');
  await page.goto('./');
  const seventh = page.locator('.walk .tile').nth(6);
  await expect(seventh).not.toBeInViewport();
  const next = page.getByRole('button', { name: 'Motos siguientes' });
  await next.click();
  await page.waitForTimeout(600);
  await next.click();
  await expect(seventh).toBeInViewport();
});

test('aparta dos motos de páginas distintas y las compara', async ({
  page,
}) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900', exact: true })
    .click();
  await page.goto('./motos/yamaha-mt-07-2014/');
  await page
    .getByRole('button', { name: 'Comparar Yamaha MT-07', exact: true })
    .click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  expect(await violations(page)).toEqual([]);
  await tray.getByRole('link', { name: 'Comparar 2' }).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  // Con la comparativa delante, la barra estorba.
  await expect(tray).toBeHidden();
});

test('cambiar de tipo enseña las suyas', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('radio', { name: 'Trail' }).check({ force: true });
  await expect(page.getByRole('list', { name: 'Trail' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Naked' })).toBeHidden();
});

test('ir y volver de tipo deprisa no deja el hueco vacío', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('radio', { name: 'Naked' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  // Lo que tarda en cambiar, si cambiara.
  await page.waitForTimeout(1200);
  await expect(page.getByRole('list', { name: 'Naked' })).toBeVisible();
});

/** Lo que se anima por su cuenta al abrir el enlace. */
async function travellers(page: Page, link: Locator) {
  await page.addInitScript(() => {
    addEventListener('pagereveal', async ({ viewTransition }) => {
      await viewTransition?.ready;
      const parts = document
        .getAnimations()
        .map(({ effect }) => (effect as KeyframeEffect).pseudoElement ?? '')
        .filter((part) => part.startsWith('::view-transition-'));
      document.documentElement.dataset.parts = parts.sort().join(' ');
    });
  });
  const from = page.url();
  await link.click();
  await page.waitForURL((url) => url.href !== from);
  const html = page.locator('html[data-parts]');
  return html.getAttribute('data-parts');
}

test('de los resultados a la ficha solo viaja la moto pulsada', async ({
  page,
}) => {
  await page.goto('./?q=naked de 600 cc');
  const results = page.getByRole('list', { name: 'Motos recomendadas' });
  const parts = await travellers(page, results.getByRole('link').first());
  expect(parts).toMatch(/\(bike\).*\(field\)/);
  expect(parts).not.toContain('bike-');
  // Fundida con la anterior, la moto y su color se verían desvaídos.
  expect(parts).not.toMatch(/(old|new)\((bike|field|masthead)\)/);
});

test('mientras no llega la foto, no se ve su sombra sola', async ({ page }) => {
  await page.route('**/photos/**', (route) => route.abort());
  await page.goto('./');
  await expect(page.locator('.cover .shadow-cast')).toBeHidden();
  await page.unroute('**/photos/**');
  await page.reload();
  await expect(page.locator('.cover .shadow-cast')).toBeVisible();
});

// La lista está a mitad de una página larga: sin esperar a leerla entera, la moto se desvanece.
test('al volver de la ficha, la moto regresa a su sitio de la portada', async ({
  page,
}) => {
  await page.goto('./');
  const parts = await travellers(page, page.locator('.walk h3 a').first());
  expect(parts).toMatch(/\(bike\).*\(field\)/);
  await page.goBack();
  await expect(page.locator('html[data-parts*="(bike)"]')).toBeAttached();
});

test('un duelo no lleva a ninguna ficha: sus motos no viajan', async ({
  page,
}) => {
  await page.goto('./');
  const parts = await travellers(page, page.locator('.duels a').first());
  expect(parts).not.toMatch(/bike|field/);
});

for (const path of ['./', './?utm_source=foro'])
  test(`ir a otra parte de ${path} no borra lo escrito`, async ({ page }) => {
    await page.goto(path);
    const box = page.getByRole('textbox');
    await box.fill('naked para');
    const menu = page.getByRole('button', { name: 'Menú' });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('link', { name: 'Los datos' }).click();
    await expect(page).toHaveURL(/#datos$/);
    await expect(box).toHaveValue('naked para');
  });

test('con menos movimiento no se anima nada y no falta nada', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => (animation as CSSAnimation).animationName),
  );
  expect(running).toEqual([]);
  expect(await violations(page)).toEqual([]);
});

test('una ficha lleva a compararla con otra parecida', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await expect(
    page.getByRole('heading', { name: 'Carnet mínimo: A' }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: /^Compararlas/ })
    .first()
    .click();
  const table = page.getByRole('region', { name: 'Tabla comparativa' });
  await expect(
    table.getByRole('columnheader', { name: 'Kawasaki Z900' }),
  ).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveCount(2);
});

for (const path of [
  '',
  'marcas/',
  'marcas/honda/',
  'motos/kawasaki-z900-2017/',
  '404.html',
])
  test(`/${path} cabe en un móvil de 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`./${path}`);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

test('recorriendo la portada con el teclado, nada tapa el enlace enfocado', async ({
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
      // La cabecera se alcanza con desplazamiento suave: hasta que llega, no se ve.
      if (link.closest('.masthead')) return '';
      // Dos cuadros: lo que tarda en asentarse el desplazamiento.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const isSeen = [...link.getClientRects()].some(
        ({ x, y, width, height }) =>
          link.contains(
            document.elementFromPoint(x + width / 2, y + height / 2),
          ),
      );
      return isSeen ? '' : link.textContent;
    });
    if (name === undefined) break;
    if (name) hidden.push(name.trim());
  }
  expect(hidden).toEqual([]);
});

test('la sombra de la moto no sale antes que su foto', async ({ page }) => {
  let respond = () => {};
  const ready = new Promise<void>((resolve) => {
    respond = resolve;
  });
  await page.route('**/photos/**', async (route) => {
    await ready;
    await route.continue();
  });
  await page.goto('./motos/kawasaki-z900-2017/', { waitUntil: 'commit' });
  const shadow = page.locator('.scene .shadow-cast');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(shadow).toBeHidden();
  respond();
  await expect(shadow).toBeVisible();
});

test('con una búsqueda en la URL no se pide la foto de la portada', async ({
  page,
}) => {
  const photos: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/photos/')) photos.push(request.url());
  });
  await page.goto('./?q=naked');
  await expect(page.locator('.results .card').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  const cover = await page
    .locator('.cover .shot img')
    .first()
    .getAttribute('src');
  expect(photos.join()).not.toContain(cover);
  await page.goto('./');
  await expect.poll(() => photos.join()).toContain(cover);
});

test('con la página muy ampliada, la barra de comparar no la tapa', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 200 });
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900', exact: true })
    .click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  await expect(tray).toBeVisible();
  await expect(tray).not.toBeInViewport();
});
