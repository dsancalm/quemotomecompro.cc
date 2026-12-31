import { expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { FIRST_YEAR, modelsByYear, sagasOf, startOf } from './brand';

const make = (
  model: string,
  yearFrom: number,
  yearTo: number,
  registrations = 1,
  powerKw = 70,
) =>
  ({
    id: `${model}-${yearFrom}`,
    brand: 'Honda',
    model,
    yearFrom,
    yearTo,
    fuel: 'gasoline',
    specs: { powerKw },
    registrations,
  }) as IndexedBike;

// Una generación nueva no es otro modelo, y contarla doblaría la gama del año del cambio.
it('dos generaciones que coinciden un año cuentan como un modelo', () => {
  const years = modelsByYear([
    make('NSR', 1990, 1995),
    make('CB', 2000, 2005),
    make('CB', 2005, 2026),
    make('CBR', 2004, 2026),
  ]);
  const of = (year: number) => years.find((one) => one.year === year)?.count;
  expect([of(1999), of(2003), of(2005)]).toEqual([0, 1, 2]);
});

it('en enero, el año que empieza no parece el final de la marca', () => {
  const bikes = ['A', 'B', 'C', 'D', 'E'].map((model, index) =>
    make(model, 2020, index ? 2025 : 2026),
  );
  expect(modelsByYear(bikes).at(-1)).toEqual({ year: 2025, count: 5 });
});

it('elige los modelos más renovados y los ordena por antigüedad', () => {
  const sagas = sagasOf(
    [
      make('Nueva', 2020, 2026, 900),
      make('CBR', 2000, 2009),
      make('CBR', 2010, 2020),
      make('Gold Wing', 1975, 1999),
      make('Gold Wing', 2000, 2026),
    ],
    2,
  );
  expect(sagas.map(({ model }) => model)).toEqual(['Gold Wing', 'CBR']);
  // Lo anterior a 1990 no se dibuja, y la línea empieza en el borde.
  const [first] = sagas[0]?.generations ?? [];
  expect(first).toMatchObject({
    start: 0,
    years: 1999 - FIRST_YEAR + 1,
    power: '95 CV',
  });
});

it('una generación no tapa la anterior cuando coinciden unos años', () => {
  const [saga] = sagasOf([make('CB', 2000, 2010), make('CB', 2008, 2020)], 1);
  expect(saga?.generations.map(({ years }) => years)).toEqual([8, 13]);
  // Si empiezan el mismo año, una quedaría debajo de la otra y no se podría pulsar.
  const [same] = sagasOf([make('CB', 2000, 2003), make('CB', 2000, 2010)], 1);
  expect(same?.generations.map(({ years }) => years)).toEqual([11]);
});

// La potencia se ve en el alto, y sin una base común un aumento parecería una bajada.
it('mide cada generación con la más potente del modelo y destaca la que se vende', () => {
  const [saga] = sagasOf(
    [
      make('R1', 2000, 2009, 1, 75),
      { ...make('R1', 2010, 2014), specs: {} },
      make('R1', 2015, 2026, 1, 150),
    ],
    1,
  );
  expect(saga?.generations.map(({ rise }) => rise)).toEqual([
    0.5,
    undefined,
    1,
  ]);
  expect(saga?.generations.map(({ isCurrent }) => isCurrent)).toEqual([
    false,
    false,
    true,
  ]);
});

it('la línea de una marca nueva no empieza con décadas vacías', () => {
  expect(startOf([make('GL', 1961, 2026)])).toBe(FIRST_YEAR);
  expect(startOf([make('DS', 2011, 2026)])).toBe(2011);
  expect(startOf([make('S01', 2024, 2026)])).toBeLessThan(2020);
});
