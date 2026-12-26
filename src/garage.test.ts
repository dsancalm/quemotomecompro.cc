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
    <p role="status" class="notice"></p>`;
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
  // Sin verlo, el botón parecería roto.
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
  expect(document.documentElement.hasAttribute('data-parked')).toBe(true);
  (document.querySelector('[data-empty]') as HTMLElement).click();
  expect(document.documentElement.hasAttribute('data-parked')).toBe(false);
});

it('la que se añade a la comparativa de la barra no se pierde al salir', () => {
  const added = { id: 'SV650', name: 'SV650', photo: 'photos/sv650.webp' };
  for (const name of NAMES.slice(0, 2)) button(name).click();
  // Una comparativa escrita a mano no toca lo que hay apartado.
  park(added, ['CB650R', 'Trident 660']);
  expect(go().textContent).toBe('Comparar 2');
  park(added, NAMES.slice(0, 2));
  expect(go().textContent).toBe('Comparar 3');
  expect(button('SV650').ariaPressed).toBe('true');
});

it('la que se quita de una comparativa sale también de la barra', () => {
  for (const name of NAMES.slice(0, 3)) button(name).click();
  unpark('Z650');
  expect(go().textContent).toBe('Comparar 2');
  expect(button('Z650').ariaPressed).toBe('false');
});

it('las recuerda en la página siguiente y no se rompe con datos ajenos', () => {
  button('MT-07').click();
  button('MT-07').ariaPressed = 'false';
  dispatchEvent(new Event('pageshow'));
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

it('si el navegador no deja guardar, junta motos igualmente', () => {
  const setItem = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new Error('sin permiso');
    });
  const getItem = vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null);
  button('MT-07').click();
  button('Z650').click();
  expect(go().textContent).toBe('Comparar 2');
  (document.querySelector('[data-empty]') as HTMLElement).click();
  expect(document.documentElement.hasAttribute('data-parked')).toBe(false);
  setItem.mockRestore();
  getItem.mockRestore();
});

it('la comparativa se abre sin recargar solo si alguien la atiende', () => {
  button('MT-07').click();
  button('Z650').click();
  const click = () => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    go().dispatchEvent(event);
    return event.defaultPrevented;
  };
  // En una ficha no hay buscador: el enlace tiene que navegar.
  expect(click()).toBe(false);
  let detail: unknown;
  const attend = (event: Event) => {
    event.preventDefault();
    detail = (event as CustomEvent).detail;
  };
  addEventListener('versus', attend, { once: true });
  expect(click()).toBe(true);
  expect(detail).toBe(go().href);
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
