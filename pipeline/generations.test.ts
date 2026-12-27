import { describe, expect, it } from 'vitest';
import { type Row, toGenerations } from './generations.ts';

const row = (year: number, extra: Partial<Row> = {}): Row => ({
  brand: 'YAMAHA',
  model: 'MT-09',
  year,
  units: 500,
  displacementCc: 847,
  powerKw: 85,
  weightKg: 193,
  ...extra,
});
const years = (rows: Row[]) =>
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

  it('no toma por primer año el primero del registro grande', () => {
    // Los datos de la DGT empiezan en 2014 y multiplican por cien los de la RDW.
    const rdw = [2010, 2011, 2012, 2013].map((year) =>
      row(year, { units: 50, registry: 'rdw' }),
    );
    const dgt = [2014, 2015].map((year) =>
      row(year, { units: 5000, registry: 'dgt' }),
    );
    expect(years([...rdw, ...dgt])).toEqual([[2010, 2015]]);
  });

  it('ve el cambio que un registro anota aunque el otro redondee distinto', () => {
    const generations = years([
      row(2013, { units: 50, registry: 'rdw', powerKw: 9 }),
      row(2014, { registry: 'dgt', powerKw: 8.6 }),
      row(2015, { registry: 'dgt', powerKw: 8.6 }),
      row(2016, { registry: 'dgt', powerKw: 9.2 }),
      row(2017, { registry: 'dgt', powerKw: 9.2 }),
    ]);
    expect(generations).toEqual([
      [2013, 2015],
      [2016, 2017],
    ]);
  });

  it('una moto suelta de años antes no borra la serie que viene después', () => {
    const old = row(1995, { units: 1 });
    const series = [row(2012, { units: 12 }), row(2013, { units: 9 })];
    expect(years([old, ...series])).toContainEqual([2012, 2013]);
    // En el caso contrario, las pocas unidades posteriores son motos antiguas que se vuelven a
    // matricular.
    expect(years([row(1995), row(2012, { units: 21 })])).toEqual([
      [1995, 1995],
    ]);
  });

  it('no parte una enduro porque un año se homologue limitada', () => {
    const enduro = { displacementCc: 450, weightKg: 120 };
    const rows = [2014, 2015, 2016, 2017].map((year) =>
      row(year, { ...enduro, powerKw: year < 2016 ? 38 : 10 }),
    );
    expect(toGenerations(rows, 'enduro')).toHaveLength(1);
    expect(toGenerations(rows)).toHaveLength(2);
    // Pasar de 49 a 55 kW implica otro motor, también en una enduro.
    const bigger = [2015, 2016, 2017, 2018].map((year) =>
      row(year, { displacementCc: 690, powerKw: year < 2017 ? 49 : 55 }),
    );
    expect(toGenerations(bigger, 'enduro')).toHaveLength(2);
  });
});
