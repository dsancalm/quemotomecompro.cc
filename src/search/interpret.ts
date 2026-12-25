import type { Category, IndexedBike } from '~/catalog/schema';
import { CV_PER_KW } from '~/catalog/specs';
import {
  type Criterion,
  equals,
  isNoneOf,
  isOneOf,
  madeBetween,
  type NumericSpec,
  prefer,
  ridableWith,
  suits,
  within,
} from './criteria';
import { findBrand, findModel } from './names';
import { atoms, formatNumber, normalize } from './text';

export interface Request {
  criteria: Criterion[];
  brand: string | undefined;
  /** Motos con el nombre citado, si se cita alguno. */
  named: IndexedBike[] | undefined;
  /** Lo que pide el usuario y ninguna ficha trae. */
  unsupported: string[];
}

const MAX =
  'menos de|no mas de|como mucho|maximo(?: de)?|max\\.?|hasta|por debajo de|inferior a|no (?:pase|supere|llegue)n? (?:de|a)?|antes de|anterior(?:es)? a';
const MIN =
  'mas de|minimo(?: de)?|min\\.?|al menos|por lo menos|como minimo|por encima de|superior a|desde|a partir de|posterior(?:es)? a|despues de';
const AFTER_MAX = 'como mucho|como maximo|de maximo|maximo|max|o menos';
const AFTER_MIN = 'como minimo|de minimo|minimo|min|o mas';
const NUMBER = '(?<![a-z\\d.])(\\d+(?:\\.\\d+)?)';

interface Range {
  min?: number;
  max?: number;
}

/** Saca del texto lo que cada regla reconoce, para que ninguna otra lo reinterprete. */
class Reader {
  constructor(public rest: string) {}

  take(pattern: string): RegExpExecArray | undefined {
    const match = new RegExp(pattern).exec(this.rest);
    if (!match) return undefined;
    this.rest = `${this.rest.slice(0, match.index)} | ${this.rest.slice(match.index + match[0].length)}`;
    return match;
  }

  /** Una cantidad con su unidad y su comparador: "menos de 200 kg", "entre 500 y 700 cc". */
  quantity(
    unit: string,
    exact: (value: number) => Range,
    before = '',
  ): Range | undefined {
    const between = this.take(
      `${before}(?:\\b(?:entre|de|desde) )?${NUMBER} ?(?:${unit})? ?(?:y|a|-|hasta) ?(\\d+(?:\\.\\d+)?) ?(?:${unit})`,
    );
    if (between) {
      const [a, b] = [Number(between[1]), Number(between[2])];
      return { min: Math.min(a, b), max: Math.max(a, b) };
    }
    const single = this.take(
      `${before}(?:\\b(?:(${MAX})|(${MIN})) ?(?:los |las |unos )?)?${NUMBER} ?(?:${unit})(?: (?:(${AFTER_MAX})|(${AFTER_MIN}))\\b)?`,
    );
    if (!single) return undefined;
    const value = Number(single[3]);
    if (single[1] || single[4]) return { max: value };
    if (single[2] || single[5]) return { min: value };
    return exact(value);
  }
}

const around = (value: number) => ({
  min: Math.round(value * 0.9),
  max: Math.round(value * 1.1),
});
const atMost = (value: number) => ({ max: value });
const atLeast = (value: number) => ({ min: value });

function describe({ min, max }: Range, unit: string): string {
  const show = (value: number) => formatNumber(Math.round(value * 10) / 10);
  if (min === undefined) return `hasta ${show(max ?? 0)} ${unit}`;
  if (max === undefined) return `desde ${show(min)} ${unit}`;
  return `de ${show(min)} a ${show(max)} ${unit}`;
}

interface Quantity {
  spec: NumericSpec;
  name: string;
  unit: string;
  symbol: string;
  exact: (value: number) => Range;
  before?: string;
  toSpec?: (value: number) => number;
}

const LITRES = '(?:l|litros?)\\b';
const PER_100 = `(?:l|litros?) ?(?:/|a los|cada|por) ?(?:100|cien)(?: ?(?:km|kms|kilometros))?\\b|${LITRES}`;

