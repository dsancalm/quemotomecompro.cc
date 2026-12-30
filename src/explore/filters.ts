import type { IndexedBike, Specs } from '~/catalog/schema';
import {
  CATEGORY_NAMES,
  CV_PER_KW,
  FUEL_NAMES,
  formatNumber,
  isInapplicable,
  withRange,
} from '~/catalog/specs';
import { DATA_YEAR } from '~/search/bikes';
import { LICENCES, licenceFor } from '~/search/licence';

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);
const named =
  (names: Record<string, string>) =>
  (value: string): string =>
    Object.hasOwn(names, value) ? (names[value] as string) : value;

interface Choice {
  label: string;
  of: (bike: IndexedBike) => string | undefined;
  name: (value: string) => string;
  /** Orden en el que se muestran las opciones. Sin él, primero va la que tiene más motos. */
  values?: readonly string[];
  /** Aclaración sobre el dato, si su nombre puede llevar a engaño. */
  note?: string;
}

/** Filtros con opciones. Cada clave es también el nombre del parámetro en la dirección. */
export const CHOICES = {
  tipo: {
    label: 'Tipo',
    of: ({ category }) => category,
    name: (value) => capitalize(named(CATEGORY_NAMES)(value)),
  },
  marca: {
    label: 'Marca',
    of: ({ brand }) => brand,
    name: (value) => value,
  },
  carnet: {
    label: 'Carnet mínimo',
    of: licenceFor,
    name: named({ A1: 'A1 o B' }),
    values: LICENCES,
    note: 'Con el B hacen falta tres años de carnet.',
  },
  energia: {
    label: 'Energía',
    of: ({ fuel }) => fuel,
    name: (value) => capitalize(named(FUEL_NAMES)(value)),
  },
  cilindros: {
    label: 'Cilindros',
    of: ({ specs }) => specs.cylinders?.toString(),
    name: (value) => value,
    values: ['1', '2', '3', '4', '6'],
  },
  disposicion: {
    label: 'Disposición del motor',
    of: ({ specs }) => specs.engineLayout,
    name: named({ inline: 'En línea', v: 'En V', boxer: 'Bóxer' }),
  },
  transmision: {
    label: 'Transmisión',
    of: ({ specs }) => specs.finalDrive,
    name: named({ chain: 'Cadena', belt: 'Correa', shaft: 'Cardán' }),
  },
  foto: {
    label: 'Foto',
    of: ({ photo }) => (photo ? 'si' : 'no'),
    name: named({ si: 'Con foto', no: 'Sin foto' }),
    values: ['si', 'no'],
  },
} satisfies Record<string, Choice>;

export type ChoiceKey = keyof typeof CHOICES;
export const CHOICE_KEYS = Object.keys(CHOICES) as ChoiceKey[];
export const choiceOf = (key: ChoiceKey): Choice => CHOICES[key];

interface Range {
  label: string;
  /** Nombre del orden por este dato. Un texto más largo no cabe en un móvil. */
  order: string;
  unit: string;
  of: (bike: IndexedBike) => number | undefined;
  /** Topes y salto del control. Con el control en el tope, el filtro no descarta ninguna moto. */
  min: number;
  max: number;
  step: number;
  /** Aclaración sobre el dato, si su nombre puede llevar a engaño. */
  note?: string;
  /** Indica si el valor mayor es el mejor cuando se ordena por este dato. */
  isDescending?: true;
}

const FIRST_YEAR = 1990;

