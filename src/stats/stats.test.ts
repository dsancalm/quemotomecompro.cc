import { expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { readFilters, select } from '~/explore/filters';
import {
  crossCount,
  medianByYear,
  quantile,
  recordOf,
  STEPS,
  shapeOf,
  spreadBy,
  topBrands,
} from './stats';

const bikes = (
  length: number,
  make: (index: number) => Partial<IndexedBike>,
): IndexedBike[] =>
  Array.from({ length }, (_, index) => ({
    id: `m${index}`,
    brand: 'Yamaha',
    model: `M${index}`,
    yearFrom: 2020,
    yearTo: 2021,
    fuel: 'gasoline',
    specs: {},
    ...make(index),
  }));

it('la cifra central no cambia por una moto con una cifra extrema', () => {
  expect(quantile([1000, 3, 1, 2, 4], 0.5)).toBe(3);
  expect(quantile([], 0.5)).toBeUndefined();
});

it('cada año cuenta las motos que estaban a la venta, sin las de 125', () => {
  const big = bikes(20, (index) => ({
    yearTo: index ? 2021 : 2022,
    specs: { displacementCc: 600, powerKw: 50 },
  }));
  const small = bikes(20, () => ({
    specs: { displacementCc: 125, powerKw: 8 },
  }));
  // En 2022 solo queda una moto, y con ella no se puede hablar de «la moto de 2022».
  expect(medianByYear([...big, ...small], 'potencia')).toEqual([
    { year: 2020, low: 68, value: 68, high: 68, count: 20 },
    { year: 2021, low: 68, value: 68, high: 68, count: 20 },
  ]);
});

// El 20 de enero solo constan las motos más vendidas, y la portada diría que la potencia se dispara.
it('un año recién empezado no cuenta hasta que tiene motos suficientes', () => {
  const make = (lasting: number) =>
    bikes(100, (index) => ({
      yearTo: index < lasting ? 2027 : 2026,
      specs: { displacementCc: 600, powerKw: index < lasting ? 80 : 50 },
    }));
  const lastYear = (lasting: number) =>
    medianByYear(make(lasting), 'potencia').at(-1)?.year;
  expect(lastYear(30)).toBe(2026);
  expect(lastYear(60)).toBe(2027);
});

// Con las cifras más altas y más bajas se ve que las motos se separan aunque la del medio no cambie.
it('cada año da también las cifras que solo pasa una de cada diez', () => {
  const all = bikes(100, (index) => ({
    specs: { displacementCc: 600, weightKg: 100 + index },
  }));
  expect(medianByYear(all, 'peso')[0]).toMatchObject({
    low: 110,
    value: 150,
    high: 190,
  });
});

it('el perfil de un tipo es más alto donde se juntan sus motos', () => {
  const shape = shapeOf([50, 50, 50, 90], 0, 100);
  expect(shape).toHaveLength(STEPS);
  expect(shape.indexOf(1) / (STEPS - 1)).toBeCloseTo(0.5, 1);
  expect(shape[Math.round(0.9 * (STEPS - 1))]).toBeCloseTo(1 / 3, 1);
});

it('el reparto por tipo va del menos al más, sin los tipos con pocas motos', () => {
  const rows = spreadBy(
    [
      ...bikes(20, (index) => ({
        category: 'sport',
        specs: { weightKg: 180 + index },
      })),
      ...bikes(20, (index) => ({
        category: 'scooter',
        specs: { weightKg: 100 + index },
      })),
      ...bikes(3, () => ({ category: 'trial', specs: { weightKg: 70 } })),
    ],
    'tipo',
    'peso',
  );
  expect(rows.map(({ value }) => value)).toEqual(['scooter', 'sport']);
  expect(rows[0]).toMatchObject({ low: 102, middle: 110, high: 118 });
});

// El precio de una moto de 1995 no dice lo que cuesta hoy una de su carnet.
it('con un filtro, cada carnet cuenta y enlaza solo las motos que lo cumplen', () => {
  const small = { displacementCc: 125, powerKw: 8, weightKg: 120 };
  const all = [
    ...bikes(25, () => ({ specs: { ...small, priceEur: 4000 } })),
    ...bikes(30, () => ({
      yearFrom: 1995,
      yearTo: 1999,
      specs: { ...small, priceEur: 1000 },
    })),
  ];
  const [row, ...others] = spreadBy(all, 'carnet', 'precio', {
    anos: [2021, undefined],
  });
  expect(others).toEqual([]);
  expect(row).toMatchObject({ name: 'A1 o B', middle: 4000, count: 25 });
  const params = new URLSearchParams(row?.search);
  expect(select(all, readFilters(params)).bikes).toHaveLength(25);
  expect(params.get('orden')).toBe('precio');
});

// Cada casilla enlaza al catálogo. Si el número no coincidiera, el gráfico parecería falso.
it('cada cruce abre tantas motos como dice, y ninguna se cuenta dos veces', () => {
  const all = bikes(60, (index) => ({
    specs: { weightKg: 100 + index * 3, powerKw: 5 + index },
  }));
  const cells = crossCount(
    all,
    { key: 'peso', cuts: [120, 200] },
    { key: 'potencia', cuts: [15, 49] },
  ).flat();
  for (const { search, count } of cells)
    expect(
      select(all, readFilters(new URLSearchParams(search))).bikes,
    ).toHaveLength(count);
  expect(cells.reduce((sum, { count }) => sum + count, 0)).toBe(60);
});

it('ordena las marcas por sus matriculaciones, no por sus modelos', () => {
  const all = [
    ...bikes(5, () => ({ brand: 'Muchos modelos', registrations: 1 })),
    ...bikes(2, (index) => ({
      brand: 'Un éxito',
      model: index ? 'El bueno' : 'El otro',
      registrations: index ? 890 : 10,
    })),
    ...bikes(1, () => ({ brand: 'Sin dato' })),
  ];
  expect(topBrands(all, 2)).toEqual([
    { brand: 'Un éxito', total: 900, model: 'El bueno' },
    { brand: 'Muchos modelos', total: 5, model: 'M0' },
  ]);
});

// De Beta solo constaba la potencia de una 125, y salía como «la más potente» junto a sus enduros de 450.
it('no da un récord que podría tener otra moto de la que falta el dato', () => {
  const make = (id: string, displacementCc: number, powerKw?: number) =>
    ({
      ...bikes(1, () => ({}))[0],
      id,
      category: 'enduro',
      specs: { displacementCc, powerKw },
    }) as IndexedBike;
  const others = [make('ktm450', 450, 37), make('ktm50', 50, 3)];
  const small = make('rr125', 125, 11);
  const winner = (own: IndexedBike[]) =>
    recordOf(own, 'potencia', [...own, ...others])?.id;
  expect(winner([small, make('rr450', 449)])).toBeUndefined();
  // A una de 50 cc también le falta, pero nunca le ganaría.
  expect(winner([small, make('rr50', 50)])).toBe('rr125');
});
