import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations;

test('compara dos motos y abre la ficha de una', async ({ page }) => {
  await page.goto('./');
  expect(await violations(page)).toEqual([]);
  await page.getByRole('textbox').fill('z900 vs cb650r');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('link', { name: 'Honda CB650R' })).toBeVisible();
  await page.getByRole('link', { name: 'Kawasaki Z900' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Kawasaki Z900' }),
  ).toBeVisible();
  await expect(page.getByText('948 cc')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('no deja escribir más de 200 caracteres', async ({ page }) => {
  await page.goto('./');
  const box = page.getByRole('textbox');
  await box.pressSequentially('a'.repeat(205));
  await expect(box).toHaveValue('a'.repeat(200));
});
