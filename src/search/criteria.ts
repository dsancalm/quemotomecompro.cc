import type { Category, IndexedBike, Specs } from '~/catalog/schema';
import {
  CATEGORY_NAMES,
  formatNumber,
  formatSpec,
  isInapplicable,
  type NumericSpec,
  withRange,
} from '~/catalog/specs';
import { ESTIMATES } from './estimates';
import { LICENCES, type Licence, licenceFor } from './licence';
import { isOfBrands } from './names';
import type { Range } from './reader';

/** Algo que pide el usuario, listo para puntuar una moto. */
export interface Criterion {
  label: string;
  spec?: NumericSpec;
  /** Si es obligatorio, una puntuación menor que 1 es un incumplimiento. */
  required: boolean;
  /** Las motos que no lo cumplen no se ofrecen ni como alternativa: no puntúa. */
  isFilter?: true;
  /** Dice lo que no se quiere, no lo que se busca. */
  isRejection?: true;
  /** Si se piden varios valores del mismo dato, vale cualquiera: "cardán o correa". */
  choiceOf?: keyof Specs;
  /** Pide ir por campo: caben las motos de monte. */
  isOffRoad?: true;
  /** Pide motos de unos años concretos. */
  isPeriod?: true;
  /** Se dice sin cifras ("moderna", "grande"): si además se da la cifra, manda ella. */
  isVague?: true;
  weight: number;
  /** De 0 a 1; `undefined` si la ficha no trae el dato. */
  score: (bike: IndexedBike) => number | undefined;
  /** La cifra que decide y si es mejor cuanto más alta. */
  metric?: { spec: NumericSpec; higherIsBetter: boolean };
  /** Para "la más potente": ordena por la cifra, por delante de la puntuación. */
  isExtreme?: true;
  /** Puntuación aproximada para ordenar cuando falta el dato, y en qué se basa. */
  guess?: { basis: string; score: Criterion['score'] };
  /** El dato de la moto que responde al criterio. */
  fact?: (bike: IndexedBike) => string | undefined;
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

/** Fuera del rango puntúa menos cuanto más lejos, para ordenar las que se acercan. */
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
  // Una 600 suele tener 599 cc y una 125, 124.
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
  metric: { spec, higherIsBetter: best > worst },
  ...scoreWith(spec, (value) => clamp((value - worst) / (best - worst))),
});

/** La que más o la que menos tenga de algo. */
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
  score: ({ specs }) => (withRange(specs)[spec] === undefined ? undefined : 1),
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

/** Junta los que piden valores distintos del mismo dato: una moto no puede tener los dos. */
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

/** Descarta motos sin puntuar las que quedan. */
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

/** Aunque falte algún dato, basta con que otro pase del límite del carnet. */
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
): Criterion => ({
  label,
  required: true,
  weight: 2,
  score: (bike) => {
    const needed = licenceFor(bike);
    if (!needed) {
      if (exceeds(bike.specs, licence)) return 0;
      // Aunque falte la potencia, ninguna scooter de 50 pasa de los 11 kW del A1.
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
      : `carnet ${needed}`;
  },
});

/** Matriculaciones a partir de las que una moto es de las que más se ven. */
const VERY_POPULAR = 50_000;

export const popular: Criterion = {
  label: 'De las más vendidas',
  required: false,
  weight: 10,
  score: ({ registrations = 0 }) => clamp(registrations / VERY_POPULAR) ** 0.5,
  fact: ({ registrations = 0 }) =>
    `${formatNumber(registrations)} matriculadas`,
};

/** Con el carnet A se puede llevar cualquiera: se dice que se ha entendido. */
export const anyLicence: Criterion = {
  label: 'Carnet A: puedes llevar cualquiera',
  required: false,
  weight: 2,
  // Quien tiene el A no suele buscar una de las que se llevan con el del coche.
  score: ({ specs }) => ((specs.displacementCc ?? 126) > 125 ? 1 : 0.3),
};

/** Falta casi siempre la velocidad que decide si es un ciclomotor: sin ella, solo se ofrecen las de 50. */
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

const canBeRestricted = ({ specs }: IndexedBike) =>
  specs.powerKw !== undefined && specs.powerKw > 35 && specs.powerKw <= 70;

/** Quien tiene el A2 no busca una 125, aunque pueda llevarla. */
export const usesA2: Criterion = {
  label: 'Potencia propia del A2',
  required: false,
  weight: 3,
  ...scoreWith('powerKw', (kw) => (kw > 35 ? 0 : clamp((kw - 12) / 23))),
};

export const limitable: Criterion = {
  ...ridableWith('A2', 'Limitable a A2'),
  score: (bike) =>
    licenceFor(bike) === undefined ? undefined : Number(canBeRestricted(bike)),
};

/** El modelo que se cita sin exigirlo: "tipo MT-07", "si puede ser, la MT-07". */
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

/** "De otra marca". */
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

/** Rechaza la suma de las dos cosas: "scooters eléctricos" no son ni todos los scooters ni todas las eléctricas. */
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
