import type { IndexedBike } from '~/catalog/schema';
import { withRange } from '~/catalog/specs';

/** Añade la autonomía calculada a partir del depósito y el consumo, para poder comparar cifras. */
export const withEstimates = (bike: IndexedBike): IndexedBike => ({
  ...bike,
  specs: withRange(bike.specs),
});

export const THIS_YEAR = new Date().getFullYear();

/**
 * Indica si la moto se ha matriculado nueva este año o el anterior. El precio de tarifa de las demás
 * es de hace años, por lo que no permite saber cuál es más barata.
 */
export const isOnSale = ({ yearTo }: IndexedBike) => yearTo >= THIS_YEAR - 1;

/**
 * Matriculaciones ponderadas por antigüedad. Cuentan la mitad a los 7 años de terminar la venta,
 * porque una moto de 1995 ya casi no se encuentra.
 */
export const demandFor = ({ registrations = 0, yearTo }: IndexedBike) =>
  registrations / (1 + ((THIS_YEAR - yearTo) / 7) ** 2);