/** Filtros con un mínimo y un máximo. */
export const RANGES = {
  potencia: {
    label: 'Potencia',
    order: 'Más potentes',
    unit: 'CV',
    of: ({ specs }) => specs.powerKw && Math.round(specs.powerKw * CV_PER_KW),
    min: 0,
    max: 220,
    step: 5,
    isDescending: true,
  },
  cilindrada: {
    label: 'Cilindrada',
    order: 'Más cilindrada',
    unit: 'cc',
    of: ({ specs }) => specs.displacementCc,
    min: 0,
    max: 2000,
    step: 25,
    isDescending: true,
  },
  peso: {
    label: 'Peso',
    order: 'Más ligeras',
    unit: 'kg',
    of: ({ specs }) => specs.weightKg,
    min: 60,
    max: 440,
    step: 5,
  },
  asiento: {
    label: 'Altura del asiento',
    order: 'Asiento más bajo',
    unit: 'mm',
    of: ({ specs }) => specs.seatHeightMm,
    min: 600,
    max: 980,
    step: 10,
  },
  consumo: {
    label: 'Consumo',
    order: 'Menos consumo',
    unit: 'l/100',
    of: ({ specs }) => specs.consumptionL100Km,
    min: 1,
    max: 9,
    step: 0.1,
  },
  precio: {
    label: 'Precio de nueva',
    order: 'Más baratas',
    unit: '€',
    of: ({ specs }) => specs.priceEur,
    min: 0,
    max: 30_000,
    step: 500,
    note: 'Tarifa en Países Bajos cuando la moto era nueva. En España puede ser otra.',
  },
  velocidad: {
    label: 'Velocidad máxima',
    order: 'Más rápidas',
    unit: 'km/h',
    of: ({ specs }) => specs.topSpeedKmh,
    min: 40,
    max: 300,
    step: 5,
    isDescending: true,
  },
  autonomia: {
    label: 'Autonomía',
    order: 'Más autonomía',
    unit: 'km',
    of: ({ specs }) => withRange(specs).rangeKm,
    min: 0,
    max: 700,
    step: 25,
    note: 'En las de gasolina se calcula con el depósito y el consumo.',
    isDescending: true,
  },
  anos: {
    label: 'Años a la venta',
    order: 'Más recientes',
    unit: '',
    of: ({ yearFrom }) => yearFrom,
    min: FIRST_YEAR,
    max: DATA_YEAR,
    step: 1,
    isDescending: true,
  },
} satisfies Record<string, Range>;

export type RangeKey = keyof typeof RANGES;
export const RANGE_KEYS = Object.keys(RANGES) as RangeKey[];
export const rangeOf = (key: RangeKey): Range => RANGES[key];

export type Limits = [min: number | undefined, max: number | undefined];
export type Filters = Partial<
  Record<ChoiceKey, string[]> & Record<RangeKey, Limits>
>;

/**
 * Cómo se ordena la lista: por el criterio propio de cada una, por antigüedad o por un dato.
 */
export type Order = 'mejores' | RangeKey;

export const isRange = (key: string): key is RangeKey =>
  Object.hasOwn(RANGES, key);
const isChoice = (key: string): key is ChoiceKey => Object.hasOwn(CHOICES, key);

/** Datos que no se aplican a todas las motos. Por ejemplo, una eléctrica no tiene cilindrada. */
const PARTIAL: Partial<Record<ChoiceKey | RangeKey, keyof Specs>> = {
  cilindros: 'cylinders',
  disposicion: 'engineLayout',
  cilindrada: 'displacementCc',
  consumo: 'consumptionL100Km',
};

/** Indica si la moto cumple el filtro. Devuelve `undefined` si le falta el dato. */
function meets(
  bike: IndexedBike,
  key: ChoiceKey | RangeKey,
  value: string[] | Limits,
): boolean | undefined {
  const spec = PARTIAL[key];
  if (spec && isInapplicable(spec, bike.fuel)) return false;
  if (isChoice(key)) {
    const own = choiceOf(key).of(bike);
    return own === undefined ? undefined : (value as string[]).includes(own);
  }
  const [min = -Infinity, max = Infinity] = value as Limits;
  // Una moto a la venta de 2014 a 2020 también estaba a la venta en 2017.
  if (key === 'anos') return bike.yearTo >= min && bike.yearFrom <= max;
  const own = rangeOf(key).of(bike);
  return own === undefined ? undefined : own >= min && own <= max;
}

const BINS = 32;
const binOf = ({ min, max }: Range, value: number) =>
  Math.min(
    BINS - 1,
    Math.max(0, Math.floor(((value - min) / (max - min)) * BINS)),
  );

export interface Facets {
  /** Motos que quedarían al elegir cada opción. */
  choices: Record<ChoiceKey, Record<string, number>>;
  /** Reparto de las motos en cada dato, para dibujarlo encima de su control. */
  ranges: Record<RangeKey, number[]>;
}

interface Selection {
  bikes: IndexedBike[];
  facets: Facets;
  /** Motos descartadas solo porque les falta alguno de los datos que se piden. */
  unknown: number;
  /** Filtros a los que no responden esas motos. Primero va el que falta en más. */
  lacking: (ChoiceKey | RangeKey)[];
}

