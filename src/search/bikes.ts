import type { IndexedBike } from '~/catalog/schema';
import { withRange } from '~/catalog/specs';

/** Añade la autonomía calculada a partir del depósito y el consumo, para poder comparar cifras. */
export const withEstimates = (bike: IndexedBike): IndexedBike => ({
  ...bike,
  specs: withRange(bike.specs),
});

export const THIS_YEAR = new Date().getFullYear();

/**
 * Año en el que se ha compilado la web, que es el de los datos. El orden depende de él: con el año
 * del visitante, desde el 1 de enero las listas cambiarían de orden al terminar de cargar.
 */
export const DATA_YEAR = import.meta.env.BUILD_YEAR ?? THIS_YEAR;

/**
 * Indica si la moto se ha matriculado nueva en el último año de los datos o en el anterior. El precio de tarifa de las demás
 * es de hace años, por lo que no permite saber cuál es más barata.
 */
export const isOnSale = ({ yearTo }: IndexedBike) => yearTo >= DATA_YEAR - 1;

/**
 * Matriculaciones ponderadas por antigüedad. Cuentan la mitad a los 7 años de terminar la venta,
 * porque una moto de 1995 ya casi no se encuentra.
 */
export const demandFor = ({ registrations = 0, yearTo }: IndexedBike) =>
  registrations / (1 + ((DATA_YEAR - yearTo) / 7) ** 2);
