import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import {
  CV_PER_KW,
  formatNumber,
  formatSpec,
  type NumericSpec,
  specLabel,
} from '~/catalog/specs';
import { withEstimates } from './bikes';
import {
  type Criterion,
  isNoneOf,
  isNotNamed,
  isNotOfBrand,
  isOfBrand,
  isOneOf,
  madeBetween,
  preferModel,
  within,
} from './criteria';
import {
  brandPattern,
  findBrands,
  findModel,
  generationsOf,
  isOfBrands,
  type ModelMatch,
  modelKey,
  splitBrand,
} from './names';
import { isRejected, isRejectedAfter } from './reader';
import { normalize } from './text';
import { CATEGORY_WORDS, TYPE } from './vocabulary';

type Change = [
  spec: NumericSpec,
  direction: 1 | -1,
  adjective: string,
  comparative: string,
  complaint: string,
];

/** Característica que se quiere cambiar de la moto de referencia y queja que lo indica. */
const CHANGES: Change[] = [
  [
    'powerKw',
    1,
    'Más potente',
    '(?:mas (?:potente|potencia|caballos|cv|motor|fuerza)|mayor potencia)|empuje mas|mas (?:garra|empuje|chicha|chispa|nervio|brio|alegria|gas|prestaciones|burr[ao]|canero|canera|punch|picante|alegre|marchos[ao]|brut[ao]|salvaje|guerrer[ao])|dar (?:el|un) salto',
    'cort[ao](?: de (?:motor|potencia))?|(?:se )?queda corta|(?:me |le )?falta (?:motor|potencia|chispa|punch)|(?:me )?sabe a poco',
  ],
  [
    'powerKw',
    -1,
    'Menos potente',
    'mas (?:tranquil|docil)[ao]?|menos (?:potencia|potente|caballos|cv)|(?:poco|no muy|no tan) potente',
    '(?:muy|demasiado) potente|demasiada potencia',
  ],
  [
    'consumptionL100Km',
    -1,
    'Que gaste menos',
    '(?:gaste|consuma) (?:bastante |mucho |algo |un poco )?menos(?! de \\d)|no (?:gaste|consuma) tanto|(?:menos|menor) consumo|mas economica de consumo',
    '(?:gasta|consume) (?:mucho|demasiado)',
  ],
  [
    'weightKg',
    -1,
    'Más ligera',
    '(?:mas liger(?:it)?|no (?:muy|tan) pesad|mas agil)[ao]?|(?:menos|menor) (?:peso|kilos)|no pese tanto|pese (?:bastante |mucho |algo |un poco )?menos(?! de \\d)|mas manejable',
    '(?:muy |demasiado )?pesad[ao]|pesa(?:ba)? (?:mucho|demasiado|un monton)|un muerto|un (?:mamotreto|monton)',
  ],
  [
    'priceEur',
    -1,
    'Más barata',
    '(?:mas (?:barat(?:it)?|economic|asequible)|no (?:muy|tan) car)[aeo]?|(?:cueste|valga) (?:bastante |mucho |algo |un poco )?menos(?! de \\d)|no (?:cueste|valga) tanto|(?:menos|menor|mejor) (?:precio|dinero|pasta)',
    '(?:muy |demasiado )?car[ao]|de (?:precio|presupuesto)|cuesta (?:mucho|demasiado)',
  ],
  [
    'seatHeightMm',
    -1,
    'De asiento más bajo',
    '(?:(?:con )?(?:el )?asiento )?mas baj(?:it)?[ao](?: de asiento)?|(?:poco|no muy|no tan) alt[ao]|menos altura',
    '(?:muy |demasiado )?alt[ao]|no llego(?: bien)?(?: al suelo)?',
  ],
  [
    'seatHeightMm',
    1,
    'De asiento más alto',
    'mas alt[ao](?: de asiento)?|mas asiento|asiento mas alto',
    '(?:muy )?baj[ao](?! consumo)',
  ],
  [
    'rangeKm',
    1,
    'Con más autonomía',
    '(?:mas|mayor) autonomia|haga mas (?:km|kms|kilometros)',
    '',
  ],
  ['torqueNm', 1, 'Con más par', 'mas (?:de )?(?:par(?: motor)?|bajos)', ''],
  [
    'tankL',
    1,
    'De más depósito',
    '(?:mas|mayor) (?:deposito|tanque)|mas capacidad de deposito|(?:deposito|tanque) mas grande',
    '',
  ],
  [
    'topSpeedKmh',
    1,
    'Más rápida',
    'mas (?:rapid[ao]|velocidad(?: punta)?)',
    '',
  ],
  [
    'displacementCc',
    1,
    'De más cilindrada',
    'mas (?:grande|gord[ao]|cc|cubicaje)|(?:mas|mayor) cilindrada',
    '(?:muy )?pequen[ao]',
  ],
  [
    'displacementCc',
    -1,
    'De menos cilindrada',
    'mas pequen[ao]|(?:menos|menor) cilindrada|(?:no muy|no tan) grande',
    '(?:muy |demasiado )?(?:grande|enorme|gigante|gigantesca|inmensa)|(?:mucha|demasiada) moto',
  ],
];

