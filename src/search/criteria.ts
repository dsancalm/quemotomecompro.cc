import type { Category, IndexedBike, Specs } from '~/catalog/schema';
import {
  CATEGORY_NAMES,
  formatNumber,
  formatSpec,
  isInapplicable,
  type NumericSpec,
  withRange,
} from '~/catalog/specs';
import { isOnSale } from './bikes';
import { ESTIMATES } from './estimates';
import {
  canBeRestricted,
  describeLicence,
  isTrike,
  LICENCES,
  type Licence,
  licenceFor,
} from './licence';
import { isOfBrands } from './names';
import type { Range } from './reader';

/** Un criterio de la búsqueda, preparado para puntuar una moto. */
export interface Criterion {
  label: string;
  spec?: NumericSpec;
  /** Si el criterio es obligatorio, una puntuación menor que 1 indica que no se cumple. */
  required: boolean;
  /** Las motos que no lo cumplen no se ofrecen ni como alternativa. No influye en la puntuación. */
  isFilter?: true;
  /** Indica una característica que se rechaza y no una que se busca. */
  isRejection?: true;
  /** Si se piden varios valores del mismo dato, se acepta cualquiera: "cardán o correa". */
  choiceOf?: keyof Specs;
  /** Indica un uso por campo, por lo que se admiten las motos de monte. */
  isOffRoad?: true;
  /** Limita los años de la moto. */
  isPeriod?: true;
  /** Se expresa sin cifras ("moderna", "grande"). Si además se indica la cifra, esta prevalece. */
  isVague?: true;
  weight: number;
  /** Puntuación de 0 a 1. Es `undefined` si la ficha no incluye el dato. */
  score: (bike: IndexedBike) => number | undefined;
  /** Cifra que determina el resultado e indicación de si es mejor cuanto más alta. */
  metric?: { spec: NumericSpec; higherIsBetter: boolean };
  /** En peticiones como "la más potente", ordena por la cifra antes que por la puntuación. */
  isExtreme?: true;
  /** Puntuación aproximada para ordenar cuando falta el dato, y en qué se basa. */
  guess?: { basis: string; score: Criterion['score'] };
  /** Dato de la moto que responde al criterio. */
  fact?: (bike: IndexedBike) => string | undefined;
  /** Qué hace falta para llevar una moto que no cumple el criterio. Sustituye al motivo general. */
  need?: ((bike: IndexedBike) => string | undefined) | undefined;
  /** Condición que no depende de la moto y que se indica en la respuesta. */
  note?: string;
}

const FACTS: Partial<Record<NumericSpec, string>> = {
  seatHeightMm: 'asiento a ',
  tankL: 'depósito de ',
  rangeKm: 'autonomía estimada de ',
};

export const factOf =
  (spec: NumericSpec) =>
  ({ specs }: IndexedBike) => {
    const value = formatSpec(spec, withRange(specs));
    return value && `${FACTS[spec] ?? ''}${value}`;
  };

