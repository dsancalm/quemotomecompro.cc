// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import BikeMap from './BikeMap';

const make = (
  id: string,
  category: IndexedBike['category'],
  weightKg: number,
  powerKw: number,
  registrations: number,
): IndexedBike => ({
  id,
  brand: 'Honda',
  model: id,
  yearFrom: 2020,
  yearTo: 2024,
  category,
  fuel: 'gasoline',
  specs: { weightKg, powerKw },
  registrations,
});
const bikes = [
  make('ligera', 'scooter', 120, 8, 900),
  make('media', 'naked', 200, 70, 500),
  make('pesada', 'custom', 320, 60, 100),
];

/** Textos que se han escrito en el mapa. */
let written: string[] = [];
beforeEach(() => {
  written = [];
  const context = new Proxy(
    { measureText: () => ({ width: 40 }) } as Record<string, unknown>,
    {
      get: (target, key: string) =>
        key === 'fillText'
          ? (text: string) => written.push(text)
          : (target[key] ?? (() => {})),
      set: () => true,
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as never,
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1060);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(508);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const setup = async (props: Partial<Parameters<typeof BikeMap>[0]> = {}) => {
  const view = render(<BikeMap baseUrl="/" bikes={bikes} {...props} />);
  await waitFor(() =>
    expect(view.container.querySelector('[data-ready]')).toBeTruthy(),
  );
  return view;
};
const map = () => screen.getByRole('application');
const limit = (name: RegExp) =>
  screen.getByRole<HTMLInputElement>('spinbutton', { name });

it('al abrir enseña la más matriculada, y las flechas pasan a las demás', async () => {
  await setup();
  expect(screen.getByRole('link', { name: 'Honda ligera' })).toBeTruthy();
  fireEvent.keyDown(map(), { key: 'ArrowRight' });
  fireEvent.keyDown(map(), { key: 'ArrowUp' });
  const link = screen.getByRole<HTMLAnchorElement>('link', {
    name: 'Honda media',
  });
  expect(link.getAttribute('href')).toBe('/motos/media/');
  // Quien no ve el mapa solo tiene este texto.
  expect(screen.getByRole('status').textContent).toBe(
    'Honda media, 2020–2024: 200 kg y 95 CV',
  );
});

it('la zona escrita abre en el catálogo las mismas motos que cuenta', async () => {
  await setup();
  // Los límites al revés se entienden igual.
  fireEvent.input(limit(/Peso mínimo/), { target: { value: '330' } });
  fireEvent.input(limit(/Peso máximo/), { target: { value: '150' } });
  const link = screen.getByRole('link', { name: 'Ver las 2 motos' });
  expect(link.getAttribute('href')).toBe('/catalogo/?peso=150-330');
  fireEvent.click(screen.getByRole('button', { name: 'Quitar la zona' }));
  expect(screen.queryByRole('link', { name: /Ver las/ })).toBeNull();
});

it('en el catálogo, la zona se entrega como filtro en lugar de abrir otra página', async () => {
  const onZone = vi.fn();
  await setup({ onZone });
  fireEvent.click(screen.getByRole('button', { name: 'Marcar las parecidas' }));
  fireEvent.click(screen.getByRole('link', { name: 'Ver la moto' }));
  expect(onZone).toHaveBeenCalledWith({
    peso: [108, 132],
    potencia: [9, 13],
  });
});

it('un tipo destacado se suma a la zona', async () => {
  await setup({ families: [{ type: 'custom', name: 'Custom', count: 1 }] });
  const button = screen.getByRole('button', { name: 'Custom 1 motos' });
  fireEvent.click(button);
  expect(button.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('link', { name: 'Honda pesada' })).toBeTruthy();
  fireEvent.input(limit(/Peso mínimo/), { target: { value: '100' } });
  expect(
    screen.getByRole('link', { name: 'Ver la moto' }).getAttribute('href'),
  ).toBe('/catalogo/?tipo=custom&peso=100-');
});

// Los filtros del catálogo cambian sin parar, y los ejes no deben moverse.
it('al filtrar, la moto que se enseña es de las filtradas y sin montar otro mapa', async () => {
  const { rerender } = await setup();
  const canvas = map().querySelector('canvas');
  rerender(<BikeMap baseUrl="/" bikes={bikes} lit={bikes.slice(1)} />);
  expect(screen.getByRole('link', { name: 'Honda media' })).toBeTruthy();
  expect(map().querySelector('canvas')).toBe(canvas);
});

it('con el ratón se marca una zona arrastrando y se abre la ficha al pulsar', async () => {
  await setup();
  const opened = vi.fn((event: Event) => event.preventDefault());
  screen
    .getByRole('link', { name: 'Honda ligera' })
    .addEventListener('click', opened);
  map().setPointerCapture = () => {};
  // Mil píxeles son 460 kg, y 472 píxeles, 236 CV. Arriba quedan 8 libres.
  const at = (kg: number, cv: number) => ({
    clientX: (kg / 460) * 1000,
    clientY: 8 + 472 - cv * (464 / 236),
    pointerType: 'mouse',
    button: 0,
  });
  fireEvent.pointerDown(map(), at(100, 50));
  fireEvent.pointerMove(map(), at(250, 120));
  fireEvent.pointerUp(map(), at(250, 120));
  expect(screen.getByRole('link', { name: 'Ver la moto' })).toBeTruthy();
  expect(opened).not.toHaveBeenCalled();
  fireEvent.keyDown(map(), { key: 'Escape' });
  fireEvent.pointerMove(map(), at(200, 95));
  expect(screen.getByRole('link', { name: 'Honda media' })).toBeTruthy();
  fireEvent.pointerDown(map(), at(200, 95));
  fireEvent.pointerUp(map(), at(200, 95));
  expect(opened).toHaveBeenCalledOnce();
});

it('en una ficha señala la moto de la página y nombra a sus parecidas', async () => {
  await setup({ here: 'media', near: ['pesada'] });
  await act(() => new Promise((done) => setTimeout(done, 50)));
  expect(written).toContain('Estás aquí');
  expect(written).toContain('Honda pesada');
  expect(screen.getByRole('link', { name: 'Honda media' })).toBeTruthy();
});
