import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { named } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { answer } from '~/search/answer';
import { versusUrl } from './versus';

const bikeOf = (id: string) =>
  indexed.find((bike) => bike.id === id) as IndexedBike;
const paramsOf = (bikes: IndexedBike[]) =>
  new URL(versusUrl('/', bikes.map(named)), 'https://x.es').searchParams;

// Al regenerar el catálogo, una moto puede cambiar de identificador. Un enlace guardado se abre entonces
// por los nombres, y debe llegar a las mismas generaciones.
it.each([
  ['kawasaki-z900-2017', 'honda-cb650r-2019'],
  ['kawasaki-z900-2025', 'yamaha-mt-07-2014'],
])('con los nombres del enlace se encuentran %s y %s', (...ids) => {
  const found = answer(paramsOf(ids.map(bikeOf)).get('q') ?? '', indexed);
  expect(found).toMatchObject({
    kind: 'comparison',
    bikes: ids.map((id) => ({ id })),
  });
});

// Con el texto de una sola moto, el buscador llevaría al catálogo en lugar de al comparador.
it('con una sola moto no escribe el nombre', () => {
  expect(paramsOf([bikeOf('kawasaki-z900-2017')]).has('q')).toBe(false);
});
