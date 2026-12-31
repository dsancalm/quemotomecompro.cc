import { expect, it } from 'vitest';
import { briefOf } from '~/bike/brief';
import { mmPerPixel } from '~/bike/scale';
import { indexed } from '~/catalog';
import { toneOf } from '~/catalog/drawings';
import { FACES, types } from '~/layouts/menu';
import { DUELS, FEATURED_DUEL, PINNED, TYPE_FACES } from './picks';

const bikes = new Map(indexed.map((bike) => [bike.id, bike]));

// El catálogo se actualiza de forma automática cada mes. Sin esta comprobación, la compilación de
// la web podría fallar.
it('las motos escogidas siguen en el catálogo y tienen foto sin fondo', () => {
  const missing = PINNED.filter((id) => !bikes.get(id)?.photo?.cutout);
  expect(missing).toEqual([]);
});

it('cada tipo de moto tiene la suya en la portada', () => {
  const pictured = FACES.map((id) => bikes.get(id)?.category);
  expect(pictured.toSorted()).toEqual(types.map(({ type }) => type).toSorted());
});

// Si la foto deja de servir, la moto saldría con un tamaño inventado o sin su línea.
it('las motos de los tipos y de los duelos se pueden poner a escala, y las de los tipos tienen asiento', () => {
  const chosen = [...TYPE_FACES, ...DUELS.flat(), ...FEATURED_DUEL].flatMap(
    (id) => bikes.get(id) ?? [],
  );
  expect(
    chosen.filter((bike) => !mmPerPixel(bike)).map(({ id }) => id),
  ).toEqual([]);
  expect(TYPE_FACES.filter((id) => !bikes.get(id)?.specs.seatHeightMm)).toEqual(
    [],
  );
});

it('cada duelo es entre motos del mismo tipo', () => {
  const uneven = DUELS.filter(
    ([a, b]) => bikes.get(a)?.category !== bikes.get(b)?.category,
  );
  expect(uneven).toEqual([]);
});

// La portada pone debajo de cada una lo que gana. Sin nada que decir de una, no habría duda.
it('en el duelo de la portada, cada moto gana en algo y tiene un color distinto', () => {
  const pair = FEATURED_DUEL.flatMap((id) => bikes.get(id) ?? []);
  const brief = briefOf(pair);
  for (const { model } of pair)
    expect(brief.some((text) => text.startsWith(`La ${model} `))).toBe(true);
  expect(new Set(pair.map(toneOf)).size).toBe(2);
});
