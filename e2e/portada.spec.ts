import { expect, type Page, test } from '@playwright/test';
import { violations } from './axe';

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test('ninguna página incumple su política de contenido', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const path of [
    './',
    './?q=z900 vs cb650r',
    './marcas/',
    './marcas/honda/',
    './motos/kawasaki-z900-2017/',
    './404.html',
  ]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(errors).toEqual([]);
});

test('con el tabulador se ve siempre la moto enfocada del paseo', async ({
  page,
}) => {
  await page.goto('./');
  const links = page.locator('.walk h3 a');
  for (const index of [0, 5, 9]) {
    await links.nth(index).focus();
    await expect(links.nth(index)).toBeInViewport();
  }
});

test('las flechas pasean por los años', async ({ page, isMobile }) => {
  test.skip(isMobile, 'En el móvil el paseo se arrastra con el dedo.');
  await page.goto('./');
  const seventh = page.locator('.walk h3 a').nth(6);
  await expect(seventh).not.toBeInViewport();
  const next = page.getByRole('button', { name: 'Motos siguientes' });
  await next.click();
  await page.waitForTimeout(600);
  await next.click();
  await expect(seventh).toBeInViewport();
});

test('aparta dos motos de páginas distintas y las compara', async ({
  page,
}) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900', exact: true })
    .click();
  await page.goto('./motos/yamaha-mt-07-2014/');
  await page
    .getByRole('button', { name: 'Comparar Yamaha MT-07', exact: true })
    .click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  expect(await violations(page)).toEqual([]);
  await tray.getByRole('link', { name: 'Comparar 2' }).click();
  await expect(page.getByRole('columnheader')).toHaveCount(2);
  // Con la comparativa delante, la barra estorba.
  await expect(tray).toBeHidden();
});

test('en la ficha se pinta en el suelo la cifra que se está leyendo', async ({
  page,
}) => {
  await page.goto('./motos/yamaha-mt-07-2014/');
  const paint = page.locator('.scene .paint');
  await expect(paint).toHaveText('MT-07');
  await page
    .getByRole('heading', { name: 'Peso y medidas' })
    .evaluate((title) => title.scrollIntoView({ block: 'center' }));
  await expect(paint).toHaveText(/ kg$/);
});

test('cambiar de tipo enseña las suyas', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('radio', { name: 'Trail' }).check({ force: true });
  await expect(page.getByRole('list', { name: 'Trail' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Naked' })).toBeHidden();
});

for (const path of ['./', './?utm_source=foro'])
  test(`ir a otra parte de ${path} no borra lo escrito`, async ({ page }) => {
    await page.goto(path);
    const box = page.getByRole('textbox');
    await box.fill('naked para');
    const menu = page.getByRole('button', { name: 'Menú' });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('link', { name: 'Los datos' }).click();
    await expect(page).toHaveURL(/#datos$/);
    await expect(box).toHaveValue('naked para');
  });

test('con menos movimiento no se anima nada y no falta nada', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.locator('.duels dd').first()).toHaveCSS('opacity', '1');
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => (animation as CSSAnimation).animationName),
  );
  expect(running).toEqual([]);
  expect(await violations(page)).toEqual([]);
});

test('una ficha lleva a compararla con otra parecida', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  await expect(
    page.getByRole('heading', { name: 'Carnet mínimo: A' }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: /^Compararlas/ })
    .first()
    .click();
  const table = page.getByRole('region', { name: 'Tabla comparativa' });
  await expect(
    table.getByRole('columnheader', { name: 'Kawasaki Z900' }),
  ).toBeVisible();
  await expect(table.getByRole('columnheader')).toHaveCount(2);
});

for (const path of [
  '',
  'marcas/',
  'marcas/honda/',
  'motos/kawasaki-z900-2017/',
  '404.html',
])
  test(`/${path} cabe en un móvil de 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`./${path}`);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

test('recorriendo la portada con el teclado, nada tapa el enlace enfocado', async ({
  page,
}) => {
  await page.goto('./');
  await page.locator('footer a').last().focus();
  const hidden: string[] = [];
  for (let step = 0; step < 90; step += 1) {
    await page.keyboard.press('Shift+Tab');
    const name = await page.evaluate(async () => {
      const link = document.activeElement;
      if (!link || link === document.body) return undefined;
      // Dos cuadros: lo que tarda en asentarse el desplazamiento.
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const isSeen = [...link.getClientRects()].some(
        ({ x, y, width, height }) =>
          link.contains(
            document.elementFromPoint(x + width / 2, y + height / 2),
          ),
      );
      return isSeen ? '' : link.textContent;
    });
    if (name === undefined) break;
    if (name) hidden.push(name.trim());
  }
  expect(hidden).toEqual([]);
});
