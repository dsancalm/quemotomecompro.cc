import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { answer } from './answer';

const bike = (brand: string, model: string, registrations: number) =>
  ({
    id: model.toLowerCase(),
    brand,
    model,
    yearFrom: 2017,
    yearTo: 2026,
    fuel: 'gasoline',
    specs: {},
    registrations,
  }) satisfies IndexedBike;

const catalog = [
  bike('Kawasaki', 'Z900RS', 50),
  bike('Kawasaki', 'Z900', 100),
  bike('Honda', 'CB650R', 80),
  bike('Yamaha', 'MT-07', 90),
  bike('BMW', 'R 1250 GS', 70),
];
const models = (query: string) =>
  answer(query, catalog).bikes.map((found) => found.model);

describe('answer', () => {
  it('compara la versión más extendida de cada modelo citado', () => {
    expect(answer('z900 vs cb650r', catalog).kind).toBe('comparison');
    expect(models('z900 vs cb650r')).toEqual(['Z900', 'CB650R']);
  });

  it('compara cuatro motos como mucho', () => {
    expect(models('z900 vs cb650r vs mt07 vs r1250gs vs z900rs')).toHaveLength(
      4,
    );
  });

  it('encuentra una moto aunque se escriba sin guiones ni espacios', () => {
    expect(models('yamaha mt07')).toEqual(['MT-07']);
  });

  it.each(['vespa', '¿?'])('no inventa resultados para «%s»', (query) => {
    expect(answer(query, catalog)).toMatchObject({
      bikes: [],
      summary: 'No hay ninguna moto que encaje.',
    });
  });
});
