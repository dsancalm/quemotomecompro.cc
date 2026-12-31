import { expect, it } from 'vitest';
import type { Bike } from '~/catalog/schema';
import { changesFrom, exitsOf } from './exits';

const bike = (brand: string, specs: Bike['specs'] = {}): Bike => ({
  id: brand.toLowerCase(),
  brand,
  model: 'X',
  yearFrom: 2010,
  yearTo: 2020,
  fuel: 'gasoline',
  specs: {
    displacementCc: 650,
    powerKw: 50,
    weightKg: 200,
    seatHeightMm: 800,
    priceEur: 8000,
    ...specs,
  },
  photo: {
    file: 'x.webp',
    author: 'A',
    license: 'CC0-1.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:X.jpg',
  },
  sources: [
    { name: 'RDW', url: 'https://opendata.rdw.nl/', license: 'CC0-1.0' },
  ],
});
const own = bike('Yamaha');
const read = (peers: Bike[]) =>
  exitsOf(own, peers).map((exit) => `${exit.name}: ${exit.bike.brand}`);

it('da una moto para cada cosa que se echa en falta, y dice cuánto se gana', () => {
  const exits = exitsOf(own, [
    bike('Honda', { seatHeightMm: 775 }),
    bike('KTM', { weightKg: 180 }),
    bike('Suzuki', { priceEur: 6500 }),
    bike('Triumph', { powerKw: 60 }),
  ]);
  expect(exits.map(({ name, gain }) => `${name}, ${gain}`)).toEqual([
    'más baja, 25 mm menos de asiento',
    'más ligera, 20 kg menos',
    'más barata, 1500 € menos de nueva',
    'más potente, 14 CV más',
  ]);
});

it('entre dos más bajas elige la que más se parece, y no la más baja', () => {
  const far = { seatHeightMm: 700, displacementCc: 900, powerKw: 40 };
  expect(
    read([bike('BMW', far), bike('Honda', { seatHeightMm: 780 })]),
  ).toEqual(['más baja: Honda']);
});

it('se salta lo que ninguna mejora de forma que se note', () => {
  expect(read([bike('Honda', { seatHeightMm: 795, weightKg: 197 })])).toEqual(
    [],
  );
});

it('no enseña dos veces la misma moto', () => {
  const best = bike('Honda', { seatHeightMm: 770, weightKg: 180 });
  expect(read([best])).toEqual(['más baja: Honda']);
  expect(read([best, bike('KTM', { weightKg: 175 })])).toEqual([
    'más baja: Honda',
    'más ligera: KTM',
  ]);
});

// A la Road King se le ofrecía «más baja» una con mucha menos potencia y cien kilos menos.
it('no ofrece una que en lo demás es otra moto', () => {
  const weak = { seatHeightMm: 770, powerKw: 40 };
  expect(read([bike('Honda', weak)])).toEqual([]);
});

it('si no consta el dato, no se supone que mejora', () => {
  const unknown = bike('Honda', { priceEur: undefined });
  expect(read([unknown])).toEqual([]);
});

it('cuenta también lo que se pierde, para que nadie se lleve una sorpresa', () => {
  const lower = bike('Honda', {
    seatHeightMm: 775,
    powerKw: 45,
    weightKg: 206,
  });
  expect(exitsOf(own, [lower])[0]?.others.replaceAll('\u00a0', ' ')).toBe(
    '7 CV menos y 6 kg más',
  );
  expect(changesFrom(own, own)).toBe('');
  // Un milímetro de asiento no es un cambio.
  expect(changesFrom(own, bike('KTM', { seatHeightMm: 801 }))).toBe('');
});