// El orden importa: el depósito va antes que el consumo porque ambos son litros.
const QUANTITIES: Quantity[] = [
  {
    spec: 'tankL',
    name: 'Depósito',
    unit: LITRES,
    symbol: 'l',
    exact: atLeast,
    before: 'deposito[^|\\d]*?',
  },
  {
    spec: 'consumptionL100Km',
    name: 'Consumo',
    unit: PER_100,
    symbol: 'l/100 km',
    exact: atMost,
  },
  {
    spec: 'consumptionL100Km',
    name: 'Consumo',
    unit: '(?![\\d.]| ?[a-z])',
    symbol: 'l/100 km',
    exact: atMost,
    before: '(?:gast|consum)[a-z]*[^|\\d]*?',
  },
  {
    spec: 'displacementCc',
    name: 'Cilindrada',
    unit: '(?:cc|c\\.c\\.?|cm3|centimetros cubicos|cubicos|de cilindrada)(?![a-z])',
    symbol: 'cc',
    exact: around,
  },
  {
    spec: 'powerKw',
    name: 'Potencia',
    unit: '(?:cv|caballos|hp)\\b',
    symbol: 'CV',
    exact: around,
    toSpec: (cv) => cv / CV_PER_KW,
  },
  {
    spec: 'powerKw',
    name: 'Potencia',
    unit: 'kw\\b',
    symbol: 'kW',
    exact: around,
  },
  {
    spec: 'torqueNm',
    name: 'Par motor',
    unit: 'nm\\b',
    symbol: 'Nm',
    exact: atLeast,
  },
  {
    spec: 'topSpeedKmh',
    name: 'Velocidad máxima',
    unit: 'km ?/ ?h\\b|kmh\\b|kilometros por hora',
    symbol: 'km/h',
    exact: atLeast,
  },
  {
    spec: 'seatHeightMm',
    name: 'Altura del asiento',
    unit: '(?:cm|centimetros)\\b',
    symbol: 'cm',
    exact: atMost,
    before: '(?:asiento|sillin)[^|\\d]*?',
    toSpec: (cm) => cm * 10,
  },
  {
    spec: 'seatHeightMm',
    name: 'Altura del asiento',
    unit: '(?:mm|milimetros)\\b',
    symbol: 'mm',
    exact: atMost,
  },
  {
    spec: 'priceEur',
    name: 'Precio',
    unit: '(?:€|euros?\\b|eur\\b|pavos\\b)',
    symbol: '€',
    exact: atMost,
  },
  {
    spec: 'priceEur',
    name: 'Precio',
    unit: '(?![\\d.])',
    symbol: '€',
    exact: atMost,
    before: '(?:presupuesto|precio)[^|\\d]*?',
  },
];

const TENS: Record<string, number> = {
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
};
const UNITS = [
  '',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
];

const SMALL_RIDER =
  '\\b(?:persona|mujer|chica|chico|hombre|tio|tia|gente|alguien|conductora?|piloto|soy|estatura|muy|bastante|algo|un poco) (?:de estatura )?(?:muy |bastante |algo |mas bien )?(?:pequen[oa]|baj(?:it)?[oa]s?|chiquit[oa]|menud[oa])\\b';
const TALL_RIDER =
  '\\b(?:persona|mujer|chica|chico|hombre|tio|tia|gente|alguien|conductora?|piloto|soy|estatura) (?:muy |bastante |mas bien )?alt[oa]s?\\b';

/**
 * Asiento al que se llega bien, en milímetros. Regla orientativa propia: la
 * entrepierna ronda el 47 % de la estatura y la bota suma unos 3 cm.
 */
const reachableSeat = (heightCm: number) =>
  Math.round((heightCm * 4.7 + 30) / 5) * 5;

function readRiderHeight(reader: Reader): number | undefined {
  const spoken = reader.take(
    `\\b(?:un )?metro (?:y |con )?(${Object.keys(TENS).join('|')})(?: y (${UNITS.slice(1).join('|')}))?\\b`,
  );
  if (spoken)
    return 100 + (TENS[spoken[1] ?? ''] ?? 0) + UNITS.indexOf(spoken[2] ?? '');
  const metres = reader.take(
    "(?<![a-z\\d.])([12])(?:\\.| ?m(?:etros?)?(?: y)? ?|')(\\d{1,2})(?![\\d.]) ?(?:m\\b|metros?\\b|cm\\b)?",
  );
  if (metres)
    return Number(metres[1]) * 100 + Number((metres[2] ?? '').padEnd(2, '0'));
  const centimetres = reader.take(
    '(?<![a-z\\d.])(1[3-9]\\d|20\\d) ?(?:cm|centimetros)\\b|\\b(?:mido|mide|altura|estatura)(?: de)? (1[3-9]\\d|20\\d)(?!\\d)',
  );
  return centimetres && Number(centimetres[1] ?? centimetres[2]);
}

