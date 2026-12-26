import { expect, test } from '@playwright/test';
import { readCatalog } from '../src/catalog/store';

const catalog = readCatalog();
const withoutPhoto = catalog.find((bike) => !bike.photo);
const photos = catalog.map((bike) => bike.photo?.file);
const withSharedPhoto = catalog.find(
  ({ photo }, i) => photo && photos.indexOf(photo.file, i + 1) > 0,
);

test('una ficha sin foto muestra un dibujo y avisa de que no es el modelo', async ({
  page,
}) => {
  await page.goto(`./motos/${withoutPhoto?.id}/`);
  const drawing = page.getByRole('figure').locator('img');
  await expect(drawing).toHaveJSProperty('complete', true);
  expect(
    await drawing.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await expect(
    page.getByText('Ilustración orientativa, no una foto de este modelo'),
  ).toBeVisible();
});

test('una foto compartida entre generaciones avisa de que puede no ser esta', async ({
  page,
}) => {
  await page.goto(`./motos/${withSharedPhoto?.id}/`);
  await expect(
    page.getByText('Puede ser de otra generación del modelo.'),
  ).toBeVisible();
});
