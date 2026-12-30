import { describe, expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { DUELS } from '~/home/picks';
import { isTrike } from '~/search/licence';
import { faceOf } from './faces';
import {
  type RangeKey,
  rangeOf,
  readFilters,
  select,
  writeFilters,
} from './filters';
import { initialFor } from './initial';
import { LISTS, type List } from './lists';
import { rankByWeights } from './ranking';

// Las páginas se generan con el catálogo de cada mes. Estas comprobaciones evitan que una
// actualización deje una lista vacía o con los filtros rotos.
describe.each(LISTS)('$title', (list) => {
  const { bikes } = select(indexed, list.filters);

  it('tiene más de 12 motos, y las 12 primeras tienen los datos que las ordenan', () => {
    expect(bikes.length).toBeGreaterThan(12);
    const { bikes: shown, total } = initialFor(list.filters, list.weights);
    expect(total).toBe(bikes.length);
    const first = shown.slice(0, 12);
    expect(new Set(first.map(({ model }) => model)).size)
      // Dos marcas pueden usar el mismo nombre.
      .toBeGreaterThan(10);
    // Las matriculaciones no se exigen: sin ellas, la moto cuenta como no vendida.
    const keys = Object.keys(list.weights).filter((key) => key !== 'ventas');
    for (const key of keys as RangeKey[]) {
      const unknown = first.filter(
        (bike) => rangeOf(key).of(bike) === undefined,
      );
      expect(unknown, key).toEqual([]);
    }
  });

  it('sus filtros llegan enteros al navegador', () => {
    const query = writeFilters(list.filters);
    const read = readFilters(new URLSearchParams(query));
    expect(select(indexed, read).bikes).toHaveLength(bikes.length);
  });

  it('los pesos suman 100, porque la página los muestra como porcentajes', () => {
    const total = Object.values(list.weights).reduce(
      (sum, weight) => sum + Math.abs(weight),
      0,
    );
    expect(total).toBe(100);
  });
});

const bikesOf = (slug: string) => {
  const { filters, weights } = LISTS.find((list) => list.slug === slug) as List;
  return rankByWeights(select(indexed, filters).bikes, weights);
};

it('ninguna moto de tres ruedas se recomienda por llegar bien al suelo', () => {
  expect(bikesOf('asiento-bajo').filter(isTrike)).toEqual([]);
});

// Las motos que se conocen como de 350 cc tienen 346 o 349, y son las monocilíndricas más conocidas.
it('las 350 entran en la lista de monocilíndricas de 350 o más', () => {
  const sizes = bikesOf('monocilindricas').map((bike) => bike.specs);
  expect(sizes.map((specs) => specs.displacementCc)).toContain(349);
});

it('«Lo más nuevo» empieza por las últimas que han salido', () => {
  const years = bikesOf('lo-mas-nuevo').map(({ yearFrom }) => yearFrom);
  expect(years.slice(0, 12)).toEqual(
    years.toSorted((a, b) => b - a).slice(0, 12),
  );
});

it('hay 20 listas o más, cada una con su dirección y su moto', () => {
  expect(LISTS.length).toBeGreaterThanOrEqual(20);
  expect(new Set(LISTS.map(({ slug }) => slug)).size).toBe(LISTS.length);
  const photos = LISTS.map((list) => faceOf(list).bike.photo?.file);
  expect(new Set(photos).size).toBe(LISTS.length);
  // La portada enseña las listas y, más abajo, las comparativas.
  const inDuels = indexed.filter(({ id }) => DUELS.flat().includes(id));
  for (const { photo } of inDuels) expect(photos).not.toContain(photo?.file);
});
