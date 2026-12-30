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

  // La MT-07 costaba 6600 € en 2014 y 8898 en 2026. Con todos los años, el resultado es 7599, que
  // no es el precio actual.
  it('enseña el precio, el CO2 y la velocidad de los dos últimos años en que constan', () => {
    const rows = [2014, 2015, 2016, 2017].map((year) =>
      row(year, { priceEur: 6600, co2GKm: 139, topSpeedKmh: 195 }),
    );
    const recent = { priceEur: 8898, co2GKm: 117, topSpeedKmh: 210 };
    const [bike] = toGenerations([
      ...rows,
      row(2018, recent),
      row(2019, { ...recent, units: 100 }),
      // La DGT, que trae los datos más nuevos, no publica ni el precio ni la velocidad.
      row(2020, { co2GKm: 117 }),
    ]);
    expect(bike?.measures).toMatchObject(recent);
  });

  // La Road King cuesta 28.850 €, pero en los últimos años constan dos unidades a 13.830.
  it('no toma por precio actual el de unas pocas motos sueltas', () => {
    const [bike] = toGenerations([
      row(2017, { priceEur: 27200 }),
      row(2018, { units: 60, priceEur: 28850 }),
      row(2019, { units: 40 }),
      row(2019, { units: 1, priceEur: 13830 }),
      row(2020, { units: 40 }),
      row(2020, { units: 2, priceEur: 13830 }),
    ]);
    expect(bike?.measures.priceEur).toBe(28850);
  });

  // La ZX-6R de 1996 figura con 147 km/h, que son millas por hora, y la de 1999, con 240.
  it('no toma por velocidad nueva la que solo consta en uno de los dos últimos años', () => {
    const speedOf = (...speeds: number[]) =>
      toGenerations(
        speeds.map((topSpeedKmh, i) => row(2017 + i, { topSpeedKmh })),
      )[0]?.measures.topSpeedKmh;
    expect(speedOf(240, 240, 240, 233, 233)).toBe(233);
    expect(speedOf(240, 240, 147, 240)).toBe(240);
    expect(speedOf(240, 240, 240, 147, 200)).toBe(240);
  });

  // La Z900 de 2025 tiene el asiento más alto y ningún registro anota ese dato.
  it('abre una generación en el año del rediseño que se indica a mano', () => {
    const rows = [2023, 2024, 2025, 2026].map((year) => row(year));
    const spans = toGenerations(rows, 'naked', 2025).map(
      ({ yearFrom, yearTo }) => [yearFrom, yearTo],
    );
    expect(spans).toEqual([
      [2023, 2024],
      [2025, 2026],
    ]);
  });
});
