import { expect, it } from 'vitest';
import type { Bike } from '~/catalog/schema';
import { iconOf } from './icon';

const bike = (id: string, registrations?: number, file?: string) =>
  ({ id, registrations, photo: file && { file } }) as Bike;

it('da la cara por la marca la más matriculada que se puede enseñar', () => {
  const bikes = [
    bike('sin-datos', undefined, 'a.webp'),
    bike('la-mas-vendida', 900),
    bike('con-foto', 500, 'b.webp'),
  ];
  expect(iconOf(bikes)?.id).toBe('con-foto');
  expect(iconOf([bike('sin-foto', 10)])).toBeUndefined();
});
