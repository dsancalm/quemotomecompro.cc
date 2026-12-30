// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { toColumns } from '~/columns';
import { type Filters, select, writeFilters } from '~/explore/filters';
import { rankByWeights } from '~/explore/ranking';
import type Explorer from './Explorer';

const TYPES = ['naked', 'sport', 'adventure'] as const;
/** 60 motos: más que las 12 mejores y que las que se muestran de una vez. */
const catalog = Array.from(
  { length: 60 },
  (_, index): IndexedBike => ({
    id: `m${index}`,
    brand: index % 2 ? 'Honda' : 'Yamaha',
    model: `Modelo ${index}`,
    yearFrom: 2020,
    yearTo: 2026,
    category: TYPES[index % 3] as (typeof TYPES)[number],
    fuel: 'gasoline',
    // La de 0 no tiene peso.
    specs: { powerKw: 30 + index, ...(index && { weightKg: 150 + index }) },
    registrations: 1000 - index,
  }),
);

let View: typeof Explorer;
let isWide = true;
beforeEach(async () => {
  // El catálogo se guarda en el módulo. Con uno nuevo, cada test parte de cero.
  vi.resetModules();
  View = (await import('./Explorer')).default;
  isWide = true;
  vi.stubGlobal('matchMedia', () => ({
    matches: isWide,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal('scrollTo', vi.fn());
  history.replaceState(null, '', '/catalogo/');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open(
  search = '',
  preset: Filters = {},
  fetch: () => Promise<Response> = async () =>
    Response.json(toColumns(catalog)),
) {
  vi.stubGlobal('fetch', fetch);
  history.replaceState(null, '', `/catalogo/${search}`);
  const { bikes, facets } = select(catalog, preset);
  const { container } = render(
    <View
      baseUrl="/"
      indexUrl="/c.json"
      presetQuery={writeFilters(preset)}
      initial={{
        bikes: rankByWeights(bikes, { ventas: 100 }).slice(0, 24),
        total: bikes.length,
        facets,
      }}
    />,
  );
  return container;
}
const ready = (container: HTMLElement) =>
  vi.waitFor(() => expect(container.querySelector('[data-live]')).toBeTruthy());
const total = () => screen.getByRole('status').textContent;
const cards = () => screen.queryAllByRole('heading', { level: 3 });

it('enseña las 12 mejores numeradas y deja llegar hasta la última', async () => {
  const container = await open();
  await ready(container);
  expect(total()).toBe('60 motos');
  expect(screen.getByText('Las 12 más matriculadas')).toBeTruthy();
  expect(container.querySelectorAll('.place')).toHaveLength(12);
  expect(cards()).toHaveLength(48);
  fireEvent.click(screen.getByRole('button', { name: 'Ver más motos' }));
  expect(cards()).toHaveLength(60);
  expect(screen.queryByRole('button', { name: 'Ver más motos' })).toBeNull();
});

it('se ve la lista antes de que llegue el catálogo', async () => {
  await open('', { tipo: ['sport'] }, () => new Promise(() => {}));
  expect(total()).toBe('20 motos');
  expect(cards()).toHaveLength(20);
});

it('filtra al marcar, lo escribe en la dirección y vuelve atrás', async () => {
  await ready(await open());
  fireEvent.click(screen.getByText('Naked'));
  expect(total()).toBe('20 motos');
  expect(location.search).toBe('?tipo=naked');
  fireEvent.click(screen.getByText('Honda', { selector: 'label *' }));
  expect(total()).toBe('10 motos');
  expect(location.search).toBe('?tipo=naked&marca=Honda');
  history.replaceState(null, '', '/catalogo/?tipo=naked');
  fireEvent.popState(window);
  expect(total()).toBe('20 motos');
});

it('cada filtro activo se quita por separado', async () => {
  await ready(await open('?tipo=naked,sport&potencia=100-'));
  const active = within(screen.getByRole('list', { name: 'Filtros activos' }));
  expect(active.getByText('Potencia desde 100 CV')).toBeTruthy();
  fireEvent.click(active.getByRole('button', { name: 'Quitar Naked' }));
  expect(location.search).toBe('?tipo=sport&potencia=100-');
  fireEvent.click(screen.getByRole('button', { name: 'Quitar todos' }));
  expect(location.search).toBe('');
  expect(total()).toBe('60 motos');
});

it('una lista empieza con sus filtros, y al quitarlos se ve todo', async () => {
  await ready(await open('', { tipo: ['sport'] }));
  expect(total()).toBe('20 motos');
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Deportiva' }));
  expect(location.search).toBe('?todo');
  expect(total()).toBe('60 motos');
});

it('escribir un límite filtra, y escrito al revés se entiende igual', async () => {
  await ready(await open());
  const type = (name: string, value: string) => {
    const field = screen.getByRole('textbox', { name });
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value } });
    fireEvent.blur(field);
  };
  type('Potencia: desde', '100');
  expect(location.search).toBe('?potencia=100-');
  type('Potencia: hasta', '60');
  expect(location.search).toBe('?potencia=60-100');
});

it('avisa de las que no tienen el dato que se pide', async () => {
  await ready(await open('?peso=-400'));
  expect(total()).toBe('59 motos');
  expect(screen.getByText(/Otras 1 podrían|Otra podría/)).toBeTruthy();
});

it('sin resultados, ofrece quitar el filtro que los devuelve', async () => {
  await ready(await open('?tipo=naked&velocidad=200-'));
  expect(screen.getByText('Ninguna moto cumple todo')).toBeTruthy();
  // Quitar el tipo no serviría de nada, porque ninguna tiene velocidad.
  expect(screen.queryByRole('button', { name: /Quitar «Naked»/ })).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: /Quitar «Velocidad máxima.*\(20\)/ }),
  );
  expect(total()).toBe('20 motos');
});

