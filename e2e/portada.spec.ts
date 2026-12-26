import { expect, type Page, test } from '@playwright/test';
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

test('con el tabulador se ve siempre la moto enfocada de los años', async ({
  page,
}) => {
  await page.goto('./');
  const links = page.locator('.eras h3 a');
  for (const index of [0, 4, 7]) {
    await links.nth(index).focus();
    await expect(links.nth(index)).toBeInViewport();
  }
});

test('un clic en una moto de los años la abre', async ({ page, isMobile }) => {
  test.skip(isMobile, 'En el móvil la pista se arrastra con el dedo.');
  await page.goto('./');
  const link = page.locator('.eras h3 a').nth(3);
  await link.scrollIntoViewIfNeeded();
  // La pista corre dos píxeles de lado por cada uno de página.
  await link.evaluate((a) =>
    scrollBy(0, (a.getBoundingClientRect().x - 1000) / 2),
  );
  await expect(link).toBeInViewport();
  const box = await link.boundingBox();
  if (!box) throw new Error('El enlace no se ve');
  await page.mouse.move(box.x + 20, box.y + 10);
  // Entre apretar y soltar la página no puede moverse bajo el puntero.
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/motos\/triumph-speed-triple/);
});

for (const path of ['./', './?utm_source=foro'])
  test(`ir a otra parte de ${path} no borra lo escrito`, async ({ page }) => {
    await page.goto(path);
    const box = page.getByRole('textbox');
    await box.fill('naked para');
    await page.getByRole('link', { name: 'Los datos' }).click();
    await expect(page).toHaveURL(/#datos$/);
    await expect(box).toHaveValue('naked para');
  });

test('con menos movimiento no se anima nada y no falta nada', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.locator('.duel dd').first()).toHaveCSS('opacity', '1');
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => (animation as CSSAnimation).animationName),
  );
  // La cabecera solo cambia de color al bajar.
  expect(running).toEqual(['solid']);
  expect(await violations(page)).toEqual([]);
});

test('una ficha lleva a compararla con otra parecida', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await expect(page.getByText('Carnet mínimo')).toBeVisible();
  await page
    .getByRole('link', { name: /^Compararlas/ })
    .first()
    .click();
  const table = page.getByRole('region', { name: 'Tabla comparativa' });
  await expect(
    table.getByRole('link', { name: 'Kawasaki Z900' }),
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
  for (let step = 0; step < 90; step += 1) {
    await page.keyboard.press('Shift+Tab');
    const name = await page.evaluate(async () => {
      const link = document.activeElement;
      if (!link || link === document.body) return undefined;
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