function readRider(reader: Reader): Criterion[] {
  const height = readRiderHeight(reader);
  const isSmall = reader.take(SMALL_RIDER);
  const isTall = reader.take(TALL_RIDER);
  if (height) {
    const seat = reachableSeat(height);
    const label = `Estatura de ${(height / 100).toFixed(2).replace('.', ',')} m`;
    return height < 180
      ? [
          within(
            'seatHeightMm',
            { max: seat },
            `${label}: asiento hasta ${seat} mm`,
          ),
          ...(height < 170
            ? [prefer('weightKg', 120, 250, 'Peso contenido', 1)]
            : []),
        ]
      : [
          within(
            'seatHeightMm',
            { min: seat - 80 },
            `${label}: asiento desde ${seat - 80} mm`,
          ),
        ];
  }
  if (
    isSmall ||
    reader.take(
      '\\b(?:asiento|sillin) (?:muy )?baj[oa]\\b|\\bllegar? (?:bien )?(?:al suelo|con los pies)\\b',
    )
  )
    return [
      prefer('seatHeightMm', 740, 860, 'Asiento bajo', 3),
      prefer('weightKg', 120, 250, 'Peso contenido', 1),
    ];
  if (isTall) return [prefer('seatHeightMm', 880, 780, 'Asiento alto', 3)];
  return [];
}

const YEAR = '((?:19|20)\\d\\d)(?!\\d)';

function readYears(reader: Reader): Criterion | undefined {
  const decade = reader.take(
    '\\b(?:anos |los )+(?:19)?(90|2000)\\b|\\bnoventer[oa]s?\\b',
  );
  if (decade) {
    const from = decade[1] === '2000' ? 2000 : 1990;
    return madeBetween(from, from + 9, `Años: ${from}-${from + 9}`);
  }
  const between = reader.take(
    `(?<![a-z\\d.])${YEAR} ?(?:y|a|-|al|hasta(?: el)?) ?${YEAR}`,
  );
  if (between) {
    const [from, to] = [Number(between[1]), Number(between[2])].sort(
      (a, b) => a - b,
    ) as [number, number];
    return madeBetween(from, to, `Años: ${from}-${to}`);
  }
  const single = reader.take(
    `(?:\\b(?:(antes de|anterior(?:es)? a)|(despues de|posterior(?:es)? a)|(${MAX})|(${MIN})) ?(?:el |la |ano |l )*)?(?<![a-z\\d.])${YEAR}`,
  );
  if (!single) return undefined;
  const year = Number(single[5]);
  if (single[1]) return madeBetween(0, year - 1, `Anterior a ${year}`);
  if (single[2]) return madeBetween(year + 1, 9999, `Posterior a ${year}`);
  if (single[3]) return madeBetween(0, year, `Hasta ${year}`);
  if (single[4]) return madeBetween(year, 9999, `Desde ${year}`);
  return madeBetween(year, year, `Año ${year}`);
}

// 'sport-touring' va antes que 'touring' para que no se quede con parte del nombre.
const CATEGORY_WORDS: [Category, string][] = [
  ['sport-touring', 'sport[ -]?(?:touring|turismo)|turismo deportiv[oa]'],
  ['naked', 'nakeds?|desnudas?|roadsters?'],
  ['sport', 'deportivas?|superbikes?|supersport|carenadas?'],
  ['touring', '(?:gran )?touring|gran turismo|turisticas?'],
  ['adventure', '(?:maxi ?)?trail(?:era)?s?|adventure|aventureras?'],
  ['custom', 'customs?|cruisers?|choppers?|bobbers?'],
  ['classic', 'clasicas?|retro|neo-?retro|cafe racers?|scramblers?|vintage'],
  ['scooter', '(?:maxi ?)?(?:scooters?|escuters?|scuters?)'],
  ['enduro', 'enduros?'],
  ['supermoto', 'supermotos?|super motos?|supermotards?|motards?'],
  ['cross', '(?:moto ?)?cross'],
  ['trial', 'trial'],
];

