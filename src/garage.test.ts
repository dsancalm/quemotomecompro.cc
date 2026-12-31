// @vitest-environment happy-dom
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { follow, openGarage } from './garage';

const NAMES = ['MT-07', 'Z650', 'SV650', 'CB650R', 'Trident 660'];
const button = (name: string) =>
  document.querySelector(`[data-compare="${name}"]`) as HTMLButtonElement;
const go = () => document.querySelector('.tray a') as HTMLAnchorElement;
const voice = () => document.querySelector('[role="status"]')?.textContent;

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  document.body.innerHTML = `
    <b data-parked-count></b>
    ${NAMES.map((name) => `<button data-compare="${name}" data-name="${name}" aria-pressed="false">Comparar</button>`).join('')}
    <aside class="tray" data-base="/base/">
      <ol>${'<li></li>'.repeat(4)}</ol><a></a><button data-empty>Vaciar</button>
    </aside>
    <p role="status" class="notice"></p>
    <main tabindex="-1"></main>`;
  openGarage(document.querySelector('.tray') as HTMLElement);
});
afterEach(() => {
  (document.querySelector('[data-empty]') as HTMLElement).click();
});

it('con una moto lleva a elegir otra, y con dos a su comparativa', () => {
  button('MT-07').click();
  expect(go().textContent).toBe('Elegir otra');
  // El comparador sin motos en la dirección empieza con las de la barra.
  expect(go().getAttribute('href')).toBe('/base/comparar/');
  button('Z650').click();
  const url = new URL(go().href, 'https://x.es');
  expect(url.pathname).toBe('/base/comparar/');
  expect(url.searchParams.getAll('id')).toEqual(['MT-07', 'Z650']);
  expect(url.searchParams.get('q')).toBe('MT-07 vs Z650');
});

it('el menú dice cuántas motos hay apartadas, y nada si no hay ninguna', () => {
  const count = document.querySelector('[data-parked-count]');
  for (const name of NAMES.slice(0, 2)) button(name).click();
  expect(count?.textContent).toBe('2');
  for (const name of NAMES.slice(0, 2)) button(name).click();
  // Un cero se vería como un aviso, porque el recuadro solo se oculta si está vacío.
  expect(count?.textContent).toBe('');
});

// Cada mes cambian las fotos, y las rutas guardadas en el navegador pueden dejar de existir.
it('si la foto de una moto apartada ya no existe, en su hueco se lee el nombre', () => {
  const parked = [{ id: 'R7', name: 'Yamaha R7', photo: 'photos/r7.webp' }];
  localStorage.setItem('garage', JSON.stringify(parked));
  dispatchEvent(new Event('storage'));
  const space = document.querySelector('.tray li');
  expect(space?.textContent).toBe('');
  space?.querySelector('img')?.dispatchEvent(new Event('error'));
  expect(space?.textContent).toBe('Yamaha R7');
  expect(space?.querySelector('img')).toBeNull();
});

it('no aparta una quinta, porque se comparan cuatro como mucho', () => {
  for (const name of NAMES) button(name).click();
  expect(button('Trident 660').ariaPressed).toBe('false');
  expect(voice()).toContain('Quita una');
  // Si el aviso no se viera, parecería que el botón no funciona.
  expect(document.querySelector('.notice')?.hasAttribute('data-shown')).toBe(
    true,
  );
});

it('se quita desde su botón y desde la barra, y se vacía entera', () => {
  for (const name of NAMES.slice(0, 3)) button(name).click();
  button('Z650').click();
  expect(button('Z650').ariaPressed).toBe('false');
  (document.querySelector('[data-remove="MT-07"]') as HTMLElement).click();
  expect(button('MT-07').ariaPressed).toBe('false');
  // El botón pulsado ya no existe. Sin este cambio, el foco volvería al principio de la página.
  expect((document.activeElement as HTMLElement).dataset.remove).toBe('SV650');
  expect(document.documentElement.hasAttribute('data-parked')).toBe(true);
  (document.querySelector('[data-empty]') as HTMLElement).click();
  expect(document.documentElement.hasAttribute('data-parked')).toBe(false);
});

