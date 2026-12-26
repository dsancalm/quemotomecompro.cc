import { expect, test } from '@playwright/test';
import { readCatalog } from '../src/catalog/store';

const withoutPhoto = readCatalog().filter((bike) => !bike.photo);
const scooter = withoutPhoto.find(({ category }) => category === 'scooter');
const unknown = withoutPhoto.find(({ category }) => !category);

test('una ficha sin foto muestra un dibujo y avisa de que no es el modelo', async ({
  page,
}) => {
  await page.goto(`./motos/${scooter?.id}/`);
  const drawing = page.getByRole('figure').locator('img');
  await expect(drawing).toHaveAttribute('src', /scooter\.svg$/);
  await expect(drawing).toHaveJSProperty('complete', true);
  expect(
    await drawing.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await expect(
    page.getByText('Ilustración orientativa, no una foto de este modelo'),
  ).toBeVisible();
});

test('si no consta el tipo de moto, el dibujo no se lo inventa', async ({
  page,
}) => {
  await page.goto(`./motos/${unknown?.id}/`);
  await expect(page.getByRole('figure').locator('img')).toHaveAttribute(
    'src',
    /covered\.svg$/,
  );
});