function readCategories(reader: Reader): Criterion[] {
  const excluded: Category[] = [];
  const wanted: Category[] = [];
  // Cada exclusión se retira hasta su palabra; "ni" encadena la siguiente.
  for (const [category, words] of CATEGORY_WORDS)
    if (
      reader.take(
        `\\b(?:no (?:quiero|sea|sean|busco|me gustan?)|nada de|excepto|menos|ni)(?: (?:que sea|una?|unas|las?|tipo))* (?:${words})\\b`,
      )
    )
      excluded.push(category);
  for (const [category, words] of CATEGORY_WORDS)
    if (reader.take(`\\b(?:${words})\\b`)) wanted.push(category);
  return [
    ...(wanted.length ? [isOneOf(wanted)] : []),
    ...(excluded.length ? [isNoneOf(excluded)] : []),
  ];
}

type Rule = [pattern: string, criteria: () => Criterion[]];

const RULES: Rule[] = [
  [
    '\\ba2\\b|\\blimitad[ao]s?\\b|\\blimitables?\\b',
    () => [ridableWith('A2', 'Carnet A2')],
  ],
  ['\\ba1\\b', () => [ridableWith('A1', 'Carnet A1')]],
  [
    '\\b(?:carnet|carne|permiso|licencia) (?:de )?(?:coche|b)\\b',
    () => [ridableWith('A1', 'Carnet de coche con más de 3 años')],
  ],
  [
    '\\b(?:carnet|carne|permiso|licencia) (?:de )?am\\b|\\bciclomotor(?:es)?\\b',
    () => [ridableWith('AM', 'Carnet AM')],
  ],
  ['\\bcon abs\\b', () => [equals('abs', true, 'Con ABS')]],
  ['\\bsin abs\\b', () => [equals('abs', false, 'Sin ABS')]],
  [
    '\\b(?:monocilindric[ao]s?|(?:un|1) (?:solo )?cilindro)\\b',
    () => [equals('cylinders', 1, 'Un cilindro')],
  ],
  [
    '\\b(?:bicilindric[ao]s?|(?:dos|2) cilindros)\\b',
    () => [equals('cylinders', 2, 'Dos cilindros')],
  ],
  [
    '\\b(?:tricilindric[ao]s?|(?:tres|3) cilindros)\\b',
    () => [equals('cylinders', 3, 'Tres cilindros')],
  ],
  [
    '\\b(?:tetracilindric[ao]s?|(?:cuatro|4) cilindros)\\b',
    () => [equals('cylinders', 4, 'Cuatro cilindros')],
  ],
  ['\\bboxer\\b', () => [equals('engineLayout', 'boxer', 'Motor bóxer')]],
  ['\\b(?:motor )?en v\\b', () => [equals('engineLayout', 'v', 'Motor en V')]],
  [
    '\\bcardan\\b',
    () => [equals('finalDrive', 'shaft', 'Transmisión por cardán')],
  ],
  [
    '\\bcorrea\\b',
    () => [equals('finalDrive', 'belt', 'Transmisión por correa')],
  ],
  [
    '\\bconsum[a-z]* muy (?:bajo|poco|reducido)|\\bmuy (?:bajo|poco) consumo|\\b(?:gaste|consuma) muy poco|\\bminimo consumo',
    () => lowConsumption('Consumo muy bajo', 5),
  ],
  [
    '\\bconsumo (?:bajo|reducido|contenido|minimo)|\\b(?:bajo|poco) consumo|\\b(?:gast|consum)[a-z]* (?:poco|poca|menos)(?: gasolina)?|\\bahorr[a-z]*(?: en)?(?: gasolina)?|\\beconomica de (?:consumo|gasolina)|\\bmecher[oa]\\b',
    () => lowConsumption('Consumo bajo', 3),
  ],
  [
    '\\b(?:muy |mas )?(?:liger[ao]s?|ligerit[ao]|manejables?|agil(?:es)?)\\b|\\bpoco peso\\b|\\bpese poco\\b',
    () => [prefer('weightKg', 110, 260, 'Ligera')],
  ],
  [
    '\\b(?:muy |mas )?(?:potentes?|rapidas?|veloz|veloces)\\b|\\bmucha potencia\\b|\\bcorra mucho\\b',
    () => [prefer('powerKw', 150, 30, 'Potente')],
  ],
  [
    '\\bprincipiantes?\\b|\\bnovat[oa]s?\\b|\\b(?:mi |de )?primera moto\\b|\\baprender\\b|\\bempezar\\b|\\bsin experiencia\\b',
    () => [
      prefer('powerKw', 20, 75, 'Potencia fácil de llevar'),
      prefer('weightKg', 130, 240, 'Peso contenido', 1),
    ],
  ],
  [
    '\\bbarat[ao]s?\\b|\\beconomic[ao]s?\\b|\\bpoco dinero\\b',
    () => [prefer('priceEur', 2000, 15000, 'Precio bajo')],
  ],
  [
    '\\bgran(?:des?)? cilindrada\\b|\\bcilindrada (?:grande|alta)\\b|\\bmucha cilindrada\\b',
    () => [
      within('displacementCc', { min: 750 }, 'Gran cilindrada: desde 750 cc'),
    ],
  ],
  [
    '\\bmedia cilindrada\\b|\\bcilindrada media\\b',
    () => [
      within(
        'displacementCc',
        { min: 400, max: 800 },
        'Cilindrada media: de 400 a 800 cc',
      ),
    ],
  ],
  [
    '\\b(?:poca|baja|pequena) cilindrada\\b|\\bcilindrada (?:baja|pequena)\\b',
    () => [
      within('displacementCc', { max: 250 }, 'Poca cilindrada: hasta 250 cc'),
    ],
  ],
  [
    '\\bciudad(?:es)?\\b|\\burban[oa]s?\\b|\\bcallejear\\b|\\btrafico\\b|\\batascos?\\b|\\b(?:ir )?al (?:trabajo|curro)\\b|\\brecados\\b|\\b(?:a )?diario\\b',
    () => [
      suits('Ciudad', {
        scooter: 1,
        naked: 0.8,
        supermoto: 0.6,
        classic: 0.6,
        adventure: 0.3,
        custom: 0.3,
        enduro: 0.2,
        sport: 0.1,
        'sport-touring': 0.1,
      }),
      prefer('weightKg', 110, 240, 'Ágil entre el tráfico', 1),
    ],
  ],
  [
    '\\bviaj[a-z]*\\b|\\brutas?(?: largas?)?\\b|\\bturismo\\b|\\bautopistas?\\b|\\bautovias?\\b|\\blargas? distancias?\\b|\\bvacaciones\\b',
    () => [
      suits('Viajes', {
        touring: 1,
        'sport-touring': 1,
        adventure: 0.9,
        custom: 0.4,
        naked: 0.3,
        sport: 0.2,
        classic: 0.2,
        scooter: 0.1,
      }),
      prefer('tankL', 25, 10, 'Depósito grande', 1),
    ],
  ],
  [
    '\\bcampo\\b|\\bmonte\\b|\\boff ?-?road\\b|\\btierra\\b|\\bpistas forestales\\b|\\bcaminos\\b|\\bbarro\\b',
    () => [
      suits('Campo', {
        enduro: 1,
        adventure: 0.8,
        cross: 0.8,
        trial: 0.6,
        supermoto: 0.1,
      }),
    ],
  ],
  [
    '\\bcircuitos?\\b|\\bpista\\b|\\btandas\\b',
    () => [
      suits('Circuito', {
        sport: 1,
        supermoto: 0.6,
        naked: 0.4,
        'sport-touring': 0.2,
      }),
    ],
  ],
  [
    '\\bcurvas\\b|\\bpuertos?(?: de montana)?\\b|\\bcarreteras? de montana\\b',
    () => [
      suits('Curvas', {
        naked: 1,
        sport: 0.9,
        supermoto: 0.8,
        'sport-touring': 0.7,
        adventure: 0.6,
        classic: 0.4,
      }),
    ],
  ],
  [
    '\\bpasajer[oa]s?\\b|\\bacompanantes?\\b|\\b(?:dos|2) personas\\b|\\b(?:pareja|mi (?:mujer|marido|novi[oa]))\\b|\\bpaquete\\b',
    () => [
      suits('Llevar pasajero', {
        touring: 1,
        'sport-touring': 0.9,
        adventure: 0.9,
        scooter: 0.7,
        custom: 0.6,
        naked: 0.5,
        classic: 0.5,
        sport: 0.2,
      }),
    ],
  ],
];

