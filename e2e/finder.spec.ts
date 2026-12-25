import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('compara dos motos y abre la ficha de una', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('textbox').fill('z900 vs cb650r');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('link', { name: 'Honda CB650R' })).toBeVisible();
  await page.getByRole('link', { name: 'Kawasaki Z900' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Kawasaki Z900' }),
  ).toBeVisible();
  await expect(page.getByText('948 cc')).toBeVisible();
});

test('no deja escribir más de 200 caracteres', async ({ page }) => {
  await page.goto('./');
  const box = page.getByRole('textbox');
  await box.pressSequentially('a'.repeat(205));
  await expect(box).toHaveValue('a'.repeat(200));
});

test('recomienda motos y conserva la búsqueda al volver de una ficha', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('textbox').fill('naked de 600 cc');
  await page.getByRole('button', { name: 'Buscar' }).click();
  const results = page.getByRole('list', { name: 'Motos recomendadas' });
  await results.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(results.getByRole('link').first()).toBeVisible();
});

for (const path of [
  './',
  './?q=naked',
  './?q=z900%20vs%20cb650r',
  './motos/kawasaki-z900-2017/',
])
  test(`${path} es accesible`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
  });