/** Reconoce "Con 30 CV más", "10 kilos menos de peso", "un 20 % más potencia". */
const STEP =
  /\b(?:(?:con|que (?:tenga|pese|cueste|gaste|consuma)|(?:el )?asiento|y|pero|de|unos|un|al menos|por lo menos|(?:como )?(?:minimo|maximo|mucho|poco)|hasta) )*(?<amount>\d{1,4}(?:\.\d+)?|medio) ?(?<unit>cv|caballos|kg|kilos|cc|euros|€|cm|centimetros|litros?|%) (?<way>mas|menos)\b(?: (?<quality>barat|liger|car|pesad|potent|grande|baj|alt)[aeo]?s?\b)?(?: (?:de )?(?<about>potencia|caballos|cv|peso|precio|consumo|deposito|asiento|altura(?: de asiento)?|cilindrada|par|autonomia)\b)?(?! de\b)/;
/** Reconoce "El doble de potencia", "que pese la mitad". */
const FACTOR =
  /\b(?:(?:con|a|por|y|pero) )*(?:que (?<verb>pese|cueste|gaste|consuma) )?(?:el |la )?(?<factor>doble|triple|mitad)\b(?: de (?<about>potencia|caballos|cv|peso|precio|consumo|deposito|cilindrada|par|autonomia)\b)?/;
const VERBS: Record<string, string> = {
  pese: 'peso',
  cueste: 'precio',
  gaste: 'consumo',
  consuma: 'consumo',
};
const FACTORS: Record<string, number> = { doble: 2, triple: 3, mitad: 0.5 };
const UNITS: Record<string, NumericSpec> = {
  cv: 'powerKw',
  caballos: 'powerKw',
  potencia: 'powerKw',
  kg: 'weightKg',
  kilos: 'weightKg',
  peso: 'weightKg',
  pese: 'weightKg',
  cc: 'displacementCc',
  cilindrada: 'displacementCc',
  euros: 'priceEur',
  '€': 'priceEur',
  precio: 'priceEur',
  cueste: 'priceEur',
  cm: 'seatHeightMm',
  centimetros: 'seatHeightMm',
  asiento: 'seatHeightMm',
  altura: 'seatHeightMm',
  'altura de asiento': 'seatHeightMm',
  litro: 'consumptionL100Km',
  litros: 'consumptionL100Km',
  consumo: 'consumptionL100Km',
  gaste: 'consumptionL100Km',
  consuma: 'consumptionL100Km',
  deposito: 'tankL',
  par: 'torqueNm',
  autonomia: 'rangeKm',
};

interface Shift {
  /** Texto escrito, para no volver a leerlo. */
  written: string;
  spec: NumericSpec;
  label: string;
  /** Cifra que resulta de aplicar el cambio a la de la moto citada. */
  from: (value: number) => number;
  isMore: boolean;
  isFactor: boolean;
}

function readShift(text: string): Shift | undefined {
  const step = STEP.exec(text);
  if (step) {
    const {
      amount = '',
      unit = '',
      way,
      quality = '',
      about,
    } = step.groups ?? {};
    const spec = UNITS[about ?? unit];
    if (!spec) return undefined;
    // "2000 euros más barata" significa 2000 menos.
    const isMore = (way === 'mas') !== /^(?:barat|liger|baj)/.test(quality);
    const sign = isMore ? 1 : -1;
    const figure = amount === 'medio' ? 0.5 : Number(amount);
    const change =
      spec === 'powerKw'
        ? figure / CV_PER_KW
        : spec === 'seatHeightMm'
          ? figure * 10
          : figure;
    return {
      written: step[0],
      spec,
      label: `${amount.replace('.', ',')} ${/^c[va]/.test(unit) ? 'CV' : unit} ${isMore ? 'más' : 'menos'}`,
      from: (value) =>
        unit === '%'
          ? value * (1 + (sign * figure) / 100)
          : value + sign * change,
      isMore,
      isFactor: false,
    };
  }
  const times = FACTOR.exec(text);
  const { verb = '', about = verb, factor = '' } = times?.groups ?? {};
  const spec = UNITS[about];
  const by = FACTORS[factor];
  if (!times || !spec || !by) return undefined;
  return {
    written: times[0],
    spec,
    label: `${factor === 'mitad' ? 'La' : 'El'} ${factor} de ${VERBS[about] ?? about}`,
    from: (value) => value * by,
    isMore: by > 1,
    isFactor: true,
  };
}

/**
 * "Al menos 20 CV más" y "como mucho 10 kilos más" limitan por un lado, mientras que "10 kilos
 * menos" limita por los dos.
 */
