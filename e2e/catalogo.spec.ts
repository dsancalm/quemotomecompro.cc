import { expect, type Page, test } from '@playwright/test';
import { violations } from './axe';

const total = (page: Page) => page.locator('.toolbar [role=status]');
const ready = (page: Page) => page.locator('.explorer[data-live]').waitFor();

/** Abre los filtros, que en el móvil están en un panel. */
async function filters(page: Page, isMobile: boolean) {
  await ready(page);
  if (!isMobile) return page.getByRole('complementary', { name: 'Filtros' });
  await page.getByRole('button', { name: /^Filtros/ }).click();
  return page.getByRole('dialog', { name: 'Filtros' });
}

test('filtra todo el catálogo por tipo, potencia y marca', async ({
  page,
  isMobile,
}) => {
  await page.goto('./catalogo/');
  const before = await total(page).textContent();
  const panel = await filters(page, isMobile);
  await panel.getByRole('checkbox', { name: /^Naked/ }).check();
  await panel.getByRole('textbox', { name: 'Potencia: desde' }).fill('100');
  await page.keyboard.press('Tab');
  await panel.getByRole('searchbox', { name: 'Buscar en marca' }).fill('duc');
  await panel.getByRole('checkbox', { name: /^Ducati/ }).check();
  await expect(page).toHaveURL(/\?tipo=naked&marca=Ducati&potencia=100-$/);
  expect(await violations(page)).toEqual([]);
  if (isMobile) await panel.getByRole('button', { name: /^Ver \d+/ }).click();
  await expect(total(page)).not.toHaveText(before ?? '');
  for (const name of await page.locator('.card h3').allTextContents())
    expect(name).toMatch(/^Ducati/);
});

test('el control de la potencia filtra al arrastrarlo', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Con el dedo se prueba igual que con el ratón.');
  await page.goto('./catalogo/');
  await ready(page);
  const thumb = page.locator('.range .thumb').first();
  await thumb.scrollIntoViewIfNeeded();
  const box = await thumb.boundingBox();
  if (!box) throw new Error('El control no se ve');
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 130, y, { steps: 5 });
  // Mientras se arrastra no cambia la lista. Se calcula una sola vez, al soltar.
  await expect(page).not.toHaveURL(/potencia/);
  await page.mouse.up();
  await expect(page).toHaveURL(/\?potencia=\d+-$/);
});

test('una lista llega hasta su última moto, no solo a 12', async ({ page }) => {
  await page.goto('./listas/para-viajar/');
  await ready(page);
  const count = Number((await total(page).textContent())?.match(/\d+/)?.[0]);
  expect(count).toBeGreaterThan(12);
  await expect(page.locator('.best .card')).toHaveCount(12);
  const more = page.getByRole('button', { name: 'Ver más motos' });
  while (await more.isVisible()) await more.click();
  await expect(page.locator('.card')).toHaveCount(count);
});

test('al volver de una ficha se sigue donde se estaba', async ({ page }) => {
  await page.goto('./catalogo/?tipo=trial,cross');
  await ready(page);
  await page.getByRole('button', { name: 'Ver más motos' }).click();
  const card = page.locator('.card h3 a').nth(60);
  await card.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => scrollY);
  await card.click();
  await page.waitForURL('**/motos/**');
  await page.goBack();
  await expect
    .poll(() => page.evaluate((y) => Math.abs(scrollY - y), scrolled))
    .toBeLessThan(20);
  await expect(page.locator('.card')).not.toHaveCount(48);
});

test('Atrás deshace el último filtro', async ({ page }) => {
  await page.goto('./catalogo/?tipo=naked&carnet=A2');
  await ready(page);
  const both = await total(page).textContent();
  await page.getByRole('button', { name: 'Quitar Naked' }).click();
  await expect(total(page)).not.toHaveText(both ?? '');
  await page.goBack();
  await expect(total(page)).toHaveText(both ?? '');
});

test('Atrás y Adelante conservan las motos cargadas', async ({ page }) => {
  await page.goto('./catalogo/?tipo=naked,sport');
  await ready(page);
  await page.getByRole('button', { name: 'Quitar Naked' }).click();
  await page.goBack();
  await page.getByRole('button', { name: 'Ver más motos' }).click();
  await expect(page.locator('.card')).toHaveCount(96);
  await page.goForward();
  await expect(page.locator('.card')).toHaveCount(48);
  await page.goBack();
  await expect(page.locator('.card')).toHaveCount(96);
});

test('la autoría de cada foto se abre en su «i»', async ({ page }) => {
  await page.goto('./catalogo/?foto=si');
  await ready(page);
  const card = page.locator('.card').first();
  await card.getByText('Foto:').waitFor({ state: 'hidden' });
  await card.locator('.credit summary').click();
  await expect(card.getByText('Foto:')).toBeVisible();
  await expect(card.locator('.credit a')).toHaveAttribute('rel', 'license');
  // Al abrir otra, la anterior se cierra.
  await page.locator('.credit summary').nth(1).click();
  await expect(card.getByText('Foto:')).toBeHidden();
});

test('si el catálogo tarda, ya se ven las primeras motos', async ({ page }) => {
  await page.route('**/indice.json*', () => {});
  await page.goto('./listas/para-curvas/');
  await expect(page.locator('.card h3').first()).toBeVisible();
  await expect(total(page)).toHaveText(/^\d+ motos$/);
});

// Sin reintento, la página se quedaba en blanco.
for (const path of ['./catalogo/?q=naked', './comparar/?q=z900 vs cb650r'])
  test(`si el buscador no se descarga, ${path} se puede reintentar`, async ({
    page,
  }) => {
    await page.route('**/answer.*.js', (route) => route.abort());
    await page.goto(path);
    await expect(
      page.getByText('No se ha podido cargar el buscador'),
    ).toBeVisible();
    await page.unroute('**/answer.*.js');
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.locator('.card').first()).toBeVisible();
  });

test('si el catálogo falla, una búsqueda se puede reintentar', async ({
  page,
}) => {
  await page.route('**/indice.json*', (route) => route.abort());
  await page.goto('./catalogo/?q=naked');
  await expect(
    page.getByRole('heading', { name: /No se ha podido cargar/ }),
  ).toBeVisible();
  await page.unroute('**/indice.json*');
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.locator('.card').first()).toBeVisible();
});
