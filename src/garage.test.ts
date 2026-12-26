// @vitest-environment happy-dom
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { openGarage } from './garage';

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
      <p role="status"></p>
    </aside>`;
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
});

it('se quita desde su botón y desde la barra, y se vacía entera', () => {
  for (const name of NAMES.slice(0, 3)) button(name).click();
  button('Z650').click();
  expect(button('Z650').ariaPressed).toBe('false');
  (document.querySelector('[data-remove="MT-07"]') as HTMLElement).click();
  expect(button('MT-07').ariaPressed).toBe('false');
  expect(document.body.hasAttribute('data-parked')).toBe(true);
  (document.querySelector('[data-empty]') as HTMLElement).click();
  expect(document.body.hasAttribute('data-parked')).toBe(false);
});

it('las recuerda en la página siguiente y no se rompe con datos ajenos', () => {
  button('MT-07').click();
  button('MT-07').ariaPressed = 'false';
  dispatchEvent(new Event('pageshow'));
  expect(button('MT-07').ariaPressed).toBe('true');
  localStorage.setItem('garage', '{no es JSON');
  dispatchEvent(new Event('storage'));
  expect(document.body.hasAttribute('data-parked')).toBe(false);
});
