import {
  CV_PER_KW,
  formatNumber,
  type NumericSpec,
  specLabel,
} from '~/catalog/specs';
import { type Criterion, madeBetween, not, within } from './criteria';
import {
  GAP,
  type Range,
  REJECTED_AFTER,
  REJECTION,
  type Reader,
  YEAR,
} from './reader';

const around = (value: number) => ({
  min: Math.round(value * 0.9),
  max: Math.round(value * 1.1),
  isRough: true as const,
});
const atMost = (value: number) => ({ max: value });
const atLeast = (value: number) => ({ min: value });

function describe(
  spec: NumericSpec,
  { min, max, isAbove, isBelow }: Range,
  unit: string,
): string {
  const name = specLabel(spec);
  if (min === undefined)
    return `${name}: ${isBelow ? 'menos de' : 'hasta'} ${formatNumber(max ?? 0)} ${unit}`;
  if (max === undefined)
    return `${name}: ${isAbove ? 'más de' : 'desde'} ${formatNumber(min)} ${unit}`;
  return `${name}: de ${formatNumber(min)} a ${formatNumber(max)} ${unit}`;
}

interface Quantity {
  spec: NumericSpec;
  /** Texto que sigue al número. */
  unit: string;
  /** Unidad tal como se muestra en la respuesta. */
  symbol: string;
  /** Significado de un número que no lleva "más de" ni "menos de". */
  exact: (value: number) => Range;
  /** Texto que debe preceder al número. */
  before?: string;
  toSpec?: (value: number) => number;
  /** Margen, en `unit`, para las cifras que se muestran redondeadas. */
  slack?: number;
}

const KM = '(?:km|kms|kilometros)(?! ?/| por hora)';
const LITRES = '(?:l|litros?)';
const KILOS = '(?:kg|kilos|kilogramos)\\b';
/** Ninguna moto gasta 40 litros, por lo que se trata de la capacidad de un baúl. */
const UP_TO_19 = '(?<=(?<![\\d.])1?\\d(?:\\.\\d+)? ?)';
const PER_100 = `${UP_TO_19}(?:${LITRES} ?(?:/|a los|cada|por) ?(?:100|cien)(?: ?${KM})?\\b|${LITRES}\\b)`;
/** El número no lleva ninguna unidad detrás. */
const ANY_UNIT =
  '(?:€|(?:cc|cv|hp|caballos|kw|kg|kgs|kilos?|kms?|kilometros|k?nm|mm|milimetros|cm|centimetros|metros?|l|litros?|euros?|k|mil|anos?|cilindros?|tiempos|marchas|velocidades|plazas|personas|ruedas|pulgadas|mes(?:es)?|dias?|semanas?|horas?|minutos?|segundos?|veces|rpm|vueltas|revoluciones|usd|dolares)\\b)';
const NO_UNIT = `(?![\\d.]| ?${ANY_UNIT}| ?(?:(?:a|y|o) |-)\\d+ ?${ANY_UNIT})`;
const SEAT = `(?:asiento|sillin)${GAP}`;
const OF_SEAT = '(?:de (?:altura|alto) )?(?:de|del|al) (?:asiento|sillin)\\b';
/** En "asiento bajo y de 650", el número ya no corresponde al asiento. */
const SEAT_ALONE =
  '(?:asiento|sillin)(?:(?! (?:baj[ao]|alt[ao]|y|para|mid[oe]|de l[ao]s?)\\b)[^|\\d,])*?';

