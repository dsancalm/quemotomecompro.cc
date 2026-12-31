import { expect, type Page, test } from '@playwright/test';
import { violations } from './axe';

/** Abre el buscador como lo haría una persona y espera a que llegue la lista de motos. */
async function openSeek(page: Page, isMobile: boolean) {
  if (isMobile)
    await page.getByRole('button', { name: 'Buscar', exact: true }).tap();
  else await page.keyboard.press('/');
  const box = page.locator('#buscar');
  await expect(box).toBeFocused();
  await expect(box).toHaveRole('combobox');
  return box;
}
const option = (page: Page, name: string | RegExp) =>
  page.getByRole('option', { name });

test('al escribir el nombre de una moto, Intro abre su ficha', async ({
  page,
  isMobile,
}) => {
  await page.goto('./listas/');
  await openSeek(page, isMobile);
  await page.keyboard.type('mt07');
  await expect(option(page, /Yamaha MT-07/).first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/motos\/yamaha-mt-07-/);
});

test('las flechas e Intro abren la moto elegida', async ({
  page,
  isMobile,
}) => {
  await page.goto('./listas/');
  await openSeek(page, isMobile);
  await page.keyboard.type('hornet');
  const second = page
    .getByRole('group', { name: 'Motos' })
    .getByRole('option')
    .nth(1);
  await expect(second).toBeVisible();
  const url = await second.evaluate((row: HTMLAnchorElement) => row.href);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(url);
});

// Quien describe la moto que quiere no debe acabar en la ficha de una cualquiera.
test('Intro busca la frase aunque haya sugerencias', async ({
  page,
  isMobile,
}) => {
  await page.goto('./listas/');
  await openSeek(page, isMobile);
  await page.keyboard.type('honda');
  await expect(option(page, /^Marca Honda/)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/catalogo\/\?q=honda$/);
});

test('con «dudo entre a y b» lo primero es compararlas', async ({
  page,
  isMobile,
}) => {
  await page.goto('./listas/');
  await openSeek(page, isMobile);
  await page.keyboard.type('dudo entre MT-07 y Z650');
  const first = page.getByRole('group').first().getByRole('option').first();
  await expect(first).toHaveText(
    /^Comparar Yamaha MT-\u206007 y Kawasaki Z650/,
  );
  await first.click();
  await expect(page.locator('.versus .lane h3 a')).toHaveCount(2);
});

// Con la cabecera en `sticky`, Chrome subía la página 59 px con cada letra.
test('al buscar a media página, la página no se mueve', async ({
  page,
  isMobile,
}) => {
  await page.goto('./listas/');
  await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' }));
  await openSeek(page, isMobile);
  await page.keyboard.type('ducati');
  await expect(option(page, /^Marca Ducati/)).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(900);
});

test('la lista de motos no se descarga hasta que se va a buscar', async ({
  page,
  isMobile,
}) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.goto('./listas/');
  await page.waitForLoadState('networkidle');
  expect(asked.filter((url) => url.includes('indice.json'))).toEqual([]);
  await openSeek(page, isMobile);
  await expect
    .poll(() => asked.filter((url) => url.includes('indice.json')).length)
    .toBe(1);
});

test('en el móvil ocupa la pantalla, y al cerrarlo el foco vuelve al botón', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador, el campo está en la cabecera.');
  await page.goto('./listas/');
  await openSeek(page, isMobile);
  const box = await page.locator('#buscador').boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, ...page.viewportSize() });
  await page.getByRole('button', { name: 'Cerrar el buscador' }).tap();
  await expect(page.locator('#buscador')).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Buscar', exact: true }),
  ).toBeFocused();
});

// A pantalla completa taparía el enlace que recibe el foco.
test('en el móvil, al salir con el tabulador se cierra', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el ordenador, el campo está en la cabecera.');
  await page.goto('./listas/');
  await openSeek(page, isMobile);
  await page.keyboard.press('Tab');
  await expect(page.locator('#buscador')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#buscador')).toBeHidden();
});

test('las motos vistas salen al volver a buscar', async ({
  page,
  isMobile,
}) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page.goto('./listas/');
  await openSeek(page, isMobile);
  await expect(
    page
      .getByRole('group', { name: 'Vistas hace poco' })
      .getByRole('option', { name: /Kawasaki Z900/ }),
  ).toBeVisible();
});

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('el buscador de la cabecera busca igual', async ({ page, isMobile }) => {
    await page.goto('./listas/');
    if (isMobile)
      await page.getByRole('button', { name: 'Buscar', exact: true }).tap();
    await page.locator('#buscar').fill('naked');
    await page.locator('#buscar').press('Enter');
    await expect(page).toHaveURL(/catalogo\/\?q=naked$/);
  });
});
