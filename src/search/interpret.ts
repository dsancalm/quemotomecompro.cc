import type { Category, IndexedBike } from '~/catalog/schema';
import {
  CV_PER_KW,
  formatNumber,
  type NumericSpec,
  specLabel,
} from '~/catalog/specs';
import {
  type Criterion,
  isElectric,
  isNoneOf,
  isNotNamed,
  isOneOf,
  madeBetween,
  not,
  within,
} from './criteria';
import {
  brandPattern,
  brandsIn,
  findBrands,
  findModel,
  isFiller,
} from './names';
import { GAP, type Range, Reader } from './reader';
import { readRider } from './rider';
import {
  CATEGORY_WORDS,
  LICENCE_RULES,
  RULES,
  UNSUPPORTED,
} from './vocabulary';

export interface Request {
  criteria: Criterion[];
  brands: string[];
  excludedBrands: string[];
  /** Motos con el nombre citado, si se cita alguno. */
  named: IndexedBike[] | undefined;
  /** Lo que pide el usuario y ninguna ficha trae. */
  unsupported: string[];
  /** Lo que no se ha entendido. */
  ignored: string[];
}

const around = (value: number) => ({
  min: Math.round(value * 0.9),
  max: Math.round(value * 1.1),
});
const atMost = (value: number) => ({ max: value });
const atLeast = (value: number) => ({ min: value });

function describe(
  spec: NumericSpec,
  { min, max }: Range,
  unit: string,
): string {
  const name = specLabel(spec);
  const show = (value: number) => formatNumber(Math.round(value * 10) / 10);
  if (min === undefined) return `${name}: hasta ${show(max ?? 0)} ${unit}`;
  if (max === undefined) return `${name}: desde ${show(min)} ${unit}`;
  return `${name}: de ${show(min)} a ${show(max)} ${unit}`;
}

interface Quantity {
  spec: NumericSpec;
  unit: string;
  symbol: string;
  exact: (value: number) => Range;
  before?: string;
  toSpec?: (value: number) => number;
  /** Margen, en `unit`, para las cifras que se muestran redondeadas. */
  slack?: number;
}

const KM = '(?:km|kms|kilometros)(?! ?/| por hora)';
const LITRES = '(?:l|litros?)';
const PER_100 = `${LITRES} ?(?:/|a los|cada|por) ?(?:100|cien)(?: ?${KM})?\\b|${LITRES}\\b`;
/** El número no lleva detrás ninguna unidad. */
const NO_UNIT = '(?![\\d.]| ?[a-z€])';
const SEAT = `(?:asiento|sillin)${GAP}`;

