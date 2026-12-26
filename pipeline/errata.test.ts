import { expect, it } from 'vitest';
import type { Bike } from '../src/catalog/schema.ts';
import { withoutErrata } from './errata.ts';

it('deja vacío solo el dato que se ha comprobado erróneo', () => {
  const bike: Bike = {
    id: 'yamaha-mt-09-2015',
    brand: 'Yamaha',
    model: 'MT-09',
    yearFrom: 2014,
    yearTo: 2016,
    fuel: 'gasoline',
    specs: { displacementCc: 847, weightKg: 210 },
    sources: [],
  };
  expect(withoutErrata(bike).specs).toEqual({ displacementCc: 847 });
  expect(withoutErrata({ ...bike, id: 'otra' }).specs).toEqual(bike.specs);
});
