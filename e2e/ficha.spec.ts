import { expect, test } from '@playwright/test';
import { readCatalog } from '../src/catalog/store';
import { violations } from './axe';

const catalog = readCatalog();
const withoutPhoto = catalog.filter((bike) => !bike.photo);
const scooter = withoutPhoto.find(({ category }) => category === 'scooter');
const unknown = withoutPhoto.find(({ category }) => !category);
// La moto se busca en el catálogo para que una actualización de los datos no rompa el test.
const [older, newer] =
  [
    ...Map.groupBy(
      catalog.filter(({ photo }) => photo),
      ({ brand, model, photo }) => `${brand} ${model} ${photo?.file}`,
    ).values(),
  ].find((versions) => versions.length > 1) ?? [];

test('una ficha sin foto muestra un dibujo y avisa de que no es el modelo', async ({
  page,
}) => {
  await page.goto(`./motos/${scooter?.id}/`);
  const drawing = page.locator('.scene .shot img');
  await expect(drawing).toHaveAttribute('src', /scooter\.svg$/);
  await expect(drawing).toHaveJSProperty('complete', true);
  expect(
    await drawing.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await expect(
    page.getByText('Dibujo orientativo: todavía no hay foto de este modelo'),
  ).toBeVisible();
});

test('si no consta el tipo de moto, el dibujo no se lo inventa', async ({
  page,
}) => {
  await page.goto(`./motos/${unknown?.id}/`);
  await expect(page.locator('.scene .shot img')).toHaveAttribute(
    'src',
    /covered\.svg$/,
  );
});

test('se llega a cualquier ficha sin buscar', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: /^Ver las \d+ marcas$/ }).click();
  await page.waitForURL('**/marcas/');
  expect(await violations(page)).toEqual([]);
  // Casi nadie escribe el guion del nombre.
  const box = page.getByLabel('Buscar una marca');
  await box.fill('harley davidson');
  await expect(
    page.locator('.brands').getByRole('link', { name: 'Harley-Davidson' }),
  ).toBeVisible();
  await box.fill('');
  await page
    .locator('.brands')
    .getByRole('link', { name: `${older?.brand}`, exact: true })
    .click();
  await page.waitForURL('**/marcas/*/');
  expect(await violations(page)).toEqual([]);
  const link = page.locator(`a[href$="/motos/${older?.id}/"]`);
  // En los modelos con foto, las generaciones aparecen plegadas.
  await page.locator('details', { has: link }).locator('summary').click();
  await link.click();
  await expect(
    page.getByText(/adaptada .*Puede ser de otra generación/),
  ).toBeVisible();
  await page.locator(`a[href$="/motos/${newer?.id}/"]`).click();
  await page.getByRole('link', { name: `Todas las ${older?.brand}` }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: `Motos ${older?.brand}` }),
  ).toBeVisible();
});