// El orden importa: el depósito va antes que el consumo porque ambos son litros.
const QUANTITIES: Quantity[] = [
  {
    spec: 'rangeKm',
    unit: `${KM} de autonomia\\b`,
    symbol: 'km',
    exact: atLeast,
  },
  {
    spec: 'rangeKm',
    unit: `${KM}\\b`,
    symbol: 'km',
    exact: atLeast,
    before: `autonomia${GAP}`,
  },
  {
    spec: 'tankL',
    unit: `${LITRES}\\b`,
    symbol: 'l',
    exact: atLeast,
    before: `deposito${GAP}`,
  },
  {
    spec: 'tankL',
    unit: `${LITRES} (?:de|en el) deposito\\b`,
    symbol: 'l',
    exact: atLeast,
  },
  {
    spec: 'seatHeightMm',
    unit: '(?:cm|centimetros) de (?:altura de )?(?:asiento|sillin)\\b',
    symbol: 'cm',
    exact: atMost,
    toSpec: (cm) => cm * 10,
  },
  {
    spec: 'consumptionL100Km',
    unit: PER_100,
    symbol: 'l/100 km',
    exact: atMost,
  },
  {
    spec: 'consumptionL100Km',
    unit: `(?<!\\d{3})${NO_UNIT}`,
    symbol: 'l/100 km',
    exact: atMost,
    before: `(?:gast|consum)[a-z]*\\b(?! (?:muy )?(?:poc|baj))${GAP}`,
  },
  {
    spec: 'displacementCc',
    unit: '(?:cc|c\\.c\\.?|cm3|centimetros cubicos|cubicos|de cilindrada)(?![a-z])',
    symbol: 'cc',
    exact: around,
  },
  {
    spec: 'powerKw',
    unit: '(?:cv|caballos|hp)\\b',
    symbol: 'CV',
    exact: around,
    toSpec: (cv) => cv / CV_PER_KW,
    slack: 0.5,
  },
  {
    spec: 'powerKw',
    unit: 'kw\\b',
    symbol: 'kW',
    exact: around,
  },
  {
    spec: 'torqueNm',
    unit: 'nm\\b',
    symbol: 'Nm',
    exact: atLeast,
  },
  {
    spec: 'topSpeedKmh',
    unit: 'km ?/ ?h\\b|kmh\\b|kilometros por hora',
    symbol: 'km/h',
    exact: atLeast,
  },
  {
    spec: 'topSpeedKmh',
    unit: '(?![\\d.])',
    symbol: 'km/h',
    exact: atLeast,
    before: `(?:velocidad|(?:llegue|ande|vaya) a\\b|coja|alcance)${GAP}`,
  },
  {
    spec: 'seatHeightMm',
    unit: '(?:cm|centimetros)\\b',
    symbol: 'cm',
    exact: atMost,
    before: SEAT,
    toSpec: (cm) => cm * 10,
  },
  {
    spec: 'seatHeightMm',
    unit: `(?<=[6-9]\\d\\d)${NO_UNIT}`,
    symbol: 'mm',
    exact: atMost,
    before: SEAT,
  },
  {
    spec: 'seatHeightMm',
    unit: '(?:mm|milimetros)\\b',
    symbol: 'mm',
    exact: atMost,
  },
  {
    spec: 'weightKg',
    unit: '(?:kg|kilos|kilogramos)\\b',
    symbol: 'kg',
    // Un peso exacto tan bajo es el del conductor: "peso 80 kg".
    exact: (kg) => (kg > 130 ? around(kg) : {}),
  },
  {
    spec: 'weightKg',
    unit: `(?<=\\d{3})${NO_UNIT}`,
    symbol: 'kg',
    exact: atMost,
    before: `\\bpese(?! mucho| poco)${GAP}`,
  },
  {
    spec: 'priceEur',
    unit: '(?:€|euros?\\b|eur\\b|pavos\\b)',
    symbol: '€',
    exact: atMost,
  },
  {
    spec: 'priceEur',
    unit: '(?<=\\d{3})(?![\\d.])',
    symbol: '€',
    exact: atMost,
    before: `(?:(?:presupuesto|precio|cueste|gastar(?:me)?)${GAP}|\\bpor (?:unos )?)`,
  },
];

/** Un número sin unidad es el precio o, si no es tan alto, la cilindrada. */
const BARE_NUMBERS: Quantity[] = [
  {
    spec: 'priceEur',
    unit: '(?<=(?<![\\d.])(?:2[6-9]|[3-9]\\d|\\d{3,4})\\d\\d)(?![\\d.])',
    symbol: '€',
    exact: atMost,
  },
  {
    spec: 'displacementCc',
    unit: '(?<=(?<![\\d.])(?:4[5-9]|[5-9]\\d|\\d{3}|1\\d{3}|2[0-5]\\d\\d))(?![\\d.])',
    symbol: 'cc',
    exact: around,
  },
];

function readQuantities(reader: Reader, quantities: Quantity[]): Criterion[] {
  return quantities.flatMap(
    ({ spec, unit, symbol, exact, before, toSpec = Number, slack = 0 }) => {
      const range = reader.quantity(unit, exact, before);
      if (range?.min === undefined && range?.max === undefined) return [];
      const converted: Range = {};
      if (range.min !== undefined) converted.min = toSpec(range.min - slack);
      if (range.max !== undefined) converted.max = toSpec(range.max + slack);
      return [within(spec, converted, describe(spec, range, symbol))];
    },
  );
}

