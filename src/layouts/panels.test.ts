// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
import { openPanels } from './panels';

const get = (selector: string) =>
  document.querySelector(selector) as HTMLElement;
const isOpen = (id: string) => get(id).hasAttribute('data-open');
const point = (type: string, selector: string, pointerType = 'mouse') =>
  get(selector).dispatchEvent(new PointerEvent(type, { pointerType }));

/** happy-dom no tiene `popover`. Esto imita que abrir uno cierra el anterior. */
function fakePopover(panel: HTMLElement) {
  const toggle = (newState: string) =>
    panel.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState }));
  panel.showPopover = () => {
    toggle('open');
    for (const other of document.querySelectorAll('[data-open]'))
      other.removeAttribute('data-open');
    panel.setAttribute('data-open', '');
  };
  panel.hidePopover = () => {
    toggle('closed');
    panel.removeAttribute('data-open');
  };
  panel.matches = ((selector: string) =>
    selector === ':popover-open' &&
    panel.hasAttribute('data-open')) as typeof panel.matches;
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = `<nav>
    <div id="a"><a href="/a">A</a><button></button><div id="pa"><a href="/x">x</a></div></div>
    <div id="b"><a href="/b">B</a><button></button><div id="pb"></div></div>
    <a href="/c">C</a></nav>`;
  for (const id of ['a', 'b']) {
    const panel = get(`#p${id}`);
    fakePopover(panel);
    (get(`#${id} button`) as HTMLButtonElement).popoverTargetElement = panel;
  }
  openPanels(get('nav'));
});

it('se abre al detenerse encima, no al pasar de largo ni con el dedo', () => {
  point('pointerenter', '#a');
  vi.advanceTimersByTime(50);
  point('pointerleave', '#a');
  vi.advanceTimersByTime(1000);
  expect(isOpen('#pa')).toBe(false);
  point('pointerenter', '#a', 'touch');
  vi.advanceTimersByTime(1000);
  expect(isOpen('#pa')).toBe(false);
  point('pointerenter', '#a');
  vi.advanceTimersByTime(200);
  expect(isOpen('#pa')).toBe(true);
  point('pointerleave', '#a');
  vi.advanceTimersByTime(1000);
  expect(isOpen('#pa')).toBe(false);
});

it('al pasar a otro menú, el nuevo parte del alto del anterior', async () => {
  Object.defineProperty(get('#pa'), 'offsetHeight', { value: 300 });
  Object.defineProperty(get('#pb'), 'offsetHeight', { value: 500 });
  point('pointerenter', '#a');
  vi.advanceTimersByTime(200);
  expect(get('#pa').style.getPropertyValue('--from')).toBe('0px');
  point('pointerleave', '#a');
  point('pointerenter', '#b');
  vi.advanceTimersByTime(200);
  await Promise.resolve();
  expect(isOpen('#pb')).toBe(true);
  expect(get('#pb').style.getPropertyValue('--from')).toBe('300px');
  expect(get('#pa').style.getPropertyValue('--to')).toBe('500px');
});

// Quien va a pulsar el botón ya tiene el menú abierto por haber pasado por encima.
it('el clic que llega justo después de abrirse no lo cierra', () => {
  const click = () => {
    const event = new MouseEvent('click', { cancelable: true });
    get('#a button').dispatchEvent(event);
    return event.defaultPrevented;
  };
  point('pointerenter', '#a');
  vi.advanceTimersByTime(200);
  expect(click()).toBe(true);
  vi.advanceTimersByTime(1000);
  expect(click()).toBe(false);
});

it('mover el ratón no cierra un menú que se recorre con el teclado', () => {
  point('pointerenter', '#a');
  vi.advanceTimersByTime(200);
  get('#pa a').focus();
  point('pointerleave', '#a');
  vi.advanceTimersByTime(1000);
  expect(isOpen('#pa')).toBe(true);
});

it('al pasar de largo por otro menú y salir, se cierra el que estaba abierto', () => {
  point('pointerenter', '#a');
  vi.advanceTimersByTime(200);
  point('pointerleave', '#a');
  point('pointerenter', '#b');
  vi.advanceTimersByTime(50);
  point('pointerleave', '#b');
  vi.advanceTimersByTime(1000);
  expect(isOpen('#pa')).toBe(false);
  expect(isOpen('#pb')).toBe(false);
});
