import type { IndexedBike } from '~/catalog/schema';
import { withRange } from '~/catalog/specs';

export const fullName = ({
  brand,
  model,
}: Pick<IndexedBike, 'brand' | 'model'>) => `${brand} ${model}`;

export const yearRange = ({
  yearFrom,
  yearTo,
}: Pick<IndexedBike, 'yearFrom' | 'yearTo'>) =>
  yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}-${yearTo}`;

/** Con la autonomía que sale del depósito y el consumo, para comparar cifras. */
export const withEstimates = (bike: IndexedBike): IndexedBike => ({
  ...bike,
  specs: withRange(bike.specs),
});

export const THIS_YEAR = new Date().getFullYear();

/** Matriculaciones, que cuentan la mitad a los 7 años de dejar de venderse: una de 1995 ya casi no se encuentra. */
export const demandFor = ({ registrations = 0, yearTo }: IndexedBike) =>
  registrations / (1 + ((THIS_YEAR - yearTo) / 7) ** 2);