function describeYears({ min, max }: Range): string {
  if (min === undefined) return `Hasta ${max}`;
  if (max === undefined) return `Desde ${min}`;
  return min === max ? `Año ${min}` : `Años: ${min}-${max}`;
}

function readCategories(reader: Reader): Criterion[] {
  const wanted: Category[] = [];
  const excluded: Category[] = [];
  for (const [category, words] of CATEGORY_WORDS) {
    const wish = reader.takeWish(`\\b(?:${words})\\b`);
    if (wish === 'wanted') wanted.push(category);
    if (wish === 'rejected') excluded.push(category);
  }
  return [
    ...(wanted.length ? [isOneOf(wanted)] : []),
    ...(excluded.length ? [isNoneOf(excluded)] : []),
  ];
}

/** "No pese más de" es un tope; en "no quiero scooter por menos de" se niega otra cosa. */
const NEGATED_LIMIT = new RegExp(
  `\\b(?:no|nada)((?: (?!(?:por|con|para|y|pero|electric[ao]s?|${CATEGORY_WORDS.map(([, words]) => words).join('|')})\\b)[a-z]+){0,3}?) (mas|menos) de\\b`,
  'g',
);

/** Deshace las negaciones que cambian el sentido de un límite y quita lo que no describe la moto buscada. */
const rephrase = (text: string) =>
  text
    .replace(
      /\b(?:km|kms|kilometros) sin (?:repostar|parar)\b/g,
      'km de autonomia',
    )
    .replace(
      NEGATED_LIMIT,
      (_, words, limit) => `${words} ${limit === 'mas' ? 'hasta' : 'desde'}`,
    )
    .replace(
      /\bde 0 a 100\b|(?<!autonomia[^|\d,]*)\b\d+ ?(?:km|kms|kilometros)\b(?! ?\/| por hora| de autonomia)/g,
      '|',
    )
    .replace(/\b(?:(?!1[567]\b)\d{1,2} anos\b|\d+ ?%)/g, '|')
    .replace(
      /(?<!\b(?:no|sin|ni|odio)\b[^|,]*)\b(?:maxi ?(?:trail|scooter)|(?:trail|scooter) (?:grande|gord[ao]))s?\b(?!(?: de)? \d)/g,
      (words) =>
        words.includes('trail') ? 'trail desde 900 cc' : 'scooter desde 250 cc',
    )
    .replace(
      /\b(?:mas de|superior a) 125(?!\d| ?(?:cv|hp|caballos|kw|kg|kilos|km|nm)\b)/g,
      'desde 126',
    )
    .replace(
      /\b(?:una?|de) mil\b(?! euros)|\bde (?:un|1) litro\b/g,
      'de 1000 cc',
    )
    // La moto que ya se tiene o que sirve de referencia no es la que se busca.
    .replace(
      /\b(?:tengo|tenia|tuve|vendo|vengo de|paso de|cambiar(?: de)?|como|parecid[oa]s? a|alternativas? a|llevo) (?:una?|mi|la) (?!altura|estatura|presupuesto|carnet|moto\b)(?:(?!\b(?:y|pero|por|para|quiero|busco|ahora|necesito|quisiera|prefiero|me gustaria)\b)[^,.;|])*/g,
      '| ',
    );

/** Reparte la negación: "no quiero scooter, custom ni enduro" rechaza los tres. */
function spreadNegation(text: string, catalog: IndexedBike[]): string {
  const names = [
    ...CATEGORY_WORDS.map(([, words]) => words),
    ...brandsIn(catalog).map(brandPattern),
  ].join('|');
  const list = new RegExp(
    `\\b(?:no|sin|ni|odio)\\b[^|,\\d]*?\\b(?:${names})(?:(?:, ?| (?:ni|y|o) )(?:las? |los |una? )?(?:${names}))+\\b`,
    'g',
  );
  return text.replace(list, (items) =>
    // Sin conjunción final no es una lista: "no quiero scooter, custom".
    / (?:ni|y|o) /.test(items)
      ? items.replace(/, ?| (?:y|o) /g, ' ni ')
      : items,
  );
}

