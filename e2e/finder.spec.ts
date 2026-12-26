import { expect, test } from '@playwright/test';
import { violations } from './axe';

test('compara dos motos y abre la ficha de una', async ({ page }) => {
  await page.goto('./');
  expect(await violations(page)).toEqual([]);
  await page.getByRole('textbox').fill('z900 vs cb650r');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('link', { name: 'Honda CB650R' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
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

test('recomienda motos y conserva la búsqueda al volver de una ficha', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('textbox').fill('naked de 600 cc');
  await page.getByRole('button', { name: 'Buscar' }).click();
  const results = page.getByRole('list', { name: 'Motos recomendadas' });
  await expect(results).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.setViewportSize({ width: 360, height: 300 });
  await results.getByRole('link').last().scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => scrollY);
  expect(scrolled).toBeGreaterThan(0);
  await results.getByRole('link').last().click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(results.getByRole('link').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(scrolled);
});

test('Atrás vuelve a la búsqueda anterior', async ({ page }) => {
  await page.goto('./?q=naked');
  const understood = page.getByRole('list', { name: 'Lo que he entendido' });
  await expect(understood).toHaveText('Tipo: naked');
  await page.getByRole('link', { name: 'Z900 vs CB650R' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.goBack();
  await expect(understood).toHaveText('Tipo: naked');
  await expect(page.getByRole('textbox')).toHaveValue('naked');
});

for (const [name, query, content] of [
  ['un texto larguísimo', `z900 vs ${'x'.repeat(180)}`, /No encuentro/],
  ['una comparativa', 'z900 vs cb650r vs mt07 vs r1250gs', /Comparo/],
] as const)
  test(`${name} no desborda la página`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`./?q=${query}`);
    await expect(page.getByText(content)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

test('la tabla desplazada conserva los nombres de los datos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 680, height: 640 });
  await page.goto('./?q=z900 vs cb650r vs mt07 vs r1250gs');
  const region = page.getByRole('region', { name: 'Tabla comparativa' });
  const scrolled = await region.evaluate((table) => {
    table.scrollLeft = 999;
    return table.scrollLeft;
  });
  expect(scrolled).toBeGreaterThan(0);
  const label = region.getByRole('rowheader', { name: 'Potencia' });
  expect((await label.boundingBox())?.x).toBeGreaterThanOrEqual(0);
  // La columna fija no puede tapar el enlace enfocado.
  const first = region.getByRole('link').first();
  await region.getByRole('link').nth(1).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(first).toBeFocused();
  const edge = await label.boundingBox();
  await expect
    .poll(async () => (await first.boundingBox())?.x)
    .toBeGreaterThanOrEqual((edge?.x ?? 0) + (edge?.width ?? 0));
});

test('en el móvil la tabla desplazada no corta la moto a la que se llega', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./?q=z900 vs cb650r vs mt07 vs r1250gs');
  const region = page.getByRole('region', { name: 'Tabla comparativa' });
  await expect(region.getByRole('columnheader')).toHaveCount(4);
  await region.evaluate((table) => {
    table.scrollLeft = 999;
  });
  const label = region.getByRole('rowheader', { name: 'Potencia' });
  expect((await label.boundingBox())?.x).toBeGreaterThanOrEqual(0);
  await region.getByRole('link').nth(1).focus();
  await page.keyboard.press('Shift+Tab');
  const first = region.getByRole('link').first();
  await expect(first).toBeFocused();
  const edge = await region.boundingBox();
  await expect
    .poll(async () => (await first.boundingBox())?.x)
    .toBeGreaterThanOrEqual(edge?.x ?? 0);
});

test('Intro lleva el foco a los resultados', async ({ page }) => {
  await page.goto('./');
  const box = page.getByRole('textbox');
  await box.fill('z900 vs cb650r');
  await box.press('Enter');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(box).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Kawasaki Z900' })).toBeFocused();
});

test.describe('antes de que cargue el JavaScript', () => {
  let hydrate = () => {};

  test.beforeEach(async ({ page }) => {
    const ready = new Promise<void>((resolve) => {
      hydrate = resolve;
    });
    await page.route('**/_astro/*.js', async (route) => {
      await ready;
      await route.continue();
    });
    await page.goto('./', { waitUntil: 'commit' });
  });

  test('buscar no pierde la consulta', async ({ page }) => {
    await page.getByRole('textbox').fill('z900 vs cb650r');
    await page.getByRole('button', { name: 'Buscar' }).click();
    await page.waitForURL(/q=z900/, { waitUntil: 'commit' });
    hydrate();
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveValue('z900 vs cb650r');
  });

  test('no se borra lo que ya se ha escrito', async ({ page }) => {
    await page.getByRole('textbox').fill('naked');
    hydrate();
    await expect(page.getByText('5/200')).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveValue('naked');
  });
});

test('al recargar se sigue por donde se iba leyendo', async ({ page }) => {
  await page.goto('./?q=naked');
  await expect(page.locator('.pick').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => scrollTo({ top: 1300, behavior: 'instant' }));
  await page.reload();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1200);
});

test('con el catálogo lento se ve que está buscando', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  let respond = () => {};
  const ready = new Promise<void>((resolve) => {
    respond = resolve;
  });
  await page.route('**/catalogo.json*', async (route) => {
    await ready;
    await route.continue();
  });
  await page.goto('./');
  await page.getByRole('textbox').fill('naked');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByText('Buscando…')).toBeInViewport();
  respond();
  await expect(page.locator('.pick').first()).toBeVisible();
});