it('un doble toque en Vaciar no se lleva lo que Deshacer devuelve', () => {
  const emptyAll = document.querySelector('[data-empty]') as HTMLElement;
  for (const name of NAMES.slice(0, 2)) button(name).click();
  emptyAll.click();
  emptyAll.click();
  (document.querySelector('.notice button') as HTMLElement).click();
  expect(go().textContent).toBe('Comparar 2');
});

it('la que se añade a la comparativa de la barra no se pierde al salir', () => {
  const added = { id: 'SV650', name: 'SV650', photo: 'photos/sv650.webp' };
  for (const name of NAMES.slice(0, 2)) button(name).click();
  // Una comparativa escrita a mano no modifica las motos guardadas en la barra.
  follow(
    ['CB650R', 'Trident 660'],
    [...['CB650R', 'Trident 660'].map((id) => ({ id, name: id })), added],
  );
  expect(go().textContent).toBe('Comparar 2');
  follow(NAMES.slice(0, 2), [
    ...NAMES.slice(0, 2).map((id) => ({ id, name: id })),
    added,
  ]);
  expect(go().textContent).toBe('Comparar 3');
  expect(button('SV650').ariaPressed).toBe('true');
});

it('la que se quita de una comparativa sale también de la barra', () => {
  for (const name of NAMES.slice(0, 3)) button(name).click();
  // Al quitar una moto de una comparativa abierta desde un enlace, la barra no cambia.
  follow(
    ['Z650', 'CB650R', 'Trident 660'],
    ['Z650', 'CB650R', 'Trident 660']
      .filter((id) => id !== 'Z650')
      .map((id) => ({ id, name: id })),
  );
  expect(go().textContent).toBe('Comparar 3');
  follow(
    NAMES.slice(0, 3),
    NAMES.slice(0, 3)
      .filter((id) => id !== 'Z650')
      .map((id) => ({ id, name: id })),
  );
  expect(go().textContent).toBe('Comparar 2');
  expect(button('Z650').ariaPressed).toBe('false');
});

it('las recuerda en la página siguiente y no se rompe con datos ajenos', () => {
  button('MT-07').click();
  button('MT-07').ariaPressed = 'false';
  const show = (persisted: boolean) =>
    dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
  // Al cargar la página, la barra ya está dibujada. Repetirlo solicitaría el catálogo dos veces.
  show(false);
  expect(button('MT-07').ariaPressed).toBe('false');
  show(true);
  expect(button('MT-07').ariaPressed).toBe('true');
  localStorage.setItem('garage', '{no es JSON');
  dispatchEvent(new Event('storage'));
  expect(document.documentElement.hasAttribute('data-parked')).toBe(false);
});

it('descarta lo guardado que no son motos y lo que pasa de cuatro', () => {
  const saved = NAMES.map((name) => ({ id: name, name }));
  // Sin el nombre, un lector de pantalla leería «Quitar undefined».
  // Y con otro formato fallaría la barra entera, y con ella el buscador de la cabecera.
  const others = [
    null,
    {},
    { id: 'R7' },
    { id: 'R7', name: { es: 'R7' } },
    { id: 'R7', name: 'R7', photo: 7 },
  ];
  localStorage.setItem('garage', JSON.stringify([...others, ...saved]));
  dispatchEvent(new Event('storage'));
  expect(go().textContent).toBe('Comparar 4');
  expect(document.querySelector('[data-remove="R7"]')).toBeNull();
});

it('«Deshacer» devuelve las que se han vaciado y desaparece con el aviso', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const empty = document.querySelector('[data-empty]') as HTMLElement;
  const undo = () => document.querySelector<HTMLElement>('.notice button');
  for (const name of NAMES.slice(0, 2)) button(name).click();
  empty.click();
  undo()?.click();
  expect(go().textContent).toBe('Comparar 2');
  empty.click();
  undo()?.blur();
  vi.runAllTimers();
  // Si el botón estuviera oculto con el aviso, el tabulador se detendría en un elemento que no se
  // ve.
  expect(undo()).toBeNull();
  vi.useRealTimers();
});

it('con el teclado, «Deshacer» recibe el foco y no se va mientras lo tenga', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const undo = () => document.querySelector<HTMLElement>('.notice button');
  button('MT-07').click();
  (document.querySelector('[data-empty]') as HTMLElement).click();
  expect(document.activeElement).toBe(undo());
  vi.advanceTimersByTime(12_000);
  expect(undo()).not.toBeNull();
  undo()?.blur();
  vi.advanceTimersByTime(10_000);
  expect(undo()).toBeNull();
  vi.useRealTimers();
});