// El orden es importante: el depósito va antes que el consumo porque ambos se expresan en litros.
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
    spec: 'rangeKm',
    unit: `(?<=(?<!\\d)\\d{3})(?: de autonomia\\b|(?<=autonomia (?:(?:minima|maxima|superior|de|a|unos|al|menos|mas|como|minimo|hasta|desde) )*\\d+)${NO_UNIT})`,
    symbol: 'km',
    exact: atLeast,
    before: '(?:autonomia(?: minima)? (?:de )?)?',
  },
  {
    spec: 'tankL',
    unit: `(?:${LITRES} (?:de|en el)|(?<=\\d\\d ?)de) deposito\\b`,
    symbol: 'l',
    exact: atLeast,
  },
  {
    spec: 'tankL',
    unit: `(?<=\\d\\d(?:\\.\\d+)? ?)${LITRES}\\b`,
    symbol: 'l',
    exact: atLeast,
    before: `deposito${GAP}`,
  },
  {
    spec: 'tankL',
    unit: `(?<=\\D\\d\\d)${NO_UNIT}`,
    symbol: 'l',
    exact: atLeast,
    before: 'deposito (?:de )?',
  },
  {
    // Más de 11 litros no indican un consumo y, si no se menciona un maletero, corresponden al
    // depósito.
    spec: 'tankL',
    unit: `(?<=(?<![\\d.])(?:1[2-9]|2\\d|3[0-5]) ?)(?<!\\b(?:baul|malet|hueco|cofre|carg|gast|consum)[^|]*)${LITRES}\\b`,
    symbol: 'l',
    exact: atLeast,
  },
  {
    spec: 'seatHeightMm',
    unit: `(?<=(?<![\\d.])[6-9]\\d(?:\\.\\d)? ?)(?:(?:(?:cm|centimetros) )?${OF_SEAT}|(?:cm|centimetros)\\b(?: de (?:altura|alto)\\b)?)`,
    symbol: 'cm',
    exact: atMost,
    toSpec: (cm) => cm * 10,
  },
  {
    spec: 'seatHeightMm',
    unit: `(?<=(?<!\\d)[6-9]\\d\\d ?)(?:(?:mm|milimetros) )?${OF_SEAT}`,
    symbol: 'mm',
    exact: atMost,
  },
  {
    spec: 'consumptionL100Km',
    unit: PER_100,
    symbol: 'l/100 km',
    exact: atMost,
  },
  {
    spec: 'consumptionL100Km',
    unit: `(?<!\\d{3} ?|\\b1\\.[4-9]\\d ?)${NO_UNIT}`,
    symbol: 'l/100 km',
    exact: atMost,
    before: `(?:gast|consum)[a-z]*\\b(?! (?:muy )?(?:poc|baj|much))${GAP}`,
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
    spec: 'powerKw',
    unit: `(?<=\\d\\d)${NO_UNIT}`,
    symbol: 'CV',
    exact: around,
    before: '(?<!\\b(?:poca|mucha|tanta|mas|menos) )\\bpotencia (?:de )?',
    toSpec: (cv) => cv / CV_PER_KW,
    slack: 0.5,
  },
  {
    spec: 'torqueNm',
    unit: `(?<=\\d\\d)${NO_UNIT}`,
    symbol: 'Nm',
    exact: atLeast,
    before: '(?<!\\b(?:mucho|buen|mas) )\\bpar (?:motor )?(?:de )?',
  },
  {
    spec: 'torqueNm',
    unit: 'nm(?: de par)?\\b',
    symbol: 'Nm',
    exact: atLeast,
    before: '(?:\\bpar (?:motor )?(?:de )?)?',
  },
  {
    spec: 'torqueNm',
    unit: '(?:kgm|mkg|kg ?[·x*] ?m|kg ?/ ?m)\\b(?: de par)?',
    symbol: 'kgm',
    exact: atLeast,
    toSpec: (kgm) => kgm * 9.81,
    slack: 0.05,
  },
  {
    spec: 'topSpeedKmh',
    unit: 'km ?/ ?h\\b|kmh\\b|kilometros por hora',
    symbol: 'km/h',
    exact: atLeast,
  },
  {
    spec: 'topSpeedKmh',
    // Una unidad distinta indica otro dato: "que no llegue a 5000 euros".
    unit: '(?<=(?<!\\d)[1-3]?\\d\\d)(?![\\d.]| ?(?:€|euros?|kg|kilos|cc|cv|kw|nm|caballos|km|kilometros|cm|l|litros)(?![a-z]))',
    symbol: 'km/h',
    exact: atLeast,
    before: `(?:velocidad|\\bir a(?= \\d)|\\bcorra(?= (?:mas de|hasta|desde)\\b)|(?:llegue|ande|vaya|corra) a\\b|(?<!no )\\bpase de\\b|coja|alcance|supere)${GAP}`,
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
    before: SEAT_ALONE,
  },
  {
    spec: 'seatHeightMm',
    unit: `(?<=[^\\d.][6-9]\\d(?:\\.5)?)${NO_UNIT}`,
    symbol: 'cm',
    exact: atMost,
    before: SEAT_ALONE,
    toSpec: (cm) => cm * 10,
  },
  {
    spec: 'seatHeightMm',
    unit: '(?:mm|milimetros)\\b',
    symbol: 'mm',
    exact: atMost,
  },
  {
    spec: 'weightKg',
    unit: `(?:${KILOS}|(?<=\\d{3})${NO_UNIT})`,
    symbol: 'kg',
    exact: atMost,
    before: `\\bpes(?:e(?! mucho| poco)|o(?= (?:de )?(?:max|min|menos|mas|hasta|entre)))${GAP}`,
  },
  {
    spec: 'weightKg',
    unit: KILOS,
    symbol: 'kg',
    exact: around,
    before:
      '(?<=\\b(?:motos?|scooters?|nakeds?|trails?|customs?|deportivas?) )de ',
  },
  {
    spec: 'weightKg',
    unit: KILOS,
    symbol: 'kg',
    // Un peso exacto tan bajo corresponde a quien conduce: "peso 80 kg".
    exact: (kg) => (kg > 130 ? around(kg) : {}),
  },
  {
    spec: 'priceEur',
    unit: '(?:€|euros?\\b|eur\\b|pavos\\b)',
    symbol: '€',
    exact: atMost,
  },
  {
    spec: 'priceEur',
    // Con menos cifras se trata de una cilindrada: "que no cueste mucho y sea de 125".
    unit: '(?<=\\d{4})(?![\\d.])',
    symbol: '€',
    exact: atMost,
    before: `(?:(?:presupuesto|precio|cueste|gastar(?:me)?)${GAP}|\\bpor (?:unos )?)`,
  },
];

