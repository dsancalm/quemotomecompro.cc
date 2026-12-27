import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { DUELS, PINNED } from './picks';

const bikes = new Map(indexed.map((bike) => [bike.id, bike]));

// El catálogo se actualiza de forma automática cada mes. Sin esta comprobación, la compilación de
// la web podría fallar.
it('las motos escogidas siguen en el catálogo y tienen foto sin fondo', () => {
  const missing = PINNED.filter((id) => !bikes.get(id)?.photo?.cutout);
  expect(missing).toEqual([]);
});

it('cada duelo es entre motos del mismo tipo', () => {
  const uneven = DUELS.filter(
    ([a, b]) => bikes.get(a)?.category !== bikes.get(b)?.category,
  );
  expect(uneven).toEqual([]);
});