function rangeAround(
  { written, spec, isMore }: Shift,
  current: number,
  target: number,
): { min: number; max?: number } {
  if (/\b(?:menos|poco|minimo)\b.*\d/.test(written))
    return isMore ? { min: target } : { min: 0, max: target };
  if (/\b(?:mucho|maximo|hasta)\b/.test(written))
    return isMore ? { min: 0, max: target } : { min: target, max: current };
  // El margen no alcanza a la moto citada, porque "10 kilos menos" no admite una igual.
  const over = target * alikeFor(spec);
  const short = Math.min(over, Math.abs(target - current) / 2);
  return {
    min: target - (isMore ? short : over),
    max: target + (isMore ? over : short),
  };
}

/** "Con el mismo par", "el mismo peso o menos". */
const SAME: [spec: NumericSpec, words: string, adjective?: string][] = [
  ['torqueNm', 'par(?: motor)?'],
  ['powerKw', 'potencia|caballos|cv|fuerza', 'potentes?'],
  ['weightKg', 'peso', '(?:liger|pesad)[ao]s?'],
  ['consumptionL100Km', 'consumo'],
  ['seatHeightMm', 'altura(?: de asiento)?|asiento', '(?:alt|baj)[ao]s?'],
  ['tankL', 'deposito'],
  ['rangeKm', 'autonomia'],
  ['displacementCc', 'cilindrada'],
  ['topSpeedKmh', 'velocidad(?: (?:punta|maxima))?', 'rapid[ao]s?'],
  ['priceEur', 'precio', '(?:car|barat)[ao]s?'],
];
const ALIKE = 0.1;
/** Una diferencia de siete centímetros en el asiento sí se aprecia. */
const alikeFor = (spec: NumericSpec) =>
  spec === 'seatHeightMm' ? 0.03 : ALIKE;
const BETTER_LOW: NumericSpec[] = [
  'weightKg',
  'consumptionL100Km',
  'seatHeightMm',
  'priceEur',
];

const LINK = '(?: (?:de|la|el|las|los|una?|mi|que))*';
const LIKE =
  '(?:(?:algo|una?|moto|motos) )*(?:como|parecid[oa]s?|similar(?:es)?|alternativas?(?: (?<detail>(?!a\\b|de\\b)[a-z]+))?|(?:relevo|sustitut[ao])(?: para)?|sucesora?|tipo|(?:del? |en )?(?:estilo|plan|rollo))';
/** Texto que precede a una moto que no es la que se busca. */
const BEFORE_REFERENCE = new RegExp(
  `(?:\\b(?<like>${LIKE})(?: al?)?|\\b(?<own>mi|tengo|tenia|tuve|llevo|vengo|paso|dej(?:o|ar))|\\b(?<replaced>cambi(?:o|ar)|vend(?:o|er|i)|sustitu(?:yo|ir)|reemplazar|jubilar|renovar)|(?<than>\\bque))${LINK} *$`,
);
/** En "Más barata que la Super Duke", la petición ya se expresa respecto a otra moto. */
const COMPARED = '\\b(?:mas|menos) [a-z]+(?: [a-z]+)? que (?:la|el|una?|mi)\\b';
const NEXT_REFERENCE = new RegExp(COMPARED);
const PREVIOUS_REFERENCE = new RegExp(
  `^.*${COMPARED}[^,.;|]*?(?:,| pero| y)(?= )`,
);

/** Las ventajas de la moto actual no anulan la queja que sigue. */
const PRAISE =
  / (?:y )?(?:me )?(?:va|esta|es|funciona) (?:muy |de )?(?:genial|bien|perfecta|lujo|maravilla|estupenda|buena|fenomenal)(?=,? pero\b)| estoy (?:muy )?content[ao](?: con ella)?(?=,? pero\b)/;

const PERCEIVED =
  '(?:es|me(?= pesa)|me (?:parece|queda|resulta)|(?:se )?me (?:hace|queda|ha quedado|va)|sale|la veo|la encuentro)';

const IS_NEGATED =
  /\b(?:no|ni|nada|sin|odio)\b(?: (?:quiero|busco))?(?:(?! (?:pero|y|quiero|busco|prefiero)\b)[^,.;|])*$/;

const SAME_BRAND =
  /\b(?:que )?(?:sea )?de la misma marca\b(?<!\bno (?:sea )?de la misma marca)/;
const OTHER_BRAND =
  /\b(?:(?:que )?(?:sea )?de otras? marcas?|(?:que )?no (?:sea )?de (?:la misma|esa) marca)\b/;

/** En "Algo así", la moto de referencia también es válida. */
const OR_SIMILAR =
  /\b(?:o )?algo asi\b|\b(?:o |que hay |hay |busco |quiero )?(?:algo |alguna |otra |una )?(?:parecid[oa]s?|similar(?:es)?|del (?:mismo )?(?:estilo|rollo|tipo)|por el estilo|alternativas?|sustitut[ao]|relevo|recambio)\b/;

