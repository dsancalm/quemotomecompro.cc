import { describe, expect, it } from 'vitest';
import { answer } from './answer';
import { like } from './testSearch';

const catalog = [
  like('Kawasaki', 'Z900', {
    yearFrom: 2017,
    yearTo: 2026,
    specs: { weightKg: 212, consumptionL100Km: 6, seatHeightMm: 795 },
  }),
  like('Yamaha', 'Ténéré 700', {
    yearFrom: 2019,
    yearTo: 2026,
    specs: { seatHeightMm: 875 },
  }),
];
const ask = (query: string) => answer(query, catalog);

describe('cuando se pregunta un dato de una moto', () => {
  it.each([
    ['altura asiento tenere 700', 'Altura del asiento de la Yamaha Ténéré 700'],
    ['¿Cuánto pesa la Z900?', 'Peso en orden de marcha de la Kawasaki Z900'],
    ['z900 consumo', 'Consumo de la Kawasaki Z900 (2017-2026): 6 l/100 km.'],
  ])('«%s» lo contesta y no lo toma por un requisito', (query, told) => {
    const { summary } = ask(query);
    expect(summary[0]).toContain(told);
    expect(ask(query)).toMatchObject({
      criteria: [expect.stringMatching(/^Modelo: /)],
    });
  });

  it('si no está en el catálogo, lo dice', () => {
    expect(ask('consumo tenere 700').summary[0]).toBe(
      'La ficha de la Yamaha Ténéré 700 (2019-2026) no incluye el dato «Consumo».',
    );
  });

  it.each([
    [
      'qué carnet necesito para la mt07',
      54,
      'A. Por potencia se podría limitar para llevarla con el A2.',
    ],
    [
      '¿Con qué permiso se lleva la MT-07?',
      54,
      'A. Por potencia se podría limitar para llevarla con el A2.',
    ],
    // El A2 no admite una moto limitada que tenga más de 70 kW de origen.
    ['carnet para la mt07', 92, 'A.'],
    ['mt07 carnet', 30, 'A2.'],
  ])('«%s» con %d kW: %s', (query, powerKw, licence) => {
    const { summary } = answer(query, [
      like('Yamaha', 'MT-07', {
        yearFrom: 2014,
        yearTo: 2026,
        specs: { displacementCc: 689, weightKg: 184, powerKw },
      }),
    ]);
    expect(summary[0]).toBe(
      `Carnet mínimo de la Yamaha MT-07 (2014-2026): ${licence}`,
    );
  });

  it('de una 125 dice que también vale el carnet de coche', () => {
    const { summary } = answer('qué carnet necesito para la pcx125', [
      like('Honda', 'PCX125', {
        yearFrom: 2021,
        yearTo: 2026,
        specs: { displacementCc: 125, weightKg: 130, powerKw: 9.2 },
      }),
    ]);
    expect(summary[0]).toBe(
      'Carnet mínimo de la Honda PCX125 (2021-2026): A1. También vale el B con tres años de antigüedad.',
    );
  });

  it('el carnet que se tiene sigue siendo un requisito', () => {
    expect(ask('tengo el carnet a2, z900').summary[0]).not.toContain(
      'Carnet mínimo',
    );
  });

  it('un requisito con el nombre del dato sigue siendo un requisito', () => {
    expect(ask('naked de bajo consumo')).toMatchObject({
      criteria: ['Tipo: naked', 'Consumo bajo'],
    });
  });
});
