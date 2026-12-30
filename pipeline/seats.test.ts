import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bike } from '../src/catalog/schema.ts';
import { LAST_YEAR } from './observations.ts';
import { findSeats, pagesFor, readSeats, withSeat } from './seats.ts';
import type { SheetPage } from './sources/motofichas.ts';
import { mockFetch } from './testing.ts';

const bike: Bike = {
  id: 'yamaha-xmax-125-2014',
  brand: 'Yamaha',
  model: 'XMAX 125',
  yearFrom: 2014,
  yearTo: 2020,
  fuel: 'gasoline',
  specs: { displacementCc: 125 },
  sources: [],
};
const page = (path: string, year?: number, names = ['XMAX125']): SheetPage => ({
  brand: 'Yamaha',
  names,
  url: `https://www.motofichas.com/marcas/yamaha/${path}`,
  ...(year && { year }),
});

describe('pagesFor', () => {
  it('prefiere la última versión de la generación y deja fuera la siguiente', () => {
    const pages = [2006, 2014, 2018, 2021].map((y) => page(`x-${y}`, y));
    expect(pagesFor(bike, pages).map(({ year }) => year)).toEqual([2018, 2014]);
  });

  it('antepone el nombre idéntico a otro que las reglas dan por equivalente', () => {
    const pages = [
      page('xmax-50', 2019, ['XMAX50', 'XMAX125']),
      page('xmax-125', 2016),
    ];
    expect(pagesFor(bike, pages)[0]?.url).toMatch(/xmax-125$/);
  });

  it('no mezcla marcas', () => {
    expect(pagesFor({ ...bike, brand: 'Honda' }, [page('x', 2016)])).toEqual(
      [],
    );
  });
});

describe('findSeats', () => {
  const popular: Bike = { ...bike, registrations: 5000 };
  const url = 'https://www.motofichas.com/marcas/yamaha/xmax-125';
  const sheet = (rows: Record<string, string>) =>
    Object.entries(rows)
      .map(([label, value]) => `<div>${label}</div><div class="rd">${value}`)
      .join('');
  const search = async (html: string, wanted = popular, seats = {}) => {
    const fetch = mockFetch({
      sitemap: () => new Response(`<loc>${url}</loc>`),
      [url]: () => new Response(html),
    });
    const save = vi.fn();
    const search = findSeats([wanted], seats, save);
    await Promise.all([search, vi.runAllTimersAsync()]);
    return { found: save.mock.calls.at(-1)?.[0], fetch };
  };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const good = {
    'Cilindrada exacta': '125 cc',
    'Altura de asiento': '785 mm',
  };

  it('guarda la altura con la página que la publica', async () => {
    const { found } = await search(sheet(good));
    expect(found).toEqual({ [bike.id]: { seatHeightMm: 785, url } });
  });

  it.each([
    ['otro motor', { ...good, 'Cilindrada exacta': '49 cc' }],
    ['una página sin cilindrada', { 'Altura de asiento': '785 mm' }],
    ['la generación siguiente', { ...good, Año: '2023' }],
  ])('no toma el dato de %s, y anota que se buscó', async (_, rows) => {
    const { found } = await search(sheet(rows));
    expect(found).toEqual({ [bike.id]: null });
  });

  it('de un lanzamiento sin dato no anota nada, para buscarlo otra vez', async () => {
    const launch = { ...popular, yearFrom: LAST_YEAR, yearTo: LAST_YEAR };
    const { fetch, found } = await search(
      sheet({ 'Cilindrada exacta': '125 cc' }),
      launch,
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(found).toBeUndefined();
  });

  it('a una eléctrica no le pide cilindrada', async () => {
    const electric: Bike = { ...popular, fuel: 'electric', specs: {} };
    const { found } = await search(
      sheet({ 'Altura de asiento': '785 mm' }),
      electric,
    );
    expect(found[bike.id]).toMatchObject({ seatHeightMm: 785 });
  });

  it('no toma la altura de una versión que tiene su propia ficha', async () => {
    const url = 'https://www.motofichas.com/marcas/suzuki/v-strom-800de';
    mockFetch({
      sitemap: () => new Response(`<loc>${url}</loc>`),
      [url]: () => new Response(sheet(good)),
    });
    const road = { ...popular, brand: 'Suzuki', model: 'V-Strom 800' };
    const trail = {
      ...bike,
      id: 'de',
      brand: 'Suzuki',
      model: 'V-Strom 800DE',
    };
    const seats = {};
    const both = findSeats([road, trail], seats, () => {});
    await Promise.all([both, vi.runAllTimersAsync()]);
    expect(seats).toEqual({ [road.id]: null });
  });

  it('no repite una búsqueda ni busca motos casi únicas', async () => {
    const again = await search('', popular, { [bike.id]: null });
    const rare = await search('', { ...bike, registrations: 5 });
    expect(again.fetch).not.toHaveBeenCalled();
    expect(rare.fetch).not.toHaveBeenCalled();
  });

  it('si la web cambia de formato falla, en vez de anotar que no hay dato', async () => {
    mockFetch({
      sitemap: () => new Response(`<loc>${url}</loc>`),
      [url]: () => new Response('En mantenimiento'),
    });
    const save = vi.fn();
    const failure = expect(findSeats([popular], {}, save)).rejects.toThrow(
      'formato',
    );
    await Promise.all([failure, vi.runAllTimersAsync()]);
    mockFetch({ sitemap: () => new Response('En mantenimiento') });
    await expect(findSeats([popular], {}, save)).rejects.toThrow('índice');
    expect(save).not.toHaveBeenCalled();
  });
});

describe('withSeat', () => {
  const seats = {
    [bike.id]: { seatHeightMm: 785, url: 'https://www.motofichas.com/x' },
  };

  it('rellena el hueco y enlaza la página, que es la condición para citarla', () => {
    expect(withSeat(bike, seats)).toMatchObject({
      specs: { seatHeightMm: 785 },
      sources: [{ url: 'https://www.motofichas.com/x' }],
    });
  });

  it('no sustituye el dato de una fuente abierta', () => {
    const known = { ...bike, specs: { seatHeightMm: 792 } };
    expect(withSeat(known, seats)).toBe(known);
  });

  // El asiento de la Z900 cambió en 2020, dentro de la misma generación. Sin esta marca, la actualización
  // mensual publicaría la altura de una mitad como si fuera la de todas.
  it('la altura de la Z900 de 2017, que varía según el año, no se busca', () => {
    expect(readSeats()['kawasaki-z900-2017']).toBeNull();
  });

  it('deja vacío lo que se buscó y no se encontró', () => {
    expect(withSeat(bike, { [bike.id]: null })).toBe(bike);
  });
});
