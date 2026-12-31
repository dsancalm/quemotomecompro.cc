import { expect, test } from '@playwright/test';
import { readCatalog } from '../src/catalog/store';

const catalog = readCatalog();
const withoutPhoto = catalog.find(
  ({ photo, specs }) => !photo && specs.powerKw,
);
// La moto se busca en el catálogo para que una actualización de los datos no rompa el test.
const [older, newer] =
  [
    ...Map.groupBy(
      catalog.filter(({ photo }) => photo),
      ({ brand, model, photo }) => `${brand} ${model} ${photo?.file}`,
    ).values(),
  ].find((versions) => versions.length > 1) ?? [];

// Un dibujo o la foto de otra moto harían creer que es así.
test('una ficha sin foto lo dice y no enseña otra moto en su lugar', async ({
  page,
}) => {
  await page.goto(`./motos/${withoutPhoto?.id}/`);
  await expect(
    page.getByText('Todavía no hay foto de este modelo'),
  ).toBeVisible();
  await expect(page.locator('.stage img')).toHaveCount(0);
});

// Si solo lo dijera la «i» de la foto, quien no la abriera pensaría que es la moto de la ficha.
test('la ficha dice, sin abrir nada, que la foto es de otra generación', async ({
  page,
}) => {
  await page.goto('./motos/yamaha-yzf-r1-2015/');
  const notice = page.getByText('Foto del modelo de 1998');
  await expect(notice).toBeVisible();
  // Un texto reservado a los lectores de pantalla mide 1 px y también cuenta como visible.
  expect((await notice.boundingBox())?.width).toBeGreaterThan(100);
});

test('la ficha dice que la moto se podría limitar al A2', async ({ page }) => {
  await page.goto('./motos/yamaha-mt-07-2014/');
  await expect(page.locator('.keys').getByText('o A2 limitada')).toBeVisible();
  await expect(
    page.getByText('Por potencia se podría limitar para llevarla con el A2.'),
  ).toBeVisible();
});

test('se llega a cualquier ficha desde las marcas', async ({ page }) => {
  await page.goto('./marcas/');
  // Casi nadie escribe el guion del nombre.
  const box = page.getByLabel('Buscar una marca');
  await box.fill('harley davidson');
  const brands = page.locator('.wall').getByRole('link');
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

// Con la moto ya añadida, el botón la quita y no puede seguir diciendo «Comparar».
test('el botón de la ficha dice qué va a hacer', async ({ page }) => {
  await page.goto('./motos/kawasaki-z900-2017/');
  const button = page.locator('.lead .compare');
  await expect(button).toHaveText(/^Comparar/, { useInnerText: true });
  await expect(button).toHaveAccessibleName(/^Comparar Kawasaki Z900, 2017/);
  const before = await button.boundingBox();
  await button.click();
  await expect(button).toHaveAccessibleName(
    /^Añadida, quitar Kawasaki Z900, 2017/,
  );
  // Junto al texto se leería «pulsado», que parece decir que ya se ha quitado.
  await expect(button).not.toHaveAttribute('aria-pressed');
  // El texto visible no es el de los dos estados a la vez.
  await expect(button.getByText('Comparar', { exact: true })).toBeHidden();
  await page.mouse.move(0, 0);
  await expect
    .poll(async () => (await button.boundingBox())?.width)
    .toBe(before?.width);
  await button.click();
  await expect(button).toHaveAccessibleName(/^Comparar Kawasaki Z900, 2017/);
});

test('en el móvil, las generaciones van en una fila que empieza en la actual', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'En el escritorio caben todas.');
  const [first, ...others] = [
    ...Map.groupBy(catalog, ({ brand, model }) => `${brand} ${model}`).values(),
  ].reduce((most, versions) =>
    versions.length > most.length ? versions : most,
  );
  await page.goto(`./motos/${others.at(-1)?.id}/`);
  const current = page.locator('.versions [aria-current]');
  await expect(current).toBeInViewport({ ratio: 1 });
  const list = page.locator('.versions');
  expect((await list.boundingBox())?.height).toBeLessThan(70);
  // Con el tabulador, cada una se ve entera, también la que asomaba cortada por el borde.
  await list.locator(`a[href$="/motos/${first?.id}/"]`).focus();
  for (const _ of others) {
    await expect(list.locator(':focus')).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab');
  }
  await expect(current).toBeFocused();
  await expect(current).toBeInViewport({ ratio: 1 });
});

test('sin foto de lado dice cuánto sobra o falta, y no dibuja ruedas', async ({
  page,
}) => {
  const bike = catalog.find(({ photo, specs }) => !photo && specs.seatHeightMm);
  await page.goto(`./motos/${bike?.id}/`);
  const reach = page.locator('.reach');
  const seat = Number(await reach.getAttribute('data-seat'));
  await reach.getByRole('slider').fill('150');
  const limit = Number.parseInt(
    (await reach.locator('.limit').textContent()) ?? '',
    10,
  );
  await expect(reach.locator('.spare')).toHaveText(String(seat - limit));
  await expect(reach.locator('.which')).toHaveText('te faltan');
  await expect(reach.locator('circle')).toHaveCount(0);
});

test('sin motos parecidas, la ficha lleva a las de su tipo', async ({
  page,
}) => {
  await page.goto('./motos/zero-ds-2011/');
  const link = page.getByRole('link', {
    name: /^Ver las \d+ trail eléctricas/,
  });
  const count = (await link.textContent())?.match(/\d+/)?.[0];
  await link.click();
  await page.waitForURL('**/catalogo/?tipo=adventure&energia=electric');
  await expect(
    page.getByText(new RegExp(`^${count} motos`)).first(),
  ).toBeVisible();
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

// Lo primero que se ve de una ficha no puede ser un puesto de feria a toda cabecera.
test('la foto que conserva su fondo va debajo de la cabecera, entera y con su autor', async ({
  page,
}) => {
  await page.goto('./motos/ducati-851-1992/');
  await expect(page.locator('.stage img')).toHaveCount(0);
  const photo = page.getByRole('img', { name: 'Ducati 851' });
  await expect(photo).toHaveJSProperty('complete', true);
  expect(
    await photo.evaluate(
      (img: HTMLImageElement) =>
        Math.abs(
          img.clientWidth / img.clientHeight -
            img.naturalWidth / img.naturalHeight,
        ) < 0.02 && getComputedStyle(img).filter,
    ),
  ).toBe('none');
  await expect(
    page.locator('figcaption').getByText(/^Foto de .+, CC BY/),
  ).toBeVisible();
});

test('por unos milímetros no se asegura que se llega bien', async ({
  page,
}) => {
  const bike = catalog.find(
    ({ photo, specs }) => !photo && specs.seatHeightMm === 820,
  );
  await page.goto(`./motos/${bike?.id}/`);
  const reach = page.locator('.reach');
  await reach.getByRole('slider').fill('170');
  await expect(reach.locator('.verdict')).toHaveText(
    'Llegas justo con 1,70 m.',
  );
  await expect(reach.locator('.even')).toBeVisible();
  await expect(reach.locator('.spare')).toBeHidden();
});
