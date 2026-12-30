import { expect, test } from '@playwright/test';
import { violations } from './axe';

test('aparta dos motos de sitios distintos y las compara', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900, 2017' })
    .click();
  await page.goto('./listas/mas-vendidas/');
  await page.locator('.explorer[data-live]').waitFor();
  await page.locator('.card .compare').first().click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  await expect(tray).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await tray.getByRole('link', { name: 'Comparar 2' }).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  // Mientras se muestra la comparativa, la barra no es necesaria.
  await expect(tray).toBeHidden();
});

test('añade motos escribiendo su nombre, hasta cuatro', async ({ page }) => {
  // La lista se abre sin estilos que bloquee la política de contenido.
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('./comparar/');
  for (const [name, model] of [
    ['mt07', 'MT-07'],
    ['z650', 'Z650'],
    ['sv 650', 'SV650'],
    ['cb650r', 'CB650R'],
  ] as const) {
    await page.getByRole('combobox').pressSequentially(name);
    await page.getByRole('option').first().click();
    await expect(page.locator('.versus h3', { hasText: model })).toBeVisible();
    // Se puede seguir con el teclado desde donde se estaba.
    await expect(page.locator(':focus')).toHaveAccessibleName(
      model === 'CB650R' ? /^Quitar Yamaha MT-07/ : 'Añadir otra moto',
    );
  }
  await expect(page.getByRole('combobox')).toHaveCount(0);
  expect(errors).toEqual([]);
  await expect(page.locator('.verdict').first()).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.goBack();
  await expect(page.getByRole('columnheader')).toHaveCount(3);
});

// Si se vieran las comparativas propuestas, la página cambiaría entera al llegar el catálogo.
test('con motos apartadas no se enseña antes el comparador vacío', async ({
  page,
}) => {
  await page.route('**/indice.json*', () => {});
  const duels = page.getByRole('heading', { name: 'Las dudas de siempre' });
  await page.goto('./comparar/');
  await expect(duels).toBeVisible();
  await page.evaluate(() => {
    localStorage.garage = JSON.stringify([
      { id: 'yamaha-mt-07-2014', name: 'Yamaha MT-07' },
    ]);
  });
  await page.reload();
  await expect(duels).toBeHidden();
  await page.unroute('**/indice.json*');
  await page.reload();
  await expect(
    page.getByRole('columnheader', { name: /^Yamaha MT-07/ }),
  ).toBeVisible();
});

// Al volver se debe ver la comparativa anterior, y no la moto recién quitada ni las de la barra.
test('«Atrás» deshace cada cambio, también en la barra', async ({ page }) => {
  const parked = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('garage') ?? '[]').length,
    );
  const shows = async (count: number) => {
    await expect(page.locator('.versus h3')).toHaveCount(count);
    await expect.poll(parked).toBe(count);
  };
  const pick = async (name: string) => {
    await page.getByRole('combobox').pressSequentially(name);
    await page.getByRole('option').first().click();
  };
  await page.goto('./comparar/');
  await pick('mt07');
  await shows(1);
  await pick('z650');
  await shows(2);
  await page.goBack();
  await shows(1);
  await page.goBack();
  await shows(0);
  await page.goForward();
  await shows(1);
  // Las motos que venían de la barra también quedan en la dirección.
  await page.goto('./comparar/');
  await shows(1);
  await page.getByRole('button', { name: /^Quitar/ }).click();
  await shows(0);
  await page.goBack();
  await shows(1);
});

// Con doce opciones, tres de cada cuatro Vespa no aparecerían y nada lo diría.
test('ofrece todas las motos con ese nombre o dice que hay más', async ({
  page,
}) => {
  await page.goto('./comparar/');
  const field = page.getByRole('combobox');
  const more = page.getByText('Hay más motos. Escribe el año o la cilindrada.');
  await field.pressSequentially('honda');
  await expect(page.getByRole('option')).toHaveCount(50);
  await expect(more).toBeVisible();
  await field.fill('vespa');
  await expect(more).toBeHidden();
  expect(await page.getByRole('option').count()).toBeGreaterThan(12);
});

test('una comparativa impresa se lee sin los fondos', async ({ page }) => {
  await page.goto('./comparar/?q=z900 vs cb650r');
  const verdict = page.locator('.verdict').first();
  await verdict.waitFor();
  await page.emulateMedia({ media: 'print' });
  await expect(verdict).toHaveCSS('color', 'rgb(20, 26, 33)');
  await expect(page.locator('.foot')).toBeHidden();
  await expect(page.locator('.versus .space')).toBeHidden();
});

test('se elige con el teclado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'En el móvil no hay flechas.');
  await page.goto('./comparar/');
  await page.getByRole('combobox').pressSequentially('africa twin');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(
    page.locator('.versus h3', { hasText: 'Africa Twin' }),
  ).toBeVisible();
});

test('una ficha lleva a compararla con otra parecida', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('link', { name: /^Compararlas/ })
    .first()
    .click();
  await expect(
    page.getByRole('columnheader', { name: /^Kawasaki Z900/ }),
  ).toBeVisible();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
});

test('muestra solo las filas en las que se diferencian', async ({ page }) => {
  await page.goto('./comparar/?q=z900 vs cb650r');
  const rows = page.locator('.facts tbody tr:visible');
  await expect(rows.first()).toBeVisible();
  const all = await rows.count();
  const box = page.getByRole('checkbox', {
    name: 'Mostrar solo las diferencias',
  });
  await box.check();
  expect(await rows.count()).toBeLessThan(all);
  await box.uncheck();
  expect(await rows.count()).toBe(all);
});

test('con la página muy ampliada, la barra de comparar no la tapa', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 200 });
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900, 2017' })
    .click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  await expect(tray).toBeVisible();
  await expect(tray).not.toBeInViewport();
});

// Hay modelos con cinco generaciones, que salen seguidas en las listas.
test('cada botón de comparar dice de qué generación es', async ({ page }) => {
  await page.goto('./catalogo/?q=honda cbr600rr');
  await page.locator('.card h3').first().waitFor();
  const names = await page
    .locator('.card .compare')
    .evaluateAll((all) => all.map(({ ariaLabel }) => ariaLabel));
  expect(names.length).toBeGreaterThan(1);
  expect(new Set(names).size).toBe(names.length);
});

// Con una celda menos arriba, un lector de pantalla asociaría cada cifra a la moto de al lado.
test('la fila de los títulos tiene tantas celdas como las demás', async ({
  page,
}) => {
  await page.goto('./comparar/?q=z900 vs cb650r');
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  for (const row of await page.getByRole('row').all())
    await expect(
      row
        .getByRole('columnheader')
        .or(row.getByRole('rowheader'))
        .or(row.getByRole('cell')),
    ).toHaveCount(3);
});
