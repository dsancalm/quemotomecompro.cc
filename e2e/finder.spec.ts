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
  await expect(page.getByText('948 cc', { exact: true })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('no deja escribir más de 200 caracteres', async ({ page }) => {
  await page.goto('./');
  const box = page.getByRole('textbox');
  await box.pressSequentially('a'.repeat(205));
  await expect(box).toHaveValue('a'.repeat(200));
});

test('se llega a cualquier ficha sin buscar', async ({ page }) => {
  await page.goto('./');
  await page
    .getByRole('link', { name: 'Ver todas las motos por marca' })
    .click();
  expect(await violations(page)).toEqual([]);
  await page.getByRole('link', { name: 'Kawasaki', exact: true }).click();
  expect(await violations(page)).toEqual([]);
  await page
    .getByRole('listitem')
    .filter({ hasText: '2007-2012, 599 cc' })
    .getByRole('link', { name: 'Ninja ZX-6R', exact: true })
    .click();
  await expect(page.getByText('puede ser de otra generación')).toBeVisible();
  await page.getByRole('link', { name: '1995-1999, 599 cc' }).click();
  await expect(page.getByText('1995-1999, 599 cc')).toBeVisible();
  await page.getByRole('link', { name: 'Todas las Kawasaki' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Motos Kawasaki' }),
  ).toBeVisible();
});
