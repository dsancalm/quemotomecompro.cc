import type { Category, IndexedBike } from '~/catalog/schema';
import type { NumericSpec } from '~/catalog/specs';

/** Asiento medio de cada tipo en las fichas del catálogo que lo traen. */
const TYPICAL_SEAT_MM: Record<Category, number> = {
  custom: 710,
  scooter: 770,
  touring: 790,
  naked: 795,
  classic: 795,
  sport: 800,
  'sport-touring': 805,
  adventure: 840,
  supermoto: 875,
  enduro: 925,
  trial: 925,
  cross: 965,
};

interface Estimate {
  /** En qué se basa, para contárselo al usuario. */
  basis: string;
  value: (bike: IndexedBike) => number | undefined;
}

/**
 * Valores aproximados para ordenar las motos cuya ficha no trae el dato. Nunca
 * se muestran ni cuentan como dato. El consumo sale de un ajuste lineal sobre
 * las fichas que sí lo traen (error medio de 0,9 l/100 km).
 */
function guessConsumption({ specs }: IndexedBike): number | undefined {
  const { consumptionL100Km, powerKw, displacementCc } = specs;
  if (consumptionL100Km) return consumptionL100Km;
  if (powerKw) return 2.9 + 0.04 * powerKw;
  return displacementCc && 2.6 + 0.0033 * displacementCc;
}

export const ESTIMATES: Partial<Record<NumericSpec, Estimate>> = {
  consumptionL100Km: {
    basis: 'la potencia o la cilindrada',
    value: guessConsumption,
  },
  rangeKm: {
    basis: 'el depósito y la potencia',
    value: (bike) => {
      const consumption = guessConsumption(bike);
      return (
        bike.specs.tankL &&
        consumption &&
        (bike.specs.tankL / consumption) * 100
      );
    },
  },
  seatHeightMm: {
    basis: 'el tipo de moto',
    value: ({ category }) => category && TYPICAL_SEAT_MM[category],
  },
};
