import { expect, test } from '@playwright/test';
import { readCatalog } from '../src/catalog/store';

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

test('se llega a cualquier ficha desde las marcas', async ({ page }) => {
  await page.goto('./marcas/');
  // Casi nadie escribe el guion del nombre.
  const box = page.getByLabel('Buscar una marca');
  await box.fill('harley davidson');
  const brands = page.locator('.letters').getByRole('link');
  await expect(brands.filter({ visible: true })).toHaveText(/^Harley-Davidson/);
  await box.fill('');
  await brands
    .filter({ hasText: `${older?.brand}` })
    .first()
    .click();
  await page.waitForURL('**/marcas/*/');
  await page.getByText(/^Índice de modelos/).click();
  await page.locator(`.index a[href$="/motos/${older?.id}/"]`).click();
  await page.locator('.scene .credit summary').click();
  await expect(
    page.locator('.scene').getByText(/Puede ser de otra generación/),
  ).toBeVisible();
  await page.locator(`.versions a[href$="/motos/${newer?.id}/"]`).click();
  await page.waitForURL(`**/motos/${newer?.id}/`);
});

// Dos fotos con el mismo nombre en una página anulan la transición, y el cambio se ve de golpe.
test('de una ficha a otra parecida, y al volver, la moto viaja', async ({
  page,
}) => {
  await page.addInitScript(() => {
    addEventListener('pagereveal', ({ viewTransition }) => {
      const arrival = viewTransition
        ? viewTransition.ready.then(
            () => 'viaja',
            ({ message }) => message,
          )
        : 'sin transición';
      Object.assign(window, { arrival });
    });
  });
  const arrival = () =>
    page.evaluate(() => (window as unknown as { arrival: unknown }).arrival);
  await page.goto('./motos/kawasaki-z900-2017/');
  await page.locator('.rivals .card h3 a').first().click();
  await page.waitForURL((url) => !url.pathname.includes('z900'));
  await expect.poll(arrival).toBe('viaja');
  await page.goBack();
  await expect.poll(arrival).toBe('viaja');
  await expect(page.locator('.scene .shot img')).toHaveCSS(
    'view-transition-name',
    'bike',
  );
});