const lowConsumption = (label: string, weight: number) => [
  prefer('consumptionL100Km', 2, 7, label, weight),
  // Orienta el orden cuando la ficha no trae el consumo.
  prefer('powerKw', 8, 90, 'Potencia moderada', 1),
];

const UNSUPPORTED: [string, string][] = [
  ['\\bfiab[a-z]*\\b|\\baver[a-z]*\\b', 'la fiabilidad'],
  ['\\bcomod[a-z]*\\b|\\bconfort[a-z]*\\b', 'la comodidad'],
  [
    '\\bmantenimiento\\b|\\brevisiones\\b|\\bseguro\\b',
    'el coste de mantenimiento o del seguro',
  ],
  ['\\bsonido\\b|\\bsuene?\\b', 'el sonido'],
  ['\\bbonit[ao]s?\\b|\\bguap[ao]s?\\b|\\bbell[ao]s?\\b', 'la estética'],
  [
    '\\bsegunda mano\\b|\\busad[ao]s?\\b|\\bocasion\\b',
    'el precio de segunda mano',
  ],
];

/** Un número sin unidad es la cilindrada o, si es demasiado alto, el precio. */
function readBareNumber(text: string): Criterion | undefined {
  const isPrice = (value: number) => value > 2600;
  const range = new Reader(text).quantity('(?!\\d)', (value) =>
    isPrice(value) ? atMost(value) : around(value),
  );
  const value = range?.max ?? range?.min;
  if (!range || value === undefined || value < 49) return undefined;
  return isPrice(value)
    ? within('priceEur', range, `Precio: ${describe(range, '€')}`)
    : within('displacementCc', range, `Cilindrada: ${describe(range, 'cc')}`);
}