it('la tabla ordena por el título que se pulsa', async () => {
  await ready(await open());
  fireEvent.click(screen.getByRole('radio', { name: 'Tabla' }));
  fireEvent.click(screen.getByRole('button', { name: /^Potencia/ }));
  expect(location.search).toBe('?orden=potencia&vista=tabla');
  const [, first] = screen.getAllByRole('row');
  expect(first?.textContent).toContain('Modelo 59');
  const header = screen.getByRole('columnheader', { name: /^Potencia/ });
  expect(header.getAttribute('aria-sort')).toBe('descending');
  // Pulsarlo otra vez vuelve al orden de la lista.
  fireEvent.click(screen.getByRole('button', { name: /^Potencia/ }));
  expect(location.search).toBe('?vista=tabla');
});

it('ordena las tarjetas con el desplegable', async () => {
  await ready(await open());
  fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por' }), {
    target: { value: 'peso' },
  });
  expect(location.search).toBe('?orden=peso');
  expect(cards()[0]?.textContent).toBe('Honda Modelo 1');
});

it('una búsqueda escrita usa el buscador y se combina con los filtros', async () => {
  await ready(await open('?q=naked&marca=Honda'));
  await vi.waitFor(() => expect(total()).toBe('10 motos'));
  expect(screen.getByText('«naked»')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar «naked»' }));
  expect(location.search).toBe('?marca=Honda');
  expect(total()).toBe('30 motos');
});

it('una comparación escrita en el buscador lleva al comparador', async () => {
  const replace = vi.spyOn(location, 'replace').mockReturnValue();
  await open('?q=modelo 1 vs modelo 2');
  await vi.waitFor(() =>
    expect(replace).toHaveBeenCalledWith(
      '/comparar/?q=modelo%201%20vs%20modelo%202',
    ),
  );
  replace.mockRestore();
});

it('si el catálogo no carga, se puede reintentar', async () => {
  const fetch = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValue(Response.json(toColumns(catalog)));
  await open('?tipo=naked', {}, fetch);
  fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
  await vi.waitFor(() => expect(total()).toBe('20 motos'));
});

it('en pantallas estrechas, los filtros se abren en un panel', async () => {
  isWide = false;
  await ready(await open());
  expect(screen.queryByRole('checkbox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
  const panel = within(await screen.findByRole('dialog', { name: 'Filtros' }));
  fireEvent.click(panel.getByText('Naked'));
  expect(panel.getByRole('button', { name: 'Ver 20 motos' })).toBeTruthy();
});

it('entre muchas marcas se puede buscar sin tildes', async () => {
  const many = catalog.map((bike, index) => ({
    ...bike,
    brand: index ? `Marca ${index}` : 'Mondiál',
  }));
  await ready(await open('', {}, async () => Response.json(toColumns(many))));
  const field = screen.getByRole('searchbox', { name: 'Buscar en marca' });
  expect(screen.queryAllByRole('checkbox', { name: /^Marca/ })).toHaveLength(7);
  fireEvent.change(field, { target: { value: 'mondial' } });
  expect(screen.getByRole('checkbox', { name: /^Mondiál/ })).toBeTruthy();
  fireEvent.change(field, { target: { value: 'zzz' } });
  expect(screen.getByText('No hay ninguna con ese nombre.')).toBeTruthy();
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ver las 60' }));
  expect(screen.queryAllByRole('checkbox', { name: /^Marca/ })).toHaveLength(
    59,
  );
});

it('al volver de una ficha recupera las motos que se veían y su altura', async () => {
  history.replaceState({ shown: 96, scrollY: 900 }, '', '/catalogo/');
  vi.stubGlobal('fetch', async () => Response.json(toColumns(catalog)));
  const { bikes, facets } = select(catalog, {});
  const { container } = render(
    <View
      baseUrl="/"
      indexUrl="/c.json"
      initial={{ bikes: bikes.slice(0, 24), total: 60, facets }}
    />,
  );
  await ready(container);
  expect(cards()).toHaveLength(60);
  await vi.waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 900));
});