/** Diferencia que separa "menos de 100" de "hasta 100". */
const EPSILON = 1e-6;

/** Un número sin unidad es un precio o, si no es tan alto, una cilindrada. */
const BARE_NUMBERS: Quantity[] = [
  {
    spec: 'priceEur',
    unit: '(?<=(?<![\\d.])(?:2[6-9]|[3-9]\\d|\\d{3,4})\\d\\d)(?![\\d.])',
    symbol: '€',
    exact: atMost,
  },
  {
    spec: 'displacementCc',
    unit: '(?<=(?<![\\d.])(?:49|50|75|80|\\d{3}|1\\d{3}|2[0-5]\\d\\d))(?<!(?<!\\d)(?:19[5-9]\\d|20(?:0[1-9]|[12]\\d)))(?![\\d.])',
    symbol: 'cc',
    exact: around,
  },
];

const BELOW = '(?:menos de|hasta|maxim[oa](?: de)?|como mucho) (?:los )?';
/** En "Trail de menos de 210", la cifra indica kilos, porque no hay motos de esa cilindrada. */
const bareWeight = (figures: string): Quantity => ({
  spec: 'weightKg',
  unit: `(?<=${BELOW}${figures})(?![\\d.])`,
  symbol: 'kg',
  exact: atMost,
});
const ONLY_WEIGHT = bareWeight('(?:1[7-9]|2[1-46-9])\\d');
/** Si ya se ha indicado la cilindrada, 200 o 250 tampoco lo son. */
const LIKELY_WEIGHT = bareWeight('(?:1[3-9]|2\\d|3[0-4])\\d');

const SIZE_THEN_LIMIT = new RegExp(
  `(?<!\\b(?:mas|menos|desde|minimo|hasta|entre|maximo|partir)(?: de)? )(?<![\\d.])\\d{3,4}(?![\\d.])[^|\\d]*\\b${BELOW}\\d{3}(?!\\d)`,
);

function readAll(reader: Reader, quantities: Quantity[]): Criterion[] {
  return quantities.flatMap(
    ({ spec, unit, symbol, exact, before, toSpec = Number, slack = 0 }) => {
      const range = reader.quantity(unit, exact, before);
      if (range?.min === undefined && range?.max === undefined) return [];
      const { min, max, isAbove, isBelow, isRough } = range;
      const converted: Range = {
        ...(isRough && { isRough }),
        ...(isAbove && { isAbove }),
      };
      if (min !== undefined)
        converted.min = isAbove
          ? toSpec(min + slack) + EPSILON
          : toSpec(min - slack);
      if (max !== undefined)
        converted.max = isBelow
          ? toSpec(max - slack) - EPSILON
          : toSpec(max + slack);
      return [within(spec, converted, describe(spec, range, symbol))];
    },
  );
}

