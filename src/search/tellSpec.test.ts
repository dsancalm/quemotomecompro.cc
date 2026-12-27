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

  it('un requisito con el nombre del dato sigue siendo un requisito', () => {
    expect(ask('naked de bajo consumo')).toMatchObject({
      criteria: ['Tipo: naked', 'Consumo bajo'],
    });
  });
});