/** Dos nombres formados por letras con una sola cifra. */
const SHARED_NUMBER =
  /(?<=\b(?:tipo|estilo|como) (?:una? |la )?)([a-z]{2,}) o (?:una? |la )?([a-z]{2,}) (\d{3,4})\b/;

/** "Más ligera que la de 244 kg" no admite otra de 244 kg. */
const NOTICEABLE = 1.001;

const SIZE = /^ (\d{3,4})\b(?! ?(?:€|[a-z]{1,3}\b(?<!\b(?:y|o|con|de|que))))/;
/** "Mi SV650 del 2003". */
const YEAR = /^ *(?:del? )?(?:ano )?((?:19|20)\d\d)\b/;

/** Variación de cilindrada que se admite en una moto parecida. */
const SIMILAR_SIZE = 0.35;
/** Pasar de una 300 a una 400 no supone un cambio de clase. */
const SIMILAR_SMALL_SIZE = 0.4;

export interface Reference {
  criteria: Criterion[];
  /** Características que la moto nueva debe conservar de la de referencia. */
  inherited: Criterion[];
  /** Número de motos que se usan como referencia. */
  count: number;
  /** Características que se quieren cambiar y que su ficha no incluye. */
  unknown: string[];
  /** Años de la moto de referencia, si hay varias generaciones y no se ha indicado cuál. */
  assumed?: string | undefined;
  /** Texto sin la moto de referencia ni las peticiones que dependen de ella. */
  rest: string;
}

const isAbout = (value: number | undefined, wanted: number, margin = 0.1) =>
  value !== undefined && Math.abs(value - wanted) <= wanted * margin;

const OWN_THEN_WISH = /^(.*(?:^|[,.;|] ?|\b(?:y|pero|con) ))(?:con )?(mi|la) $/;
/** En "La Duke 390 me vibra mucho" se entiende que quien se queja de la moto la tiene. */
export const ANNOYS =
  /^ (?:ya )?(?:se )?me (?!l[ao]s?\b|tiene\b|ha\b|han\b|gusta|encanta|mola|flipa|tienta|apasiona|enamora|pierde|chifla|llama|interesa|convence|atrae|tira|pone|vale|sirve|vendria|apetece|recomiend|ha gustado)[a-z]+\b/;
const WISH = new RegExp(
  `(?:[,.;|]| (?:y|pero|asi que|por eso))(?: (?:ahora|ya|me))* (?:quiero|quisiera|busco|necesito|gustaria|dame|algo|alguna|otra)\\b|[,.;|]+ ?(?=(?:una? )?${TYPE}\\b)`,
);

/** En "Mi Z900 es una naked, busco una trail", la descripción de la moto actual no se pide. */
export function introduceOwn(text: string, catalog: IndexedBike[]): string {
  const model = findModel(text, catalog);
  if (!model) return text;
  const [brand, lead] = splitBrand(text.slice(0, model.start), catalog);
  const [, before, article] = OWN_THEN_WISH.exec(`${lead.trimEnd()} `) ?? [];
  const after = text.slice(model.end);
  const wish = after.search(WISH);
  if (before === undefined || wish < 0) return text;
  if (article === 'la' && !ANNOYS.test(after)) return text;
  const told = after
    .slice(0, wish)
    .replace(
      /^ es una? (?!muert|monton|mamotret|trast)(?:(?! (?:y|pero)\b)[^,.;|])*/,
      '',
    );
  return `${before}tengo una ${brand ? `${normalize(brand)} ` : ''}${text.slice(model.start, model.end)}${told}${after.slice(wish)}`;
}

/**
 * En "Como la MT-07 pero más barata" y "cambiar mi CBF600 por algo con más potencia", la moto
 * citada sirve de referencia.
 */
