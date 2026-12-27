// @vitest-environment happy-dom
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { openGarage, park, unpark } from './garage';

const NAMES = ['MT-07', 'Z650', 'SV650', 'CB650R', 'Trident 660'];
const button = (name: string) =>
  document.querySelector(`[data-compare="${name}"]`) as HTMLButtonElement;
const go = () => document.querySelector('.tray a') as HTMLAnchorElement;
const voice = () => document.querySelector('[role="status"]')?.textContent;

beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  document.body.innerHTML = `
    ${NAMES.map((name) => `<button data-compare="${name}" data-name="${name}">Comparar</button>`).join('')}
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

it('con dos motos apartadas enlaza su comparativa', () => {
  button('MT-07').click();
  expect(go().hasAttribute('href')).toBe(false);
  button('Z650').click();
  const url = new URL(go().href, 'https://x.es');
  expect(url.pathname).toBe('/base/');
  expect(url.searchParams.get('q')).toBe('MT-07 vs Z650');
  expect(url.searchParams.getAll('id')).toEqual(['MT-07', 'Z650']);
});

it('no aparta una quinta: el buscador compara cuatro como mucho', () => {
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
  park(added, ['CB650R', 'Trident 660']);
  expect(go().textContent).toBe('Comparar 2');
  park(added, NAMES.slice(0, 2));
  expect(go().textContent).toBe('Comparar 3');
  expect(button('SV650').ariaPressed).toBe('true');
});

it('la que se quita de una comparativa sale también de la barra', () => {
  for (const name of NAMES.slice(0, 3)) button(name).click();
  // Al quitar una moto de una comparativa abierta desde un enlace, la barra no cambia.
  unpark('Z650', ['Z650', 'CB650R', 'Trident 660']);
  expect(go().textContent).toBe('Comparar 3');
  unpark('Z650', NAMES.slice(0, 3));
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
  localStorage.setItem('garage', JSON.stringify([null, {}, ...saved]));
  dispatchEvent(new Event('storage'));
  expect(go().textContent).toBe('Comparar 4');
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
  vi.advanceTimersByTime(5000);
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
  vi.advanceTimersByTime(5000);
  expect(document.querySelector('.notice button')).toBeNull();
  expect(document.activeElement).toBe(document.querySelector('main'));
  vi.useRealTimers();
});

it('un aviso repetido no se va con el tiempo del anterior', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  for (const name of NAMES) button(name).click();
  vi.advanceTimersByTime(4000);
  button('Trident 660').click();
  vi.advanceTimersByTime(4000);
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

it('la comparativa se abre sin recargar solo si alguien la atiende', () => {
  button('MT-07').click();
  button('Z650').click();
  const click = (ctrlKey = false) => {
    const event = new MouseEvent('click', { cancelable: true, ctrlKey });
    go().dispatchEvent(event);
    return event.defaultPrevented;
  };
  // En una ficha no hay buscador, por lo que el enlace debe navegar.
  expect(click()).toBe(false);
  let detail: unknown;
  const attend = (event: Event) => {
    event.preventDefault();
    detail = (event as CustomEvent).detail;
  };
  addEventListener('versus', attend, { once: true });
  // Con Ctrl, el enlace se abre en otra pestaña.
  expect(click(true)).toBe(false);
  expect(click()).toBe(true);
  expect(detail).toBe(go().href);
});

// Si dos elementos tienen el mismo nombre, el navegador no anima ninguno.
it('al abrir la comparativa solo viaja la foto de la barra', () => {
  document.body.insertAdjacentHTML(
    'beforeend',
    '<span class="shot" style="view-transition-name: bike-R7"><button data-compare="R7" data-name="R7" data-photo="r7.webp"></button></span>',
  );
  button('R7').click();
  button('Z650').click();
  addEventListener('versus', (event) => event.preventDefault(), { once: true });
  go().click();
  const nameOf = (selector: string) =>
    document.querySelector<HTMLElement>(selector)?.style.viewTransitionName;
  expect(nameOf('.tray img')).toBe('bike-R7');
  expect(nameOf('.shot')).toBe('none');
  document.querySelector('.shot')?.remove();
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
