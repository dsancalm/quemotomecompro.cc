import type { Category, IndexedBike, Specs } from '~/catalog/schema';
import { formatSpec } from '~/catalog/specs';
import { ESTIMATES } from './estimates';
import { LICENCES, licenceFor } from './licence';

/** Algo que pide el usuario, listo para puntuar una moto. */
export interface Criterion {
  label: string;
  spec?: NumericSpec;
  /** Si es obligatorio, una puntuación menor que 1 es un incumplimiento. */
  required: boolean;
  /** Las motos que no lo cumplen no se ofrecen ni como alternativa. */
  isFilter?: true;
  weight: number;
  /** De 0 a 1; `undefined` si la ficha no trae el dato. */
  score: (bike: IndexedBike) => number | undefined;
  /** Puntuación aproximada para ordenar cuando falta el dato, y en qué se basa. */
  guess?: { basis: string; score: Criterion['score'] };
  /** El dato de la moto que responde al criterio. */
  fact?: (bike: IndexedBike) => string | undefined;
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

/** Lo que una eléctrica no tiene no es un dato que falte: no cumple el requisito. */
const NOT_ELECTRIC: NumericSpec[] = [
  'displacementCc',
  'tankL',
  'consumptionL100Km',
];

function scoreWith(
  spec: NumericSpec,
  score: (value: number) => number,
): Pick<Criterion, 'score' | 'guess' | 'fact'> {
  const estimate = ESTIMATES[spec];
  return {
    score: ({ specs, fuel }) => {
      const value = specs[spec];
      if (value !== undefined) return score(value);
      return fuel === 'electric' && NOT_ELECTRIC.includes(spec) ? 0 : undefined;
    },
    ...(estimate && {
      guess: {
        basis: estimate.basis,
        score: (bike: IndexedBike) => {
          const value = estimate.value(bike);
          return value === undefined ? undefined : score(value);
        },
      },
    }),
    fact: factOf(spec),
  };
}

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
  spec,
  required: true,
  weight: 2,
  ...scoreWith(spec, (value) => closeness(value, min, max)),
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
  ...scoreWith(spec, (value) => clamp((value - worst) / (best - worst))),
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
  isFilter: true,
  weight: 3,
  score: ({ category }) => category && Number(categories.includes(category)),
  fact: describeCategory,
});

export const isNoneOf = (categories: Category[]): Criterion => ({
  label: `Que no sea ${categories.map((item) => CATEGORY_NAMES[item]).join(' ni ')}`,
  required: true,
  isFilter: true,
  weight: 0,
  score: ({ category }) => category && Number(!categories.includes(category)),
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
    return licence === 'A2' && canBeRestricted(bike)
      ? 'carnet A (por potencia se podría limitar a A2)'
      : `carnet ${needed}`;
  },
});

const canBeRestricted = ({ specs }: IndexedBike) =>
  specs.powerKw !== undefined && specs.powerKw > 35 && specs.powerKw <= 70;

export const not = (criterion: Criterion): Criterion => ({
  label: `No: ${criterion.label}`,
  required: true,
  weight: criterion.weight,
  score: (bike) => {
    const score = criterion.score(bike);
    return score === undefined ? undefined : Number(score < 1);
  },
});

export const isElectric: Criterion = {
  label: 'Eléctrica',
  required: true,
  isFilter: true,
  weight: 2,
  score: ({ fuel }) => Number(fuel === 'electric'),
};
