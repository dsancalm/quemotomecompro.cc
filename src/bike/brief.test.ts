import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import type { IndexedBike } from '~/catalog/schema';
import { briefOf } from './brief';

const bike = (
  model: string,
  specs: IndexedBike['specs'],
  fuel: IndexedBike['fuel'] = 'gasoline',
): IndexedBike => ({
  id: model.toLowerCase(),
  brand: 'Marca',
  model,
  yearFrom: 2020,
  yearTo: 2024,
  fuel,
  specs,
});

// Las cifras ya están en la tabla. El resumen dice cuánto se gana al elegir cada una.
it('cuenta la diferencia a favor de cada moto y en qué están a la par', () => {
  expect(
    briefOf([
      bike('A', {
        powerKw: 64,
        weightKg: 208,
        seatHeightMm: 810,
        consumptionL100Km: 4.7,
      }),
      bike('B', {
        powerKw: 54,
        weightKg: 195,
        seatHeightMm: 805,
        consumptionL100Km: 5.2,
      }),
    ]),
  ).toEqual([
    // 87 − 73, que son los CV que se leen en la tabla.
    'La A da 14 CV más y gasta unos 50 litros menos cada 10.000 km.',
    'La B pesa 13 kg menos.',
    'Están a la par en altura del asiento.',
  ]);
});

// «Más que la segunda» se leería como la segunda columna.
it('con más de dos, nombra a la que va detrás y nombra a las que empatan', () => {
  expect(
    briefOf([
      bike('A', { powerKw: 50, weightKg: 200 }),
      bike('B', { powerKw: 60, weightKg: 230 }),
      bike('C', { powerKw: 40, weightKg: 201 }),
      bike('D', { powerKw: 40, weightKg: 240 }),
    ]),
  ).toEqual([
    'La B da 14 CV más que la A.',
    'En peso las mejores son la A y la C, que empatan.',
    'La D no destaca en nada frente a las demás.',
  ]);
});

it('no concluye nada de un dato que falta en alguna', () => {
  expect(
    briefOf([bike('A', { powerKw: 50 }), bike('B', { weightKg: 150 })]),
  ).toEqual([]);
});

it('avisa de que el consumo de una eléctrica no se compara', () => {
  expect(
    briefOf([
      bike('A', { weightKg: 100 }, 'electric'),
      bike('B', { weightKg: 200, consumptionL100Km: 4 }),
    ]),
  ).toContain(
    'El consumo no se compara, porque hay motos eléctricas y de gasolina.',
  );
});

it('de dos fichas iguales no dice que ninguna pierde', () => {
  const specs = { powerKw: 50, weightKg: 200 };
  expect(
    briefOf([bike('A', specs), { ...bike('A', specs), id: 'otra' }]),
  ).toEqual(['Están a la par en potencia y peso.']);
});

// Una diferencia que se queda en cero al redondear no es una ventaja.
it('con las motos del catálogo no cuenta diferencias de cero', () => {
  const popular = indexed
    .toSorted((a, b) => (b.registrations ?? 0) - (a.registrations ?? 0))
    .slice(0, 150);
  const lines = popular.flatMap((one, index) =>
    popular.slice(index + 1).flatMap((other) => briefOf([one, other])),
  );
  expect(lines.length).toBeGreaterThan(20_000);
  expect(
    lines.filter((line) =>
      /\b(?:da|con|corre|pesa|unos|es|asiento|seco) 0 /.test(line),
    ),
  ).toEqual([]);
});