export const readQuantities = (reader: Reader) => readAll(reader, QUANTITIES);

/** Números sin unidad de los datos que todavía no figuran en `known`. */
export const readBareNumbers = (reader: Reader, known: Criterion[]) =>
  readAll(
    reader,
    [
      known.some(
        ({ spec }) => spec === 'displacementCc' || spec === 'powerKw',
      ) || SIZE_THEN_LIMIT.test(reader.rest)
        ? LIKELY_WEIGHT
        : ONLY_WEIGHT,
      ...BARE_NUMBERS,
    ].filter(({ spec }) => !known.some((it) => it.spec === spec)),
  );

const WORDS_BETWEEN =
  '(?:que|sean?|ni|del?|ano|una?|las?|otra|ninguna|algo|motos?)';

const REJECTED_NUMBER =
  `\\b(?:no(?: (?:quiero|busco|sea|me gustan?))?|ni|nada)(?: ${WORDS_BETWEEN})* (\\d{2,4})(?: ?cc)?\\b(?! ?(?:€|(?:eur[a-z]*|k[a-z]*|c[a-z]*|n?m|mm|milimetros|metros|l|litros|a)\\b))` +
  `|(?<![\\d.])\\b(\\d{2,4})(?: ?cc)? ${REJECTED_AFTER}`;

const REJECTED_DECADE = `\\b(?:no(?: (?:quiero|busco|sea|me gustan?))?|ni|nada)(?: ${WORDS_BETWEEN})* (?:los|anos)(?: anos)? (?:19)?([789]0|(?<=anos (?:19)?)[1-6]0)\\b`;

/**
 * Lee "No quiero una 125" o "que no sea de 2010" antes que las cantidades, para que no se
 * interprete como una petición.
 */
export function readRejectedNumbers(reader: Reader): Criterion[] {
  const [, decade] = reader.take(REJECTED_DECADE, REJECTION) ?? [];
  if (decade) {
    const years = { min: 1900 + Number(decade), max: 1909 + Number(decade) };
    return [
      not(madeBetween(years, describeYears(years))),
      ...readRejectedNumbers(reader),
    ];
  }
  const [, before, after] = reader.take(REJECTED_NUMBER, REJECTION) ?? [];
  const number = before ?? after;
  if (!number) return [];
  return [not(sizeOrYear(number)), ...readRejectedNumbers(reader)];
}

export const havingPower = (cv: string): Criterion => {
  const { min, max } = around(Number(cv));
  return within(
    'powerKw',
    { min: min / CV_PER_KW, max: max / CV_PER_KW },
    `Potencia: ${cv} CV`,
  );
};

/** Un número rechazado es un año o, en caso contrario, una cilindrada. */
export function sizeOrYear(number: string): Criterion {
  const value = Number(number);
  return new RegExp(`^${YEAR}$`).test(number)
    ? madeBetween({ min: value, max: value }, `Año ${value}`)
    : within('displacementCc', around(value), `Cilindrada: ${value} cc`);
}

function describeYears({ min, max }: Range): string {
  if (min === undefined) return `Hasta ${max}`;
  if (max === undefined) return `Desde ${min}`;
  return min === max ? `Año ${min}` : `Años: ${min}-${max}`;
}

/** Periodos que lee `readYears` junto a un rechazo: "de 2010 a 2015", "hasta 2021", "de los 90". */
export const PERIOD = `(?:de )?(?:los |anos )+(?:19)?[789]0|(?:(?:del?|desde|hasta|antes de|anterior(?:es)? a|despues de|posterior(?:es)? a|entre) )?(?:el |ano )?${YEAR}(?: ?(?:al?|-|hasta|[oy]) ?(?:del? |el )?${YEAR}| o (?:mas|menos|anterior(?:es)?|posterior(?:es)?))?`;

export function readYears(reader: Reader): Criterion[] {
  const years = reader.years();
  return years ? [madeBetween(years, describeYears(years))] : [];
}
