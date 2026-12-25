import type { Category, IndexedBike, Specs } from '~/catalog/schema';
import { formatSpec } from '~/catalog/specs';
import { licenceFor } from './licence';

/** Algo que pide el usuario, listo para puntuar una moto. */
export interface Criterion {
  label: string;
  /** Si es obligatorio, una puntuación menor que 1 es un incumplimiento. */
  required: boolean;
  weight: number;
  /** De 0 a 1; `undefined` si la ficha no trae el dato. */
  score: (bike: IndexedBike) => number | undefined;
  /** El dato de la moto que responde al criterio. */
  fact: (bike: IndexedBike) => string | undefined;
}

export type NumericSpec = {
  [K in keyof Specs]-?: NonNullable<Specs[K]> extends number ? K : never;
}[keyof Specs];

const FACTS: Partial<Record<NumericSpec, string>> = {
  seatHeightMm: 'asiento a ',
  tankL: 'depósito de ',
};

const factOf =
  (spec: NumericSpec) =>
  ({ specs }: IndexedBike) => {
    const value = formatSpec(spec, specs);
    return value && `${FACTS[spec] ?? ''}${value}`;
  };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Fuera del rango puntúa menos cuanto más lejos, para ordenar las que se acercan. */
const closeness = (value: number, min: number, max: number) => {
  if (value >= min && value <= max) return 1;
  const limit = value < min ? min : max;
  return 0.5 * clamp(1 - (2 * Math.abs(value - limit)) / limit);
};

export const within = (
  spec: NumericSpec,
  { min = 0, max = Number.POSITIVE_INFINITY }: { min?: number; max?: number },
  label: string,
): Criterion => ({
  label,
  required: true,
  weight: 2,
  score: ({ specs }) => {
    const value = specs[spec];
    return value === undefined ? undefined : closeness(value, min, max);
  },
  fact: factOf(spec),
});

/** Preferencia gradual: `best` puntúa 1 y `worst`, 0. */
export const prefer = (
  spec: NumericSpec,
  best: number,
  worst: number,
  label: string,
  weight = 2,
): Criterion => ({
  label,
  required: false,
  weight,
  score: ({ specs }) => {
    const value = specs[spec];
    return value === undefined
      ? undefined
      : clamp((value - worst) / (best - worst));
  },
  fact: factOf(spec),
});

export const equals = <K extends keyof Specs>(
  spec: K,
  value: Specs[K],
  label: string,
): Criterion => ({
  label,
  required: true,
  weight: 2,
  score: ({ specs }) =>
    specs[spec] === undefined ? undefined : Number(specs[spec] === value),
  fact: () => undefined,
});

export const madeBetween = (
  min: number,
  max: number,
  label: string,
): Criterion => ({
  label,
  required: true,
  weight: 1,
  score: ({ yearFrom, yearTo }) => Number(yearFrom <= max && yearTo >= min),
  fact: () => undefined,
});

export const CATEGORY_NAMES: Record<Category, string> = {
  naked: 'naked',
  sport: 'deportiva',
  'sport-touring': 'sport-turismo',
  touring: 'touring',
  adventure: 'trail',
  custom: 'custom',
  classic: 'clásica',
  scooter: 'scooter',
  enduro: 'enduro',
  cross: 'cross',
  trial: 'trial',
  supermoto: 'supermoto',
};

const describeCategory = ({ category }: IndexedBike) =>
  category && `tipo ${CATEGORY_NAMES[category]}`;

export const isOneOf = (categories: Category[]): Criterion => ({
  label: `Tipo: ${categories.map((item) => CATEGORY_NAMES[item]).join(' o ')}`,
  required: true,
  weight: 3,
  score: ({ category }) => category && Number(categories.includes(category)),
  fact: describeCategory,
});

export const isNoneOf = (categories: Category[]): Criterion => ({
  label: `Que no sea ${categories.map((item) => CATEGORY_NAMES[item]).join(' ni ')}`,
  required: true,
  weight: 0,
  score: ({ category }) => category && Number(!categories.includes(category)),
  fact: () => undefined,
});

/** Lo adecuado que es cada tipo de moto para un uso; los que no aparecen puntúan 0. */
export const suits = (
  label: string,
  fitness: Partial<Record<Category, number>>,
): Criterion => ({
  label,
  required: false,
  weight: 3,
  score: ({ category }) => category && (fitness[category] ?? 0),
  fact: describeCategory,
});

const LICENCES = ['AM', 'A1', 'A2', 'A'] as const;

export const ridableWith = (
  licence: 'AM' | 'A1' | 'A2',
  label: string,
): Criterion => ({
  label,
  required: true,
  weight: 2,
  score: (bike) => {
    const needed = licenceFor(bike);
    if (!needed) return undefined;
    if (LICENCES.indexOf(needed) <= LICENCES.indexOf(licence)) return 1;
    return licence === 'A2' && canBeRestricted(bike) ? 0.5 : 0;
  },
  fact: (bike) => {
    const needed = licenceFor(bike);
    if (!needed) return undefined;
    return licence === 'A2' && needed === 'A' && canBeRestricted(bike)
      ? 'carnet A (por potencia se podría limitar a A2)'
      : `carnet ${needed}`;
  },
});

const canBeRestricted = ({ specs }: IndexedBike) =>
  specs.powerKw !== undefined && specs.powerKw > 35 && specs.powerKw <= 70;
