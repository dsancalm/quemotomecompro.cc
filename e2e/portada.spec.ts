import { expect, type Page, test } from '@playwright/test';
import { violations } from './axe';

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('ninguna página incumple su política de contenido', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const path of ['./', './?q=z900 vs cb650r', './marcas/', './404.html']) {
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
  await expect(page.getByText('Carnet de moto mínimo')).toBeVisible();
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
