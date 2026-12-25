import { describe, expect, it } from 'vitest';
import { toGenerations } from './generations.ts';
import type { Observation } from './observations.ts';

const row = (year: number, extra: Partial<Observation> = {}): Observation => ({
  brand: 'YAMAHA',
  model: 'MT-09',
  year,
  units: 500,
  displacementCc: 847,
  powerKw: 85,
  weightKg: 193,
  ...extra,
});
const years = (rows: Observation[]) =>
  toGenerations(rows).map(({ yearFrom, yearTo }) => [yearFrom, yearTo]);

describe('toGenerations', () => {
  it('abre una generación cuando el motor crece, y no la mezcla con la anterior', () => {
    const next = { displacementCc: 890, powerKw: 87.5 };
    const generations = toGenerations([
      row(2019),
      row(2020),
      row(2021, next),
      row(2022, next),
    ]);
    expect(generations).toMatchObject([
      { yearFrom: 2019, yearTo: 2020, measures: { displacementCc: 847 } },
      { yearFrom: 2021, yearTo: 2022, measures: { displacementCc: 890 } },
    ]);
  });

  it('no parte un modelo porque dos fuentes redondeen distinto', () => {
    expect(
      years([
        row(2019),
        row(2020, { weightKg: 196, powerKw: 84.6 }),
        row(2021),
      ]),
    ).toEqual([[2019, 2021]]);
  });

  it('no parte un modelo por un año con un dato raro que luego vuelve', () => {
    expect(years([row(2019), row(2020, { weightKg: 260 }), row(2021)])).toEqual(
      [[2019, 2021]],
    );
  });

  it('no se fía de un cambio visto en muy pocas motos', () => {
    expect(
      years([row(2019, { units: 40 }), row(2020, { units: 3, weightKg: 260 })]),
    ).toEqual([[2019, 2020]]);
  });

  it('separa motores distintos vendidos con el mismo nombre', () => {
    const generations = toGenerations([
      row(2020, { displacementCc: 125 }),
      row(2020, { displacementCc: 278 }),
    ]);
    expect(generations.map(({ measures }) => measures.displacementCc)).toEqual([
      125, 278,
    ]);
  });

  it('descarta restos de almacén en los extremos', () => {
    expect(
      years([row(2005, { units: 1 }), row(2019), row(2024, { units: 2 })]),
    ).toEqual([[2019, 2019]]);
  });

  it('un nombre recuperado años después es otra moto', () => {
    expect(years([row(1995), row(2019)])).toEqual([
      [1995, 1995],
      [2019, 2019],
    ]);
  });

  it('junta las filas sin cilindrada con el motor más vendido y suma unidades', () => {
    const { displacementCc: _, ...unknown } = row(2019);
    expect(toGenerations([row(2019), unknown])).toMatchObject([
      { units: 1000 },
    ]);
    expect(toGenerations([unknown])).toMatchObject([{ units: 500 }]);
  });

  it('trata una eléctrica como un solo motor aunque declare cilindrada cero', () => {
    const { displacementCc: _, ...electric } = row(2020, { electric: true });
    expect(toGenerations([electric])).toMatchObject([{ electric: true }]);
  });
});
