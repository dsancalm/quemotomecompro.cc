import { expect, type Locator, type Page, test } from '@playwright/test';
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
  await page.locator('.walk .track').focus();
  for (const link of await page.locator('.walk h3 a').all()) {
    while (!(await link.evaluate((a) => a === document.activeElement)))
      await page.keyboard.press('Tab');
    await expect(link).toBeInViewport({ ratio: 0.9 });
  }
});

// Las fotos de Commons no se pueden publicar sin indicar el autor y la licencia.
test('las fotos de los tipos llevan su autor y su licencia', async ({
  page,
}) => {
  await page.goto('./');
  const credits = page.locator('.types .credits');
  await expect(credits.getByRole('link')).toHaveCount(12);
  await expect(credits).toContainText(
    /^\s*Fotos: (?:[^()]+ \([^()]+, (?:CC [^()]+|dominio público)\)(?:, )?){12}/,
  );
});

test('las flechas pasean por los años', async ({ page, isMobile }) => {
  test.skip(isMobile, 'En el móvil el paseo se arrastra con el dedo.');
  await page.goto('./');
  // Cuando la página se carga con resultados, el paseo está oculto y las flechas no deben quedarse
  // desactivadas.
  await page.getByRole('link', { name: 'Mido 1,60 m' }).click();
  await expect(page.locator('.ranked')).toBeVisible();
  await page.reload();
  await expect(page.locator('.ranked')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.ranked')).toBeHidden();
  await page.evaluate(() => document.activeViewTransition?.finished);
  const seventh = page.locator('.walk .tile').nth(6);
  await expect(seventh).not.toBeInViewport();
  const next = page.getByRole('button', { name: 'Motos siguientes' });
  await next.click();
  // Si se pulsa a medio camino, el segundo paso se quedaría corto.
  await expect(page.locator('.walk .tile').nth(4)).toBeInViewport({
    ratio: 0.9,
  });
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
  // Mientras se muestra la comparativa, la barra no es necesaria.
  await expect(tray).toBeHidden();
});

test('cambiar de tipo enseña las suyas', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('radio', { name: 'Trail' }).check({ force: true });
  await expect(page.getByRole('list', { name: 'Trail' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Naked' })).toBeHidden();
});

test('al recargar sigue abierto el último tipo elegido', async ({ page }) => {
  await page.goto('./');
  await page.locator('.leaders .pick', { hasText: 'Scooter' }).click();
  await expect(page.getByRole('list', { name: 'Scooter' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('list', { name: 'Scooter' })).toBeVisible();
});

test('ir y volver de tipo deprisa no deja el hueco vacío', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('radio', { name: 'Naked' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  // Tiempo que tardaría en cambiar, si cambiara.
  await page.waitForTimeout(1200);
  await expect(page.getByRole('list', { name: 'Naked' })).toBeVisible();
});

/** Elementos que se animan por su cuenta al abrir el enlace. */
async function travellers(page: Page, link: Locator) {
  await page.addInitScript(() => {
    addEventListener('pagereveal', async ({ viewTransition }) => {
      await viewTransition?.ready;
      const parts = document
        .getAnimations()
        .map(({ effect }) => (effect as KeyframeEffect).pseudoElement ?? '')
        .filter((part) => part.startsWith('::view-transition-'));
      document.documentElement.dataset.parts = parts.sort().join(' ');
    });
  });
  const from = page.url();
  await link.click();
  await page.waitForURL((url) => url.href !== from);
  const html = page.locator('html[data-parts]');
  return html.getAttribute('data-parts');
}

test('de los resultados a la ficha solo viaja la moto pulsada', async ({
  page,
}) => {
  await page.goto('./?q=naked de 600 cc');
  const results = page.getByRole('list', { name: 'Motos recomendadas' });
  const parts = await travellers(page, results.getByRole('link').first());
  expect(parts).toMatch(/\(bike\).*\(field\)/);
  expect(parts).not.toContain('bike-');
  // Si se fundiera con la foto anterior, la moto y su color se verían desvaídos.
  expect(parts).not.toMatch(/(old|new)\((bike|field|masthead)\)/);
});

test('mientras no llega la foto, no se ve su sombra sola', async ({ page }) => {
  await page.route('**/photos/**', (route) => route.abort());
  await page.goto('./');
  await expect(page.locator('.cover .shadow-cast')).toBeHidden();
  await page.unroute('**/photos/**');
  await page.reload();
  await expect(page.locator('.cover .shadow-cast')).toBeVisible();
});

// El titular de la portada es muy grande. Si el aviso heredase su tamaño, el buscador quedaría
// fuera de la pantalla.
test('si el catálogo no carga, el buscador y el aviso se ven sin bajar', async ({
  page,
}) => {
  await page.route('**/indice.json*', (route) => route.abort());
  await page.goto('./');
  await page.fill('#query', 'naked');
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: /No se ha podido cargar/ }),
  ).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#query')).toBeInViewport({ ratio: 1 });
});

// En un móvil con mala cobertura, el icono de imagen rota ocuparía toda la foto.
test('si la primera foto falla, no se ve rota ni retrasa las demás', async ({
  page,
}) => {
  await page.route('**/photos/yamaha-mt07.webp', (route) => route.abort());
  await page.goto('./?q=naked');
  const photos = page.locator('.ranked .shot');
  await expect(photos.first()).toBeHidden();
  const isHeld = await photos
    .nth(1)
    .locator('img')
    .evaluate((photo) => getComputedStyle(photo).display === 'none');
  expect(isHeld).toBe(false);
});

// La lista está a mitad de una página larga. Si no se espera a leer la página entera, la moto se
// desvanece en lugar de desplazarse.
test('al volver de la ficha, la moto regresa a su sitio de la portada', async ({
  page,
}) => {
  await page.goto('./');
  const parts = await travellers(page, page.locator('.walk h3 a').first());
  expect(parts).toMatch(/\(bike\).*\(field\)/);
  await page.goBack();
  await expect(page.locator('html[data-parts*="(bike)"]')).toBeAttached();
});

test('un duelo no lleva a ninguna ficha: sus motos no viajan', async ({
  page,
}) => {
  await page.goto('./');
  const parts = await travellers(page, page.locator('.duels a').first());
  expect(parts).not.toMatch(/bike|field/);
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
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => (animation as CSSAnimation).animationName),
  );
  expect(running).toEqual([]);
  expect(await violations(page)).toEqual([]);
});

// Las motos aparecen al desplazarse por la página. Sin los estilos de impresión, salían cortadas y
// las gráficas, vacías.
for (const path of ['./', './motos/kawasaki-z900-2017/'])
  test(`en papel no queda nada a medio entrar en ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.emulateMedia({ media: 'print' });
    const moving = await page
      .locator('.shot, .standings path')
      .evaluateAll(
        (parts) =>
          parts.filter(
            (part) => getComputedStyle(part).animationName !== 'none',
          ).length,
      );
    expect(moving).toBe(0);
  });

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('el menú no lleva a apartados que no se ven', async ({
    page,
    isMobile,
  }) => {
    await page.goto('./');
    if (isMobile) await page.getByRole('button', { name: 'Menú' }).click();
    const links = page.locator('#menu a[href*="#"]:visible');
    expect(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) {
      const href = await link.getAttribute('href');
      await expect(page.locator(`${href?.replace(/^.*#/, '#')}`)).toBeVisible();
    }
  });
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
  for (let step = 0; step < 150; step += 1) {
    await page.keyboard.press('Shift+Tab');
    const name = await page.evaluate(async () => {
      const link = document.activeElement;
      if (!link || link === document.body) return undefined;
      // La cabecera se alcanza mediante un desplazamiento suave y no es visible hasta que este
      // termina.
      if (link.closest('.masthead')) return '';
      // Son los dos cuadros que tarda en asentarse el desplazamiento.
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

test('con la página muy ampliada, la barra de comparar no la tapa', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 200 });
  await page.goto('./motos/kawasaki-z900-2017/');
  await page
    .getByRole('button', { name: 'Comparar Kawasaki Z900', exact: true })
    .click();
  const tray = page.getByRole('complementary', { name: 'Motos para comparar' });
  await expect(tray).toBeVisible();
  await expect(tray).not.toBeInViewport();
});