/** Traduce el texto libre a criterios. `catalog` hace falta para reconocer marcas y modelos. */
export function interpret(query: string, catalog: IndexedBike[]): Request {
  const reader = new Reader(normalize(query));
  const criteria: Criterion[] = [];

  // El peso del conductor no es el de la moto.
  reader.take(
    '\\b(?:yo )?peso \\d+(?: ?(?:kg|kilos))?|\\bpersona de \\d+ ?(?:kg|kilos)',
  );
  for (const {
    spec,
    name,
    unit,
    symbol,
    exact,
    before,
    toSpec = Number,
  } of QUANTITIES) {
    const range = reader.quantity(unit, exact, before);
    if (!range) continue;
    const converted: Range = {};
    if (range.min !== undefined) converted.min = toSpec(range.min);
    if (range.max !== undefined) converted.max = toSpec(range.max);
    criteria.push(
      within(spec, converted, `${name}: ${describe(range, symbol)}`),
    );
  }
  const weight = reader.quantity('(?:kg|kilos|kilogramos)\\b', around);
  if (weight)
    criteria.push(
      within('weightKg', weight, `Peso: ${describe(weight, 'kg')}`),
    );

  const isElectric = reader.take('\\belectric[ao]s?\\b');
  if (isElectric)
    criteria.push({
      label: 'Eléctrica',
      required: true,
      weight: 2,
      score: (bike) => Number(bike.fuel === 'electric'),
      fact: () => undefined,
    });

  criteria.push(...readCategories(reader));
  for (const [pattern, create] of RULES)
    if (reader.take(pattern)) criteria.push(...create());
  criteria.push(...readRider(reader));
  const unsupported = UNSUPPORTED.filter(([pattern]) =>
    reader.take(pattern),
  ).map(([, name]) => name);

  const brand = findBrand(atoms(reader.rest), catalog);
  if (brand) for (const atom of atoms(brand)) reader.take(`\\b${atom}\\b`);
  const model = findModel(reader.rest, catalog, brand);
  if (model) reader.rest = model.rest;

  const years = readYears(reader);
  if (years) criteria.push(years);
  const isDisplacementKnown = criteria.some(({ label }) =>
    /cilindrada/i.test(label),
  );
  const bare = !isDisplacementKnown && readBareNumber(reader.rest);
  if (bare) criteria.push(bare);

  return { criteria, brand, named: model?.bikes, unsupported };
}
