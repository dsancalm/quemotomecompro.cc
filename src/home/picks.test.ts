import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { types } from '~/layouts/menu';
import { DUELS, PINNED, TYPE_FACES } from './picks';

const bikes = new Map(indexed.map((bike) => [bike.id, bike]));

// El catálogo se actualiza de forma automática cada mes. Sin esta comprobación, la compilación de
// la web podría fallar.
it('las motos escogidas siguen en el catálogo y tienen foto sin fondo', () => {
  const missing = PINNED.filter((id) => !bikes.get(id)?.photo?.cutout);
  expect(missing).toEqual([]);
});

// La portada solo enseña los tipos que tienen moto, y con uno menos la última fila quedaría a medias.
it('cada tipo de moto tiene la suya en la portada', () => {
  const pictured = TYPE_FACES.map((id) => bikes.get(id)?.category);
  expect(pictured.toSorted()).toEqual(types.map(({ type }) => type).toSorted());
});

it('cada duelo es entre motos del mismo tipo', () => {
  const uneven = DUELS.filter(
    ([a, b]) => bikes.get(a)?.category !== bikes.get(b)?.category,
  );
  expect(uneven).toEqual([]);
});