export function readReference(
  text: string,
  catalog: IndexedBike[],
  /** Demás motos que se citan como ejemplo de lo mismo. */
  examples: ModelMatch[] = [],
): Reference | undefined {
  // En "Tipo NSR o RS 125", la cifra se aplica a las dos.
  text = text.replace(SHARED_NUMBER, (all, first, second, number) =>
    findModel(`${first} ${number}`, catalog)?.bikes.some(({ specs }) =>
      isAbout(specs.displacementCc, Number(number)),
    )
      ? `${first} ${number} o ${second} ${number}`
      : all,
  );
  text = text.replace(PRAISE, ' ');
  const brands = findBrands(text, catalog);
  // Las marcas se ocultan sin desplazar el resto: "una Honda como la MT-07".
  const nameless = brands.reduce(
    (rest, brand) =>
      rest.replace(new RegExp(brandPattern(brand)), (name) =>
        ' '.repeat(name.length),
      ),
    text,
  );
  const model =
    findModel(nameless, catalog) ?? findModel(nameless, catalog, { brands });
  if (!model) return undefined;
  // La "Vespa 300 GTS" figura como GTS 300.
  const [, preceding = '', size] =
    /^(.*?)(?: (\d{3,4}))? *$/.exec(text.slice(0, model.start)) ?? [];
  const [brand, lead] = splitBrand(preceding, catalog);
  const named = model.bikes.filter(
    (one) =>
      (!brand || isOfBrands([brand])(one)) &&
      (!size || isAbout(one.specs.displacementCc, Number(size))),
  );
  const [, year] = YEAR.exec(text.slice(model.end)) ?? [];
  // En "Transalp 700", la cilindrada distingue la XL700V de la XL750.
  const [, ownSize] = SIZE.exec(text.slice(model.end)) ?? [];
  const bike =
    named.find(
      ({ yearFrom, yearTo }) =>
        yearFrom <= Number(year) && Number(year) <= yearTo,
    ) ??
    named.find(({ specs }) =>
      isAbout(specs.displacementCc, Number(ownSize), 0.05),
    ) ??
    named[0];
  if (!bike) return undefined;
  // "Estilo café racer" es un tipo de moto, aunque también exista un modelo.
  if (!brand && new RegExp(`^${TYPE}$`).test(model.name)) return undefined;

  const role = BEFORE_REFERENCE.exec(lead);
  // El nombre más largo puede ser el segundo ejemplo: "tipo Zephyr o CB Seven Fifty".
  const first = role ? undefined : findModel(lead, catalog);
  if (
    first &&
    /^ *(?:,|o|u|y) *(?:(?:la|una?) )?$/.test(`${lead.slice(first.end)} `) &&
    BEFORE_REFERENCE.exec(lead.slice(0, first.start))?.groups?.like
  )
    return readReference(
      `${lead.slice(0, first.end)} ${text.slice(model.end)}`,
      catalog,
      [...examples, model],
    );
  // "Parecida a la Z900 pero que no sea la MT-09".
  if (
    first &&
    isRejected(lead) &&
    BEFORE_REFERENCE.exec(lead.slice(0, first.start))?.groups?.like
  ) {
    const wanted = lead.replace(
      /\b(?:pero )?(?:que )?(?:no|ni|nada)\b[^,.;|]*$/,
      '',
    );
    const reference = readReference(
      `${wanted} | ${text.slice(model.end)}`,
      catalog,
      examples,
    );
    return (
      reference && {
        ...reference,
        rest: `${reference.rest} | no quiero ${model.name}`,
      }
    );
  }
  const { like, detail = '', own, replaced } = role?.groups ?? {};
  const introduction = role ? `${lead.slice(0, role.index)} ${detail}` : lead;
  const [earlier = ''] = PREVIOUS_REFERENCE.exec(introduction) ?? [];
  let before = introduction.slice(earlier.length);
  // El año de la moto actual no es el de la que se busca.
  const following = text.slice(model.end);
  const nextReference = following.search(NEXT_REFERENCE);
  const others = nextReference < 0 ? '' : following.slice(nextReference);
  let after = following
    .slice(0, following.length - others.length)
    .replace(YEAR, '')
    // "Tengo una Z900 de 125 CV y quiero 30 más".
    .replace(/^ (?:de|con) \d{2,3} (?:cv|caballos)\b(?=,| y| pero)/, '')
    .replace(
      isAbout(bike.specs.displacementCc, Number(ownSize)) ? SIZE : '',
      '',
    );
  // "Nada de gordas tipo Gold Wing" descarta esa moto y las de su tipo.
  if (like && IS_NEGATED.test(before)) {
    const names = catalog.filter((one) => modelKey(one) === modelKey(bike));
    return {
      criteria: [
        isNotNamed(model.name, names),
        ...(bike.category ? [isNoneOf([bike.category])] : []),
      ],
      inherited: [],
      unknown: [],
      count: 1,
      rest: `${before.replace(IS_NEGATED, ' | ')} | ${after} ${others}`,
    };
  }
  // "La V-Strom 650 no, algo parecido".
  const isRefused = isRejected(lead) || isRejectedAfter(after.trimStart());
  if (isRefused && OR_SIMILAR.test(after)) {
    before = before.replace(/\b(?:no|ni|nada)\b[^,.;|]*$/, ' | ');
    after = after.replace(/^ *no\b[^,.;|]*/, ' | ');
  }
  // En "Tipo R6 o CBR600", las demás motos también son ejemplos y todas son válidas.
  if (like)
    for (;;) {
      const next = findModel(after, catalog);
      if (
        !next ||
        !/^ *(?:,|o|u|y) *(?:(?:la|una?) )?$/.test(after.slice(0, next.start))
      )
        break;
      after = after.slice(next.end);
      examples = [...examples, next];
    }
  const isAlsoValid = !like && OR_SIMILAR.test(after);
  // "Me gusta la Tracer 9, pero la quiero con cardán".
  const isLiked =
    /\bme (?:gusta|encanta) *$/.test(lead.replace(/ (?:la|el)$/, '')) ||
    /^ *me (?:gusta|encanta)\b/.test(after);
  const isAlternative =
    isLiked && /^[^.;|]*\bpero (?!\||(?:no )?(?:la|el) [a-z]*\d)/.test(after);
  const isLike = Boolean(like) || isAlsoValid || isAlternative;
  const shift = readShift(after) ?? readShift(before);
  // "La MT-07 con 20 kilos menos".
  const isShifted = /^con (?:un |unos )?\d/.test(shift?.written ?? '');
  const isContrasted =
    role ||
    isLike ||
    /^ *(?:,?(?:[^,.;|]*,)? *pero\b)/.test(after) ||
    isShifted;

  // "¿La Z900 consume mucho?" pregunta por esa moto.
  const isQuestion = /^[^,.;|]*[?] *$/.test(after);

  const criteria: Criterion[] = [];
  const inherited: Criterion[] = [];
  const unknown: string[] = [];
  // El dato que falta en la ficha de una generación puede figurar en la de otra.
  const specs = Object.assign(
    {},
    ...named
      .filter((one) => modelKey(one) === modelKey(bike))
      .toReversed()
      .map((one) => withEstimates(one).specs),
    withEstimates(bike).specs,
  ) as IndexedBike['specs'];
  const name = `la ${fullName(bike)}`;
  const changed = new Set<NumericSpec>();
  /** Al pedir más motor cabe esperar más cilindrada, pero no el triple. */
  let isStronger = false;
  let isCriticized = false;
  const current = shift && specs[shift.spec];
  const target = shift && current && shift.from(current);
  if (shift) {
    after = after.replace(shift.written, ' | ');
    before = before.replace(shift.written, ' | ');
    changed.add(shift.spec);
    // Si se pide el doble o la mitad, ya no se busca una moto de su tamaño.
    if (shift.isFactor) changed.add('displacementCc');
    isStronger = shift.spec === 'powerKw' && shift.isMore;
    if (target === undefined)
      unknown.push(`«${specLabel(shift.spec)}» de ${name}`);
    else if (current) {
      // Ninguna moto pesa 200 kilos menos que la MT-07. En ese caso se indica que ninguna lo
      // cumple.
      const isPossible = target > 0;
      const range = isPossible
        ? rangeAround(shift, current, target)
        : { min: 0, max: 0 };
      const limit = !range.max ? 'desde' : range.min ? 'unos' : 'hasta';
      const figure =
        target < 100 ? Math.round(target * 10) / 10 : Math.round(target);
      criteria.push(
        within(
          shift.spec,
          range,
          `${shift.label} que ${name}: ${isPossible ? `${limit} ${formatSpec(shift.spec, { [shift.spec]: figure })}` : 'no hay ninguna'}`,
        ),
      );
    }
  }
  // "Una Ténéré pequeña" pide una menor y no se queja del tamaño.
  if (!own && !replaced)
    after = after.replace(/^ (?=pequen[ao]\b(?! que))/, ' mas ');
  for (const [spec, direction, adjective, comparative, complaint] of CHANGES) {
    if (changed.has(spec)) continue;
    const wish = new RegExp(
      `(?<!\\b(?:la|las|lo) )\\b(?:(?<not>no) )?(?:(?:que|sea|pese|con|tenga|algo|un poco|bastante|mucho) )*(?:${comparative})\\b`,
    );
    const problem = new RegExp(
      `^[ ,|]*(?:me (?:gusta|encanta|mola)(?: mucho)? )?(?:pero |y |que |porque )*(?:${PERCEIVED} )?(?:(?:un poco|algo|ya|muy|demasiado) )*(?:${complaint})\\b`,
    );
    const isComplaint = complaint !== '' && !isQuestion && problem.test(after);
    if (isComplaint) after = after.replace(problem, ' | ');
    isCriticized ||= isComplaint;
    const wished = wish.exec(after) ?? wish.exec(before);
    // "Tengo una PCX, no muy pesada" no toma la PCX como referencia.
    if (
      (own || replaced || isAlsoValid) &&
      wished &&
      /\bno muy\b/.test(wished[0])
    )
      continue;
    if (!isComplaint && !wished) continue;
    // "Dar un salto, algo con más potencia" expresa lo mismo dos veces.
    const repeated = new RegExp(wish, 'g');
    after = after.replace(repeated, ' | ');
    before = before.replace(repeated, ' | ');
    changed.add(spec);
    isStronger ||=
      direction > 0 && (spec === 'powerKw' || spec === 'topSpeedKmh');
    const value = specs[spec];
    if (value === undefined) {
      unknown.push(`«${specLabel(spec)}» de ${name}`);
      continue;
    }
    // Dos centímetros cúbicos no hacen que una moto sea más grande.
    const step = spec === 'displacementCc' ? 1.05 : NOTICEABLE;
    const limit = direction > 0 ? value * step : value / step;
    const figure = formatSpec(spec, {
      ...specs,
      ...(spec === 'displacementCc' &&
        !wished?.groups?.not && { displacementCc: Math.round(limit) }),
    });
    // "Que no sea más alta" admite que sea igual.
    if (wished?.groups?.not) {
      criteria.push(
        within(
          spec,
          direction > 0 ? { max: value } : { min: value },
          `No ${adjective.toLowerCase()} que ${name}: ${direction > 0 ? 'hasta' : 'desde'} ${figure}`,
        ),
      );
      continue;
    }
    criteria.push(
      within(
        spec,
        direction > 0 ? { min: limit, isAbove: true } : { max: limit },
        `${adjective} que ${name}: ${direction > 0 ? 'más' : 'menos'} de ${figure}`,
      ),
    );
  }
  for (const [spec, words, adjective] of SAME) {
    const wish = new RegExp(
      `\\b(?:con |de |que (?:tenga |sea )?)?(?:el |la |los )?(?:mism[oa]s? (?:${words})${adjective ? `|igual de ${adjective}` : ''})\\b(?: o (?<bit>algo mas)\\b| o (?<more>mas|mayor|superior)\\b| o (?<less>menos|menor|inferior)\\b)?`,
    );
    const wished = wish.exec(after) ?? wish.exec(before);
    if (!wished) continue;
    after = after.replace(wish, ' | ');
    before = before.replace(wish, ' | ');
    changed.add(spec);
    const value = specs[spec];
    if (value === undefined) {
      unknown.push(`«${specLabel(spec)}» de ${name}`);
      continue;
    }
    const { bit, more, less } = wished.groups ?? {};
    const alike = alikeFor(spec);
    // "El mismo peso o algo más" admite un valor menor, mientras que "la misma potencia o algo más"
    // no.
    const isUpTo = less || (bit && BETTER_LOW.includes(spec));
    criteria.push(
      within(
        spec,
        {
          min: isUpTo ? 0 : value * (more || bit ? 1 : 1 - alike),
          ...(more ? {} : { max: value * (less ? 1 : 1 + alike) }),
        },
        `${specLabel(spec)} como ${name}: ${more || (bit && !isUpTo) ? 'desde' : less ? 'hasta' : bit ? 'hasta poco más de' : 'unos'} ${formatSpec(spec, specs)}${bit && !isUpTo ? ' y algo más' : ''}`,
      ),
    );
  }
  if (OTHER_BRAND.test(`${before} | ${after}`)) {
    before = before.replace(OTHER_BRAND, ' | ');
    after = after.replace(OTHER_BRAND, ' | ');
    inherited.push(isNotOfBrand(bike.brand));
  }
  if (SAME_BRAND.test(`${before} | ${after}`)) {
    before = before.replace(SAME_BRAND, ' | ');
    after = after.replace(SAME_BRAND, ' | ');
    criteria.push({
      ...isOfBrand(bike.brand),
      label: `Marca: ${bike.brand}`,
    });
  }
  const newer =
    /(?<!\bo )\b(?:que sea )?(?:algo )?(?:mas (?:nuev(?:ecit)?|modern|actual|reciente)|(?:menos|no tan) (?:viej|antigu))[ao]?\b/;
  const isNewer = newer.test(`${before} | ${after}`);
  // En "Más moderna, de 2015 en adelante" prevalece el año indicado.
  const isDated = /\b(?:19|20)\d\d\b/.test(`${before} | ${after}`);
  before = before.replace(newer, ' | ');
  after = after.replace(newer, ' | ');
  if (isNewer && !isDated) {
    // Si la moto ya no se vende, se tiene en cuenta el último año.
    const isDiscontinued = catalog.some(({ yearTo }) => yearTo > bike.yearTo);
    const since =
      Number(year) || (isDiscontinued ? bike.yearTo : bike.yearFrom);
    const later = madeBetween(
      { min: since + 1 },
      `Más nueva que ${name}: desde ${since + 1}`,
    );
    criteria.push(
      // Que siguiera a la venta cuando salió la moto actual no la convierte en más nueva.
      year
        ? later
        : {
            ...later,
            score: ({ yearFrom, yearTo }) =>
              Number(yearFrom > bike.yearFrom && yearTo > since),
          },
    );
  }
  // "Una R6 pero en naked".
  const isChanged =
    criteria.length > 0 ||
    // "Tengo una K1600 y quiero otra marca".
    inherited.length > 0 ||
    unknown.length > 0 ||
    CATEGORY_WORDS.some(
      ([category, words]) =>
        category !== bike.category &&
        new RegExp(
          `\\bpero (?:(?:en|que sea|la|quiero|busco|de|tipo|una?|mas) )*(?:${words})\\b`,
        ).test(after),
    );
  // "Ex de Varadero, quiero otra trail".
  const isAnother =
    Boolean(own || replaced) && /\botr[ao]\b(?! (?:cosa|marca))/.test(after);
  if (
    !isCriticized &&
    !isLike &&
    !replaced &&
    !isAnother &&
    !(isContrasted && isChanged)
  )
    return undefined;

  const wishes = `${earlier} ${before} ${after} ${others}`;
  // De la moto actual solo se sabe que se quiere cambiar.
  const isAnyKind =
    shift?.isFactor ||
    (Boolean(role?.groups?.than) &&
      !isCriticized &&
      /^ *(?:una? )?motos?\b/.test(before));
  const isSameKind =
    !(own || replaced || isAnyKind) || isCriticized || isLike || isNewer;
  if (
    isSameKind ||
    (isAnother && (replaced || isChanged)) ||
    /^(?:sustitu|reemplaz|renov|jubil)/.test(replaced ?? '')
  ) {
    const isTyped = CATEGORY_WORDS.some(([, words]) =>
      new RegExp(`\\b(?:${words})\\b`).test(wishes),
    );
    if (bike.category && !isTyped && isSameKind)
      inherited.push(isOneOf([bike.category]));
    const { displacementCc: size } = specs;
    if (
      size &&
      // Quien indica el tipo que busca no pide que la moto sea del mismo tamaño que la actual.
      !(isTyped && (own || replaced) && !isLike) &&
      !(
        isTyped &&
        isCriticized &&
        /\bmas de \d+ (?:cv|caballos)\b/.test(wishes)
      ) &&
      !changed.has('displacementCc') &&
      !/\d{3} ?cc|\bentre \d{3,4} y \d{3,4}\b(?! ?(?:€|euros|kg|kilos))|\bde (?!(?:19[5-9]|20[0-3])\d\b)\d{3,4}\b(?! ?(?:€|(?:euros|k|kg|kilos|cv|caballos|kms?|n?m|mm|litros)\b))|\bcilindrada\b/.test(
        wishes,
      ) &&
      // Con el A2 no se puede llevar ninguna moto del tamaño de la Z900.
      !(size > 750 && /\ba-?2\b/.test(wishes)) &&
      !(size > 125 && /\ba-?1\b/.test(wishes))
    ) {
      const biggest =
        size * (1 + (size < 500 ? SIMILAR_SMALL_SIZE : SIMILAR_SIZE)) +
        (isStronger ? 250 : 0);
      const [min, max] = [size * (1 - SIMILAR_SIZE), biggest].map(
        (value) => Math.round(value / 10) * 10,
      );
      // "Una naked con más par que la MT-09" no limita la cilindrada.
      const isOpen = isTyped && Boolean(role?.groups?.than) && !isLike;
      inherited.push(
        within(
          'displacementCc',
          isOpen
            ? { min: min ?? size }
            : { min: min ?? size, max: max ?? size },
          `Cilindrada parecida ${isOpen ? 'o mayor que' : 'a'} la de ${name}: ${
            isOpen
              ? `desde ${formatNumber(min ?? size)}`
              : `de ${formatNumber(min ?? size)} a ${formatNumber(max ?? size)}`
          } cc`,
        ),
      );
    }
  }
  // En "Una clásica tipo Bonneville", la Bonneville también es válida.
  const isExample =
    examples.length > 0 || /(?:tipo|estilo|plan|rollo)$/.test(like ?? '');
  if (own || !(isAlsoValid || isExample) || isRefused || isChanged)
    criteria.push(
      isNotNamed(
        model.name,
        // Si ningún nombre coincide exactamente, se aplica a todas: "Pan European".
        model.isExact
          ? catalog.filter(
              (other) =>
                modelKey(other) === modelKey(bike) ||
                // La MT-09 SP también es una MT-09.
                (other.category === bike.category &&
                  other.brand === bike.brand &&
                  other.model.startsWith(`${bike.model} `)),
            )
          : model.bikes,
      ),
    );
  else if (
    !new RegExp(
      `\\bno (?:quiero |sea )?(?:de |una )?${brandPattern(bike.brand)}`,
    ).test(wishes)
  )
    inherited.push(
      preferModel(
        [model, ...examples].map(({ name }) => name),
        [model, ...examples].flatMap(({ bikes }) => bikes),
      ),
    );
  const rest = `${earlier} ${before} | ${isLike ? after.replace(OR_SIMILAR, ' | ') : after} ${others}`;
  // "Más potente que la Z900 pero más barata que la Super Duke".
  const next = readReference(rest, catalog);
  return {
    criteria: [...criteria, ...(next?.criteria ?? [])],
    inherited: inherited.length ? inherited : (next?.inherited ?? []),
    unknown: [...unknown, ...(next?.unknown ?? [])],
    assumed:
      changed.size && !year && generationsOf(bike, catalog).length > 1
        ? `${fullName(bike)} de ${yearRange(bike)}`
        : next?.assumed,
    count: 1 + examples.length + (next?.count ?? 0),
    rest: next?.rest ?? rest,
  };
}