/** Motos que cumplen todos los filtros y las que quedarían al cambiar cada uno. */
export function select(catalog: IndexedBike[], filters: Filters): Selection {
  const asked = Object.entries(filters) as [
    ChoiceKey | RangeKey,
    string[] | Limits,
  ][];
  const facets = {
    choices: Object.fromEntries(CHOICE_KEYS.map((key) => [key, {}])),
    ranges: Object.fromEntries(
      RANGE_KEYS.map((key) => [key, Array<number>(BINS).fill(0)]),
    ),
  } as Facets;
  const bikes: IndexedBike[] = [];
  let unknown = 0;
  const gaps = new Map<ChoiceKey | RangeKey, number>();
  for (const bike of catalog) {
    const failed = asked.filter(([key, value]) => !meets(bike, key, value));
    if (!failed.length) bikes.push(bike);
    else if (
      failed.every(([key, value]) => meets(bike, key, value) === undefined)
    ) {
      unknown += 1;
      for (const [key] of failed) gaps.set(key, (gaps.get(key) ?? 0) + 1);
    }
    if (failed.length > 1) continue;
    // Si solo incumple un filtro, la moto volvería a aparecer al cambiar ese filtro.
    const [only] = failed[0] ?? [];
    for (const key of CHOICE_KEYS) {
      if (only && only !== key) continue;
      const value = choiceOf(key).of(bike);
      if (value === undefined) continue;
      facets.choices[key][value] = (facets.choices[key][value] ?? 0) + 1;
    }
    for (const key of RANGE_KEYS) {
      if (only && only !== key) continue;
      const value = rangeOf(key).of(bike);
      if (value === undefined) continue;
      const range = rangeOf(key);
      // Una moto cuenta en todos los años en los que estuvo a la venta, igual que al filtrar.
      const last = binOf(range, key === 'anos' ? bike.yearTo : value);
      for (let bin = binOf(range, value); bin <= last; bin += 1)
        facets.ranges[key][bin] = (facets.ranges[key][bin] ?? 0) + 1;
    }
  }
  const lacking = [...gaps].sort(([, a], [, b]) => b - a).map(([key]) => key);
  return { bikes, facets, unknown, lacking };
}

/** «A otras 185 les falta algún dato, sobre todo el de altura del asiento». */
export function describeUnknown({ unknown, lacking }: Selection): string {
  const [most, ...others] = lacking.map((key) =>
    (isRange(key) ? rangeOf(key) : choiceOf(key)).label.toLowerCase(),
  );
  const who =
    unknown === 1 ? 'A otra le' : `A otras ${formatNumber(unknown)} les`;
  return others.length
    ? `${who} falta algún dato, sobre todo el de ${most}.`
    : `${who} falta el dato de ${most}.`;
}

/** Si los límites están escritos al revés, se intercambian. */
export const inOrder = ([min, max]: Limits): Limits =>
  (min ?? -Infinity) > (max ?? Infinity) ? [max, min] : [min, max];

/** Lee los filtros de la dirección y descarta los que no existen. */
export function readFilters(params: URLSearchParams): Filters {
  const filters: Filters = {};
  for (const [key, text] of params) {
    if (isChoice(key)) {
      const values = text.split(',').filter(Boolean);
      if (values.length) filters[key] = values;
    } else if (isRange(key)) {
      const [min, max] = text
        .split('-')
        .map((part) => (part && Number.isFinite(+part) ? +part : undefined));
      if (min !== undefined || max !== undefined)
        filters[key] = inOrder([min, max]);
    }
  }
  return filters;
}

/** Escribe los filtros en la dirección, siempre en el mismo orden y con las comas legibles. */
export function writeFilters(filters: Filters): string {
  return [
    ...CHOICE_KEYS.flatMap((key) =>
      filters[key]
        ? `${key}=${filters[key].toSorted().map(encodeURIComponent).join(',')}`
        : [],
    ),
    ...RANGE_KEYS.flatMap((key) =>
      filters[key]
        ? `${key}=${filters[key].map((limit) => limit ?? '').join('-')}`
        : [],
    ),
  ].join('&');
}

/** Un año no lleva punto de millar. */
export const writeLimit = (key: RangeKey, value: number) =>
  key === 'anos' ? String(value) : formatNumber(value);

/** Describe un intervalo: «desde 50 CV», «hasta 200 kg» o «de 50 a 100 CV». */
export function describeLimits(key: RangeKey, [min, max]: Limits): string {
  const { unit } = rangeOf(key);
  const write = (value: number) => writeLimit(key, value);
  const text =
    min === undefined
      ? `hasta ${write(max as number)}`
      : max === undefined
        ? `desde ${write(min)}`
        : min === max
          ? write(min)
          : `de ${write(min)} a ${write(max)}`;
  return unit ? `${text} ${unit}` : text;
}