function scoreWith(
  spec: NumericSpec,
  score: (value: number) => number,
): Pick<Criterion, 'score' | 'guess' | 'fact'> {
  const estimate = ESTIMATES[spec];
  return {
    score: ({ specs, fuel }) => {
      const value = withRange(specs)[spec];
      if (value !== undefined) return score(value);
      return isInapplicable(spec, fuel) ? 0 : undefined;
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

/**
 * Fuera del rango, la puntuación disminuye con la distancia, para ordenar las motos que se acercan.
 */
const closeness = (value: number, min: number, max: number) => {
  if (value >= min && value <= max) return 1;
  const limit = value < min ? min : max;
  return 0.5 * clamp(1 - (2 * Math.abs(value - limit)) / limit);
};

export const within = (
  spec: NumericSpec,
  { min = 0, max = Number.POSITIVE_INFINITY, isRough, isAbove }: Range,
  label: string,
): Criterion => {
  // Una moto de 600 suele tener 599 cc y una de 125, 124.
  const isNominal =
    spec === 'displacementCc' &&
    !isRough &&
    !isAbove &&
    (min >= 250 || min === 125);
  const lowest = isNominal ? min * 0.99 : min;
  return {
    label,
    spec,
    required: true,
    weight: 2,
    ...scoreWith(spec, (value) => closeness(value, lowest, max)),
  };
};

/** Preferencia gradual en la que `best` puntúa 1 y `worst`, 0. */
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
  metric: { spec, higherIsBetter: best > worst },
  ...scoreWith(spec, (value) => clamp((value - worst) / (best - worst))),
});

/** Pide la moto con el valor más alto o más bajo de un dato. */
export const most = (
  spec: NumericSpec,
  direction: 'max' | 'min',
  label: string,
): Criterion => ({
  label,
  required: false,
  weight: 0,
  metric: { spec, higherIsBetter: direction === 'max' },
  isExtreme: true,
  score: (bike) =>
    withRange(bike.specs)[spec] === undefined ||
    (spec === 'priceEur' && !isOnSale(bike))
      ? undefined
      : 1,
  fact: factOf(spec),
});

export const equals = <K extends keyof Specs>(
  spec: K,
  value: Specs[K],
  label: string,
): Criterion => ({
  label,
  choiceOf: spec,
  required: true,
  weight: 2,
  score: ({ specs }) =>
    specs[spec] === undefined ? undefined : Number(specs[spec] === value),
  fact: ({ specs }) =>
    specs[spec] === value ? label.toLowerCase() : undefined,
});

/**
 * Agrupa los criterios que piden valores distintos del mismo dato, porque una moto no puede tener
 * los dos.
 */
export const joinChoices = (criteria: Criterion[]): Criterion[] =>
  criteria.flatMap((criterion, index) => {
    const { choiceOf } = criterion;
    if (!choiceOf) return [criterion];
    const choices = criteria.filter((it) => it.choiceOf === choiceOf);
    if (criteria.indexOf(choices[0] as Criterion) !== index) return [];
    return {
      ...criterion,
      label: choices.map(({ label }) => label).join(' o '),
      score: (bike) => {
        const scores = choices.flatMap(({ score }) => score(bike) ?? []);
        return scores.length ? Math.max(...scores) : undefined;
      },
      fact: (bike) =>
        choices.map(({ fact }) => fact?.(bike)).find((text) => text),
    };
  });

export const madeBetween = (
  { min = 0, max = Number.POSITIVE_INFINITY }: Range,
  label: string,
): Criterion => ({
  label,
  required: true,
  isPeriod: true,
  weight: 1,
  score: ({ yearFrom, yearTo }) => Number(yearFrom <= max && yearTo >= min),
});

const describeCategory = ({ category }: IndexedBike) =>
  category && `tipo ${CATEGORY_NAMES[category]}`;

export const isOneOf = (categories: Category[]): Criterion => ({
  label: `Tipo: ${categories.map((item) => CATEGORY_NAMES[item]).join(' o ')}`,
  required: true,
  isFilter: true,
  weight: 0,
  score: ({ category }) => category && Number(categories.includes(category)),
  fact: describeCategory,
});

/** Descarta motos sin puntuar las restantes. */
const reject = (label: string, score: Criterion['score']): Criterion => ({
  label,
  required: true,
  isFilter: true,
  isRejection: true,
  weight: 0,
  score,
});

export const isNoneOf = (categories: Category[]) =>
  reject(
    `Que no sea ${categories.map((item) => CATEGORY_NAMES[item]).join(' ni ')}`,
    ({ category }) => category && Number(!categories.includes(category)),
  );

/** Grado de adecuación de cada tipo de moto a un uso. Los tipos que no aparecen puntúan 0. */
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

/** Aunque falte algún dato, basta con que otro supere el límite del carnet. */
const exceeds = (
  { displacementCc = 0, powerKw = 0, topSpeedKmh = 0 }: Specs,
  licence: Exclude<Licence, 'A'>,
) =>
  ({
    AM: displacementCc > 50 || powerKw > 4 || topSpeedKmh > 45,
    A1: displacementCc > 125 || powerKw > 11,
    A2: powerKw > 35,
  })[licence];

export const ridableWith = (
  licence: Exclude<Licence, 'A'>,
  label: string,
  note?: string,
): Criterion => ({
  label,
  ...(note && { note }),
  required: true,
  weight: 2,
  score: (bike) => {
    const needed = licenceFor(bike);
    if (!needed) {
      // Los triciclos no se rigen por esos límites. Con el B se pueden llevar desde el primer día.
      if (isTrike(bike)) return undefined;
      if (exceeds(bike.specs, licence)) return 0;
      // Aunque falte la potencia, ninguna scooter de 50 supera los 11 kW del A1.
      const isSmall =
        bike.category === 'scooter' && (bike.specs.displacementCc ?? 125) <= 50;
      return licence === 'A1' && isSmall ? 1 : undefined;
    }
    if (LICENCES.indexOf(needed) <= LICENCES.indexOf(licence)) return 1;
    return licence === 'A2' && canBeRestricted(bike) ? 0.5 : 0;
  },
  fact: (bike) => {
    const needed = licenceFor(bike);
    if (!needed) return undefined;
    return licence === 'A2' && canBeRestricted(bike)
      ? 'carnet A (por potencia se podría limitar a A2)'
      : // Quien solo puede llevar ciclomotores puede tener el B, pero todavía no le permite más.
        `carnet ${licence === 'AM' ? needed : describeLicence(bike)}`;
  },
  need: (bike) => {
    const needed = licenceFor(bike);
    return (
      needed &&
      `necesita el carnet ${needed}${licence === 'A2' && canBeRestricted(bike) ? ', aunque por potencia se podría limitar para el A2' : ''}`
    );
  },
});

/** Matriculaciones a partir de las cuales una moto se considera habitual. */
const VERY_POPULAR = 50_000;

export const popular: Criterion = {
  label: 'De las más vendidas',
  required: false,
  weight: 10,
  score: ({ registrations = 0 }) => clamp(registrations / VERY_POPULAR) ** 0.5,
  fact: ({ registrations = 0 }) =>
    `${formatNumber(registrations)} matriculadas`,
};

/**
 * Con el carnet A se puede llevar cualquier moto. El criterio solo confirma que se ha entendido.
 */
export const anyLicence: Criterion = {
  label: 'Carnet A: puedes llevar cualquiera',
  required: false,
  weight: 2,
  // Quien tiene el A no suele buscar una moto de las que se llevan con el carnet de coche.
  score: ({ specs }) => ((specs.displacementCc ?? 126) > 125 ? 1 : 0.3),
};

/**
 * Casi nunca se conoce la velocidad que determina si es un ciclomotor. Sin ese dato, solo se
 * ofrecen las motos de 50.
 */
export const isMoped: Criterion = {
  label: 'Ciclomotor: hasta 50 cc',
  required: true,
  isFilter: true,
  weight: 0,
  score: (bike) =>
    Number(
      licenceFor(bike) === 'AM' || (bike.specs.displacementCc ?? 125) <= 50,
    ),
};

/** Quien tiene el A2 no suele buscar una 125, aunque pueda llevarla. */
export const usesA2: Criterion = {
  label: 'Potencia propia del A2',
  required: false,
  weight: 3,
  ...scoreWith('powerKw', (kw) => (kw > 35 ? 0 : clamp((kw - 12) / 23))),
};

export const limitable: Criterion = {
  ...ridableWith('A2', 'Limitable a A2'),
  need: undefined,
  score: (bike) =>
    licenceFor(bike) === undefined ? undefined : Number(canBeRestricted(bike)),
};

/** Modelo que se cita sin exigirlo: "tipo MT-07", "si puede ser, la MT-07". */
export const preferModel = (
  names: string[],
  bikes: IndexedBike[],
): Criterion => ({
  label: `Modelo: ${names.map((name) => `«${name}»`).join(' o ')}, si puede ser`,
  required: false,
  weight: 1,
  score: (bike) => Number(bikes.includes(bike)),
});

export const not = (criterion: Criterion): Criterion => ({
  label: `No: ${criterion.label}`,
  required: true,
  isRejection: true,
  ...(criterion.isFilter && { isFilter: true }),
  weight: criterion.weight,
  score: (bike) => {
    const score = criterion.score(bike);
    return score === undefined ? undefined : Number(score < 1);
  },
});

export const isOfBrand = (brand: string): Criterion => {
  const isOfThis = isOfBrands([brand]);
  return {
    label: brand,
    required: true,
    isFilter: true,
    weight: 0,
    score: (bike) => Number(isOfThis(bike)),
  };
};

/** Reconoce "De otra marca". */
export const isNotOfBrand = (brand: string) => {
  const isOfThis = isOfBrands([brand]);
  return reject(`Que no sea ${brand}`, (bike) => Number(!isOfThis(bike)));
};

export const isNotNamed = (name: string, bikes: IndexedBike[]) =>
  reject(`Que no sea «${name}»`, (bike) => Number(!bikes.includes(bike)));

export const isElectric: Criterion = {
  label: 'Eléctrica',
  required: true,
  isFilter: true,
  weight: 0,
  score: ({ fuel }) => Number(fuel === 'electric'),
};

/**
 * Rechaza la combinación de las dos características: "scooters eléctricos" no abarca todos los
 * scooters ni todas las eléctricas.
 */
export const isNotBoth = (
  name: string,
  { score: first }: Criterion,
  { score: second }: Criterion,
) =>
  reject(`Que no sea «${name}»`, (bike) => {
    const scores = [first(bike), second(bike)];
    if (scores.some((score) => score !== undefined && score < 1)) return 1;
    return scores.includes(undefined) ? undefined : 0;
  });
