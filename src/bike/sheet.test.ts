import { describe, expect, it } from 'vitest';
import type { Bike } from '~/catalog/schema';
import { SPEC_KEYS } from '~/catalog/specs';
import { describeBike, explainYears, GROUPS, groupsOf } from './sheet';

const source = (name: string) => ({
  name,
  url: 'https://ejemplo.es/',
  license: 'CC0-1.0',
});
const bike: Bike = {
  id: 'yamaha-mt-07-2014',
  brand: 'Yamaha',
  model: 'MT-07',
  yearFrom: 2014,
  yearTo: 2026,
  category: 'naked',
  fuel: 'gasoline',
  specs: { displacementCc: 689, seatHeightMm: 805, priceEur: 7599 },
  registrations: 34787,
  sources: [source('DGT, microdatos'), source('RDW Open Data')],
};

describe('ficha', () => {
  // Un dato nuevo del esquema que no se asigne a ningún apartado no se mostraría.
  it('coloca todos los datos del esquema', () => {
    const placed = GROUPS.flatMap(({ keys }) => keys);
    // El precio se muestra junto a los años.
    expect([...placed, 'priceEur'].sort()).toEqual([...SPEC_KEYS].sort());
  });

  it('omite los apartados vacíos', () => {
    expect(groupsOf(bike).map(({ title }) => title)).toEqual([
      'Motor',
      'Peso y medidas',
    ]);
  });

  // La tabla y el comparador también la calculan, y las tres pantallas deben dar la misma cifra.
  it('da la autonomía que sale del depósito y el consumo', () => {
    const specs = { tankL: 14, consumptionL100Km: 4 };
    expect(
      groupsOf({ ...bike, specs }).flatMap(({ rows }) => rows),
    ).toContainEqual({ label: 'Autonomía', value: '350 km' });
  });

  it('dice qué moto es aunque no conste el tipo', () => {
    expect(describeBike(bike)).toBe(
      'Naked de 689 cc, con 34.787 unidades matriculadas en España y Países Bajos.',
    );
    const { category: _, registrations: __, ...unknown } = bike;
    expect(describeBike({ ...unknown, fuel: 'electric', specs: {} })).toBe(
      'Moto eléctrica.',
    );
  });

  it('no hace pasar por fecha de salida el comienzo de un registro', () => {
    expect(explainYears(bike)).not.toContain('Los datos empiezan');
    expect(explainYears({ ...bike, yearFrom: 1990 })).toContain('en 1990');
    expect(
      explainYears({ ...bike, sources: [source('DGT, microdatos')] }),
    ).toContain('en diciembre de 2014');
    // La moto de 2015 pudo matricularse antes de que empezaran los datos.
    expect(
      explainYears({
        ...bike,
        yearFrom: 2015,
        sources: [source('DGT, microdatos')],
      }),
    ).toContain('en diciembre de 2014');
    expect(
      explainYears({
        ...bike,
        yearFrom: 2020,
        sources: [source('DGT, microdatos')],
      }),
    ).not.toContain('Los datos empiezan');
    expect(explainYears({ ...bike, sources: [source('Wikipedia (en)')] })).toBe(
      'Los años proceden de Wikipedia y no de los registros de matriculación.',
    );
  });
});