/** Los trozos del texto que dicen algo y no se han usado, sin las palabras de relleno. */
const meaningful = (rest: string) =>
  rest
    .split(/[^a-z\d ]+/)
    .map((part) =>
      part
        .split(' ')
        .filter((word) => word.length > 2 && !isFiller(word))
        .join(' '),
    )
    .filter(Boolean);

/** Lo que precede al nombre de una moto que no se quiere. */
const REJECTED_MODEL =
  /\b(?:no (?:quiero|busco|sea|es|me (?:gustan?|convencen?))|pero no|ni|menos|excepto|salvo|odio)(?: (?:que|sea|nada|ni|una?|las?))*$/;

/** Traduce el texto ya normalizado a criterios. `catalog` hace falta para reconocer marcas y modelos. */
export function interpret(text: string, catalog: IndexedBike[]): Request {
  const reader = new Reader(spreadNegation(rephrase(text), catalog));
  const rejected = reader.take(
    '\\b(?:no (?:quiero|sea|me gustan?)|ni|nada)(?: (?:que|sea|ni|de|una?|las|la))* (\\d{2,4})(?: ?cc)?\\b(?! ?(?:€|eur|k|c|m|l|a\\b))',
  );
  const criteria = readQuantities(reader, QUANTITIES);
  if (rejected)
    criteria.push(
      not(
        within(
          'displacementCc',
          around(Number(rejected[1])),
          `Cilindrada: ${rejected[1]} cc`,
        ),
      ),
    );
  criteria.push(...readCategories(reader));

  const electric = reader.takeWish('(?<!arranque )\\belectric[ao]s?\\b');
  if (electric)
    criteria.push(electric === 'wanted' ? isElectric : not(isElectric));
  for (const [pattern, wanted] of LICENCE_RULES)
    if (reader.takeWish(pattern) === 'wanted') criteria.push(...wanted);
  for (const [pattern, wanted] of RULES) {
    const wish = reader.takeWish(pattern);
    if (wish === 'wanted') criteria.push(...wanted);
    // Rechazar una preferencia no dice qué se prefiere; rechazar un dato concreto, sí.
    if (wish === 'rejected')
      criteria.push(...wanted.filter(({ required }) => required).map(not));
  }
  criteria.push(...readRider(reader));
  const unsupported = UNSUPPORTED.filter(([pattern]) =>
    reader.take(pattern),
  ).map(([, name]) => name);

  const brands: string[] = [];
  const excludedBrands: string[] = [];
  for (const brand of findBrands(reader.rest, catalog)) {
    const isRejected = reader.takeWish(brandPattern(brand)) === 'rejected';
    (isRejected ? excludedBrands : brands).push(brand);
  }
  const model = findModel(reader.rest, catalog, { brands });
  const isModelRejected =
    model &&
    (REJECTED_MODEL.test(model.before) ||
      model.bikes.some(({ brand }) => excludedBrands.includes(brand)));
  if (model) reader.rest = `${model.before} | ${model.after}`;
  if (isModelRejected) criteria.push(isNotNamed(model.name, model.bikes));

  const years = reader.years();
  if (years) criteria.push(madeBetween(years, describeYears(years)));
  const missing = BARE_NUMBERS.filter(
    ({ spec }) => !criteria.some((criterion) => criterion.spec === spec),
  );
  criteria.push(...readQuantities(reader, missing));
  const labels = criteria.map(({ label }) => label);
  return {
    criteria: criteria.filter(({ label }, i) => labels.indexOf(label) === i),
    brands,
    excludedBrands,
    named: isModelRejected ? undefined : model?.bikes,
    unsupported,
    ignored: meaningful(reader.rest),
  };
}
