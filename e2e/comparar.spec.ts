import { expect, test } from '@playwright/test';
import { violations } from './axe';

test('aparta dos motos de sitios distintos y las compara', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900', exact: true })
    .click();
  await page.goto('./listas/mas-vendidas/');
  await page.locator('.explorer[data-live]').waitFor();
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
  }
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await expect(page.locator('.verdict')).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.goBack();
  await expect(page.getByRole('columnheader')).toHaveCount(3);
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
  await page.getByLabel('Mostrar solo las diferencias').check();
  expect(await rows.count()).toBeLessThan(all);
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
