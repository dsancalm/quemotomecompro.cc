import { expect, test } from '@playwright/test';
import { readCatalog } from '../src/catalog/store';

const withoutPhoto = readCatalog().find((bike) => !bike.photo);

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