it('con el ratón, el aviso se va y el foco vuelve a la página', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  button('MT-07').click();
  (document.querySelector('[data-empty]') as HTMLElement).click();
  // happy-dom considera visible cualquier foco.
  vi.spyOn(
    document.querySelector('.notice') as HTMLElement,
    'querySelector',
  ).mockReturnValueOnce(null);
  vi.advanceTimersByTime(10_000);
  expect(document.querySelector('.notice button')).toBeNull();
  expect(document.activeElement).toBe(document.querySelector('main'));
  vi.useRealTimers();
});

it('un aviso repetido no se va con el tiempo del anterior', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  for (const name of NAMES) button(name).click();
  vi.advanceTimersByTime(6000);
  button('Trident 660').click();
  vi.advanceTimersByTime(6000);
  expect(voice()).toContain('Quita una');
  vi.useRealTimers();
});

it('pulsar otra vez mientras la barra baja no pierde nada', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const animate = () => ({ finished: Promise.resolve() });
  Object.assign(Element.prototype, { animate });
  const twice = (selector: string) => {
    const pressed = document.querySelector<HTMLElement>(selector);
    pressed?.click();
    pressed?.click();
  };
  button('MT-07').click();
  twice('[data-remove]');
  expect(voice()).toBe('Se ha quitado la MT-07');
  await vi.waitFor(() =>
    expect(document.documentElement.hasAttribute('data-parked')).toBe(false),
  );
  button('MT-07').click();
  twice('[data-empty]');
  document.querySelector<HTMLElement>('.notice button')?.click();
  expect(button('MT-07').ariaPressed).toBe('true');
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

it('si el navegador no deja guardar, junta motos igualmente', () => {
  // Un espía no es suficiente, porque happy-dom sigue llamando al método que ya había usado.
  const storage = localStorage;
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem() {
      throw new Error('sin permiso');
    },
  });
  button('MT-07').click();
  button('Z650').click();
  expect(go().textContent).toBe('Comparar 2');
  (document.querySelector('[data-empty]') as HTMLElement).click();
  expect(document.documentElement.hasAttribute('data-parked')).toBe(false);
  vi.stubGlobal('localStorage', storage);
});

it('con el almacén lleno, lo ya guardado no pisa lo que se aparta o se vacía', () => {
  button('MT-07').click();
  const storage = localStorage;
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.getItem(key),
    setItem() {
      throw new Error('lleno');
    },
  });
  button('Z650').click();
  button('SV650').click();
  expect(go().textContent).toBe('Comparar 3');
  (document.querySelector('[data-empty]') as HTMLElement).click();
  expect(document.documentElement.hasAttribute('data-parked')).toBe(false);
  vi.stubGlobal('localStorage', storage);
  // Cuando vuelve a haber espacio, prevalece el contenido guardado.
  button('Z650').click();
  expect(JSON.parse(storage.garage)).toHaveLength(1);
});

it('la moto que vuela a la barra no se queda encima de la página', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel() {} }));
  Object.assign(Element.prototype, { animate });
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML =
    '<span class="shot"><img alt="R7"></span><button data-compare="R7" data-name="R7" data-photo="r7.webp"></button>';
  document.body.append(card);
  Object.defineProperty(card.querySelector('img'), 'naturalWidth', {
    value: 640,
  });
  button('R7').click();
  expect(document.querySelector('.ghost')).toBeTruthy();
  await vi.waitFor(() => expect(document.querySelector('.ghost')).toBeNull());
  card.remove();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});

it('en la ficha, la moto también vuela a la barra', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel() {} }));
  Object.assign(Element.prototype, { animate });
  // La foto y el botón están en columnas distintas.
  const top = document.createElement('div');
  top.className = 'top';
  top.innerHTML =
    '<div class="card"><span class="shot"><img alt="R7"></span></div><div><button data-compare="R7" data-name="R7" data-photo="r7.webp"></button></div>';
  document.body.append(top);
  Object.defineProperty(top.querySelector('img'), 'naturalWidth', {
    value: 640,
  });
  button('R7').click();
  expect(document.querySelector('.ghost')).toBeTruthy();
  await vi.waitFor(() => expect(document.querySelector('.ghost')).toBeNull());
  top.remove();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
