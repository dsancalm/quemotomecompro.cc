import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { BRAND_FACES, COVER, DUELS, TYPE_FACES, WALK } from './picks';

const bikes = new Map(indexed.map((bike) => [bike.id, bike]));

// El catálogo se actualiza solo cada mes: sin esto, la web fallaría al compilar.
it('las motos escogidas siguen en el catálogo y tienen foto sin fondo', () => {
  const missing = [
    COVER,
    ...WALK,
    ...BRAND_FACES,
    ...TYPE_FACES,
    ...DUELS.flat(),
  ].filter((id) => !bikes.get(id)?.photo?.cutout);
  expect(missing).toEqual([]);
});

it('cada duelo es entre motos del mismo tipo', () => {
  const uneven = DUELS.filter(
    ([a, b]) => bikes.get(a)?.category !== bikes.get(b)?.category,
  );
  expect(uneven).toEqual([]);
});
