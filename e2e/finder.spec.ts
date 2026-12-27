import { expect, test } from '@playwright/test';
import { violations } from './axe';

test('compara dos motos y abre la ficha de una', async ({ page }) => {
  await page.goto('./');
  expect(await violations(page)).toEqual([]);
  await page.getByRole('textbox').fill('z900 vs cb650r');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('link', { name: 'Honda CB650R' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.getByRole('link', { name: 'Kawasaki Z900', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Kawasaki Z900' }),
  ).toBeVisible();
  await expect(page.locator('.rows').getByText('948 cc')).toBeVisible();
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

test('volver de una ficha a los resultados no deja errores en la consola', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await page.goto('./?q=naked');
  await page.locator('.ranked h3 a').first().click();
  await page.waitForURL('**/motos/**');
  await page.goBack();
  await expect(page.locator('.ranked')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Atrás vuelve a la búsqueda anterior', async ({ page }) => {
  await page.goto('./?q=naked');
  const understood = page.getByRole('list', {
    name: 'Criterios de la búsqueda',
  });
  await expect(understood).toHaveText('Tipo: naked');
  await page.getByRole('textbox').fill('z900 vs cb650r');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.goBack();
  await expect(understood).toHaveText('Tipo: naked');
  await expect(page.getByRole('textbox')).toHaveValue('naked');
});

test('Atrás y Adelante vuelven a donde se leía en cada página', async ({
  page,
}) => {
  const scrolled = () => page.evaluate(() => scrollY);
  const read = async (top: number) => {
    await page.evaluate((top) => {
      const isStill = new Promise((resolve) =>
        addEventListener('scrollend', resolve, { once: true }),
      );
      scrollTo({ top, behavior: 'instant' });
      return isStill;
    }, top);
  };
  await page.goto('./');
  await page.getByRole('textbox').fill('naked');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.locator('.ranked')).toBeVisible();
  await expect.poll(scrolled).toBe(0);
  await read(1100);
  await page.goBack();
  await expect(page.locator('.ranked')).toBeHidden();
  await expect.poll(scrolled).toBe(0);
  await read(700);
  await page.goForward();
  await expect(page.locator('.ranked')).toBeVisible();
  await expect.poll(scrolled).toBe(1100);
  await page.goBack();
  await expect(page.locator('.ranked')).toBeHidden();
  await expect.poll(scrolled).toBe(700);
});

test('lo que se pulsa mientras las fotos viajan no se pierde', async ({
  page,
}) => {
  await page.goto('./?q=naked');
  await expect(page.locator('.ranked')).toBeVisible();
  await page.evaluate(() => document.activeViewTransition?.finished);
  const order = (name: string) =>
    page.locator('.orders label').filter({ hasText: name });
  await order('Potencia').click();
  await page.waitForFunction(() => document.activeViewTransition);
  const box = await order('Peso').boundingBox();
  if (!box) throw new Error('No se ve el orden por peso');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole('radio', { name: 'Peso' })).toBeChecked();
});

// La comparativa es más corta que la lista. Si no se guardara la posición, se perdería el punto de
// lectura.
for (const path of ['./', './?q=naked'])
  test(`Atrás desde la comparativa de la barra vuelve a donde se leía en ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    if (path !== './') await expect(page.locator('.ranked')).toBeVisible();
    const buttons = page.locator('main [data-compare]');
    await buttons.nth(0).click();
    await buttons.nth(1).click();
    await page.evaluate(() => scrollTo(0, 3000));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1000);
    const scrolled = await page.evaluate(() => scrollY);
    await page.getByRole('link', { name: 'Comparar 2' }).click();
    await expect(page.locator('.versus')).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    // Mientras la comparativa desaparece, no debe saltar a la altura de la página que vuelve.
    const leaving = page.evaluate(
      () =>
        new Promise((resolve) =>
          addEventListener('popstate', () =>
            requestAnimationFrame(() => resolve(scrollY)),
          ),
        ),
    );
    await page.goBack();
    expect(await leaving).toBe(0);
    await expect(page.locator('.versus')).toBeHidden();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(scrolled);
    await page.goForward();
    await expect(page.locator('.versus')).toBeVisible();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });

for (const [name, query, content] of [
  ['un texto larguísimo', `z900 vs ${'x'.repeat(180)}`, /No se ha encontrado/],
  ['una comparativa', 'z900 vs cb650r vs mt07 vs r1250gs', /Comparativa de/],
  ['una búsqueda que no se entiende', 'qwertyzz', /No se ha entendido/],
] as const)
  test(`${name} no desborda la página`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`./?q=${query}`);
    await expect(page.getByText(content)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    // La comparativa recorta lo que sobresale, por lo que el desbordamiento no se detecta en el
    // ancho de la página.
    const cut = await page
      .locator('.versus :not(.sheet, .sheet *, .tile *)')
      .evaluateAll((parts) =>
        parts
          .filter((part) => part.getBoundingClientRect().right > innerWidth + 1)
          .map((part) => part.className),
      );
    expect(cut).toEqual([]);
  });

// Cuando la tabla es más ancha que el móvil, no se aprecia que falta una moto.
test('en el móvil caben las cuatro motos y sus nombres no se pierden al bajar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./?q=z900 vs cb650r vs mt07 vs r1250gs');
  const table = page.getByRole('table');
  await table
    .getByRole('rowheader', { name: 'Carnet' })
    .scrollIntoViewIfNeeded();
  const names = table.getByRole('columnheader');
  await expect(names).toHaveCount(4);
  // Al quedar fijado arriba, el navegador puede redondear una fracción de píxel.
  for (const name of await names.all())
    await expect(name).toBeInViewport({ ratio: 0.98 });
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
  await expect(page.locator('.results .card').first()).toBeVisible();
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
  await page.route('**/indice.json*', async (route) => {
    await ready;
    await route.continue();
  });
  await page.goto('./');
  await page.getByRole('textbox').fill('naked');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByText('Buscando…')).toBeInViewport();
  respond();
  await expect(page.locator('.results .card').first()).toBeVisible();
});

test('en un ordenador caben todos los tipos de una marca grande', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./marcas/honda/');
  // Sin barra de desplazamiento, con el ratón no se podrían alcanzar los que no caben.
  expect(
    await page
      .locator('.tabs ul')
      .evaluate((list) => list.scrollWidth - list.clientWidth),
  ).toBe(0);
  await page.locator('.tabs a').last().click();
  const tabs = await page.locator('.tabs').boundingBox();
  await expect
    .poll(async () => (await page.locator('.type h2').last().boundingBox())?.y)
    .toBeLessThan(768);
  const title = await page.locator('.type h2').last().boundingBox();
  expect(title?.y).toBeGreaterThan(tabs?.height ?? 0);
});

test('al llegar la letra, los tipos de una marca no saltan de línea', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  let deliver = () => {};
  const delivered = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  await page.route('**/*.woff2', async (route) => {
    await delivered;
    await route.continue();
  });
  await page.goto('./marcas/honda/', { waitUntil: 'domcontentloaded' });
  const tabs = page.locator('.tabs li');
  const lines = () =>
    tabs.evaluateAll((items) =>
      items.map((item) => (item as HTMLElement).offsetTop),
    );
  await expect(tabs.last()).toBeVisible();
  const before = await lines();
  deliver();
  await page.evaluate(() => document.fonts.ready);
  expect(await lines()).toEqual(before);
});
