import type { IndexedBike } from '~/catalog/schema';
import { fullName, yearRange } from './bikes';
import { clarify } from './clarify';
import { type Comparison, compare, MAX_COMPARED } from './compare';
import { anyLicence, type Criterion } from './criteria';
import { interpret } from './interpret';
import { findMentions } from './mentions';
import {
  brandPattern,
  findBrands,
  findModel,
  generationsOf,
  joinExactName,
  type ModelMatch,
  modelKey,
  splitBrand,
} from './names';
import { REJECTION } from './reader';
import {
  chooseFor,
  explainDoubts,
  explainLimits,
  type Recommendation,
  recommend,
} from './recommend';
import { ANNOYS, readReference } from './reference';
import { tellSpec } from './tellSpec';
import { joinList, normalize } from './text';
import { fixTypos } from './typos';
import { findUnused } from './unused';
import { TYPE } from './vocabulary';

export const MAX_QUERY_LENGTH = 200;

/** Nombres que se usan y no son los del catálogo. */
const withoutNicknames = (text: string) =>
  text
    .replace(/\bgi?xx?er(?: r)?(?= ?\d)/g, 'gsxr')
    .replace(/(?<!\b(?:aprilia|symphony|sym) )\bsr[ -]?125\b/g, 'yamaha sr125')
    .replace(/\b(?:ninja )?zx[ -]?14 ?r?\b/g, 'zzr1400')
    .replace(/\bbiaj/g, 'viaj')
    // Como se escribe en el móvil.
    .replace(/\bkier([oe])\b/g, 'quier$1')
    .replace(/\bm[ux]xo?([oa])\b/g, 'much$1')
    .replace(/\bmxo\b/g, 'mucho')
    .replace(
      /\bno (?:me )?(?:ch|x)up[ea](?: (?:much[oa]|tant[oa]))?(?: (?:gasolina|gasofa))?\b/g,
      'gaste poco',
    )
    .replace(/\b(?:ch|x)up(e|a|en)\b/g, 'gast$1')
    .replace(/\bpok([oa])\b/g, 'poc$1')
    .replace(/\bnakd\b/g, 'naked')
    .replace(/\bbara ta\b/g, 'barata')
    .replace(/\bdl\b(?! ?\d)/g, 'del')
    .replace(/\basta(?= \d)/g, 'hasta')
    .replace(/\b([1-9])oo\b/g, '$100')
    .replace(/(?<=\d[a-z]*) x (?=[a-z]+[ -]?\d)/g, ' vs ')
    .replace(/(?<=[a-z]\d{3,4}r?)vs(?= )/g, ' vs')
    .replace(/\bvusc/g, 'busc')
    .replace(/\b(?:honda )?scoopy(?: ?sh(?![a-z]))?/g, 'honda sh')
    // El "VS" de estos modelos no es el de una comparativa.
    .replace(/\b(sym|xciting) vs (?=\d)/g, '$1 vs')
    .replace(/\b(gs|rt|xr)(?=\d{3,4}\b)/g, '$1 ')
    .replace(/\b(cf|qj) (?=moto)/g, '$1')
    // La GSA es la GS Adventure, no una GS con ABS.
    .replace(/\bgsa ?(\d{3,4})\b/g, '$1 gs adventure')
    .replace(
      /(?<=\b|\d)gs(?:a\b| a(?= *(?:$|[,.;|]|(?:vs|o|y|contra)\b)))/g,
      'gs adventure',
    )
    // Sin marca ni comparar, son tipos de moto y no el modelo de Ducati.
    .replace(
      /(?<!\bducati )\bstreetfighters?\b(?!,? (?:pero )?(?:no )?(?:la )?v ?\d| ?(?:v|848|1098))(?<!\b(?:vs|contra|o|y) (?:la )?streetfighters?)(?! (?:vs|contra|o|y)\b)/g,
      'naked',
    )
    // Suzuki llama al año por letra y cifra: la K6 es de 2006 y la L1, de 2011.
    .replace(
      /\b(gsx-?r? ?\d{3,4}r?) ?(k|l)(\d)\b/g,
      (_, name, letter, year) =>
        `${name} de 20${letter === 'k' ? 0 : 1}${year}`,
    )
    .replace(
      /(?<=\bstrom \d{3,4}) de(?= *(?:$|[,;.|]|(?:o|y|vs|contra)\b))/g,
      'de',
    )
    .replace(/\bhusky\b/g, 'husqvarna')
    .replace(/\b(?:gorda(?: de)? bmw|bmw gorda)\b(?!.*\bgs\b)/g, 'bmw gs')
    .replace(
      /\bla gorda\b(?= (?:o|vs|contra|frente a)\b)|(?<=\b(?:o|vs|contra) )la gorda\b/g,
      'la bmw gs',
    )
    .replace(
      /(?<!\b(?:bmw|suzuki)\b.*|\d ?)\bgs\b(?! ?(?!(?:19|20)\d\d\b)\d)/g,
      'bmw gs',
    )
    .replace(/\bkawa\b|\bcawasaki\b/g, 'kawasaki')
    .replace(/\bbmv\b/g, 'bmw')
    .replace(/\bonda(?= [a-z]+)/g, 'honda')
    .replace(/\barley\b/g, 'harley')
    .replace(/\bcb ?500 ?r\b/g, 'cbr500r')
    // La versión SE, no el pronombre: "Z900 SE o MT-09".
    .replace(
      /(?<=[a-z] ?\d{3}) se\b(?= *(?:$|[,;?]|(?:o|y|vs|contra)\b))/g,
      'se',
    )
    // Kawasaki llama VN a casi todas las Vulcan.
    .replace(/\bvulcan (?=(?:750|800|900|1[567]00|2000)\b)/g, 'vn')
    .replace(/\bbusa\b/g, 'hayabusa')
    .replace(/\btriumf\b/g, 'triumph')
    .replace(/\bmulti(?= ?v ?\d)/g, 'multistrada')
    .replace(/\bsas\b/g, 'super adventure s')
    .replace(/(?<=\bv-?strom \d+) dl\b/g, '')
    // La ADV350 de Honda sí se llama así.
    .replace(/(?<=\b(?:ktm|gs|\d{3,4}) ?)adv\b/g, 'adventure')
    .replace(/(?<=\bfazer(?: 600)?) s2\b/g, '')
    .replace(/\bfazer(?: 600)?(?= fz6\b)|(?<=\bfz6 )600 (?=fazer)/g, '')
    .replace(/\bdl ?(?=\d)/g, 'v-strom ')
    .replace(/\b(525|625|900) ?dsx\b/g, 'ds$1x');

export type Answer = Recommendation | Comparison;

/** "CBR600F vs GSX-R 750 de los 90": la generación de esa época, si la hay. */
const fromPeriod = (
  bike: IndexedBike,
  period: Criterion | undefined,
  catalog: IndexedBike[],
) =>
  (period &&
    [bike, ...generationsOf(bike, catalog)].find(
      (one) => period.score(one) === 1,
    )) ??
  bike;

/** "Tenía una Hornet y ahora dudo entre...": la de antes no se compara. */
const FORMER_BIKE =
  /\b(?:tengo|tenia|tuve|vend[io]|vengo de|llevo|he tenido) (?:una?|la|mi) (?!duda)[^.;|]*?(?:[,.]| y| pero)(?= (?:(?:ahora|dudo|estoy|quiero|busco|no se)\b|(?:una|de) \d{2,4}(?: ?cc)?(?= *(?:$|[,.;|]|(?:para|que|con|y)\b))))/;

/** La que ya no se tiene no se compara nunca. */
const SOLD_BIKE =
  /\b(?:tuve|tenia|vend[io]|he tenido) (?:una?|la|mi) (?:(?! (?:y|pero|para|que|por|vs|contra)\b)[^,.;|])*/;

const OWNED = /\b(?:tengo|tenia|tuve|vend[io]|vengo de|llevo) (?:una?|la|mi)\b/;

/** "Una café racer o scrambler" son tipos, aunque haya modelos que se llamen así. */
const CHOICE_OF_TYPES = new RegExp(
  `(?<!\\bducati )\\b${TYPE} (?:o|y|u|e) (?:una? )?${TYPE}\\b`,
);

const CHOICE_OF_SIZES = new RegExp(
  `\\b${TYPE} (?:de )?\\d{2,4}(?: ?cc)? (?:o|u) (?:de )?\\d{2,4}(?: ?cc)?(?= *(?:$|[,.;|]|(?:para|que|con|y|pero)\\b))`,
);

const NAMED_LIKE_A_TYPE =
  /\buna? (?:roadster|cafe racer|scrambler|bobber|chopper)\b(?! ?\d| ducati)/g;

const ASKED_SPECS: Record<string, string> = {
  consumo: 'menor consumo',
  precio: 'la mas barata',
  peso: 'menor peso',
  potencia: 'mas potencia',
  velocidad: 'mas velocidad',
  asiento: 'la mas baja',
  altura: 'la mas baja',
  autonomia: 'mas autonomia',
  par: 'mas par',
  deposito: 'mas deposito',
};
const LINKS =
  /^(?:en|por|de|del|y|e|a|el|la|su|sus|segun|sobre|nivel|cuanto|comparar?|comparame|comparativa|comparacion|diferencias?|entre|respecto|al|solo|motor|maxima|punta)$/;

/** "Z900 vs MT-09, consumo" pregunta cuál gasta menos. */
const askedSpecs = (part: string) => {
  const words = part.match(/[a-z\d]+/g) ?? [];
  const specs = words.flatMap((word) => ASKED_SPECS[word] ?? []);
  return specs.length &&
    words.every((word) => ASKED_SPECS[word] || LINKS.test(word))
    ? ` ${[...new Set(specs)].join(', ')} `
    : part;
};

function tryCompare(
  text: string,
  catalog: IndexedBike[],
): Comparison | undefined {
  const isAsked = /\b(?:contra|frente al?|compar[a-z]*|diferencias?)\b/.test(
    text,
  );
  const isVersus = /\b(?:vs|versus)\b/.test(text);
  const current = text.replace(SOLD_BIKE, '|');
  // La marca que se rechaza no completa el nombre de ninguna: "custom que no sea Harley".
  const cited = findBrands(current, catalog).reduce(
    (rest, brand) =>
      rest.replace(
        new RegExp(
          `\\bque no sean? (?:una? )?${brandPattern(brand)}(?= *(?:$|[,.;|]))`,
        ),
        '|',
      ),
    current.replace(FORMER_BIKE, '|'),
  );
  let mentions = findMentions(
    isAsked || isVersus ? cited : cited.replace(NAMED_LIKE_A_TYPE, '|'),
    catalog,
  );
  // "Tengo una MT-07 y quiero compararla con la Z900" sí cuenta la que se tiene.
  if (
    mentions.bikes.length === 1 &&
    (isAsked || /\bdudo si (?:pasar|cambiar|ir)/.test(text))
  )
    mentions = findMentions(current, catalog);
  // "Suzuki trail 650 o 1000" son dos cilindradas, no dos modelos.
  if (!isAsked && !isVersus && CHOICE_OF_SIZES.test(text)) return undefined;
  const { bikes, notices, unknown, rest } = mentions;
  const isComparison =
    bikes.length > 1 ||
    isVersus ||
    ((isAsked || / o /.test(text)) && bikes.length > 0 && unknown.length > 0);
  if (!isComparison) return undefined;
  // "Tengo una CB500, de 2018" cita una sola.
  if (
    !isAsked &&
    !isVersus &&
    OWNED.test(text) &&
    new Set(bikes.map(modelKey)).size === 1
  )
    return undefined;
  // "Más potente que la Z900 y más barata que la Super Duke" no las compara.
  const measures = readReference(text, catalog)?.count ?? 0;
  if (
    !isAsked &&
    !isVersus &&
    (measures >= bikes.length || CHOICE_OF_TYPES.test(text))
  )
    return undefined;

  // "¿La GSX-R tiene más caballos que la S1000RR?"
  const asked = rest.map((part) =>
    askedSpecs(part.replace(/\bque(?: (?:la|el|una?|mi))? *$/, '')),
  );
  // El número de un modelo que no se encuentra no es una cilindrada.
  const sizes = unknown.flatMap(
    (name) => name.match(/[a-z-]+ \d{2,4}\b/g) ?? [],
  );
  const request = interpret(
    sizes.reduce(
      (text, size) => text.replace(size, '|'),
      asked.join(` |${REJECTION} `),
    ),
    [],
  );
  // Con el A se puede llevar cualquiera: no decide entre ellas.
  const criteria = request.criteria.filter((it) => it !== anyLicence);
  const period = criteria.find(({ isPeriod }) => isPeriod);
  const distinct = [
    ...new Set(bikes.map((bike) => fromPeriod(bike, period, catalog))),
  ];
  const compared = distinct.slice(0, MAX_COMPARED);
  const comparison = compare(compared);
  // Los nombres que no se encuentran ya tienen su propio aviso.
  const ignored = request.ignored.filter(
    (words) =>
      !unknown.some((name) => name.includes(words)) &&
      // La tabla ya lo enseña.
      !/^(?:consumo|peso|potencia|precio|asiento|altura|par|autonomia)$/.test(
        words,
      ),
  );
  if (criteria.length && compared.length > 1)
    // Lo que se pregunta se contesta antes que las cifras.
    comparison.summary.splice(1, 0, chooseFor(criteria, compared));
  comparison.summary.splice(1, 0, ...explainDoubts(request));
  comparison.summary.push(
    ...explainLimits({ ...request, ignored }),
    ...new Set(notices),
  );
  if (distinct.length > MAX_COMPARED) {
    const left = distinct
      .slice(MAX_COMPARED)
      .map((bike) => `la ${fullName(bike)}`);
    comparison.summary.push(
      `Solo comparo ${MAX_COMPARED} motos a la vez: dejo fuera ${joinList(left)}.`,
    );
  }
  const [only] = distinct;
  if (only && distinct.length === 1)
    comparison.summary.push(
      bikes.length > 1
        ? `Has escrito la misma moto más de una vez: la ${fullName(only)} (${yearRange(only)}).`
        : 'Hacen falta al menos dos motos para comparar.',
    );
  return comparison;
}

const BETWEEN =
  /\b(?:(?:algo(?: intermedio)?|una(?: moto)?(?: intermedia)?|(?:que )?(?:este|quede|se situe)|moto|naked|trail|deportiva|custom|scooter) )entre ((?:la |una )?[^,.;|]*? y (?:la |una )?[^,.;|]*?)(?: en (?:potencia|cilindrada))?(?= *(?:$|[,.;|]|(?:para|que|pero)\b))/;

/** "Algo entre la MT-07 y la MT-09" no las compara: busca lo que hay en medio. */
const placeBetween = (text: string, catalog: IndexedBike[]) =>
  text.replace(BETWEEN, (all, names: string) => {
    const [low, high, ...others] = findMentions(names, catalog).bikes.sort(
      (a, b) => (a.specs.powerKw ?? 0) - (b.specs.powerKw ?? 0),
    );
    if (!low || !high || others.length) return all;
    return `${/\b(?:naked|trail|deportiva|custom|scooter)\b/.exec(all)?.[0] ?? 'algo'} mas potente que la ${normalize(fullName(low))} y menos potente que la ${normalize(fullName(high))}`;
  });

const WISH =
  /(?<!\bno )\b(?:quiero|busco|necesito|queremos|buscamos|necesitamos|quisiera)\b(?! (?:esa|una igual|otra igual))/;
/** Con estas palabras, la moto que se cita dice algo de la que se busca. */
const IS_ABOUT_WISH =
  /\b(?:quier[oe]|busco|necesito|queremos|buscamos|gust[a-z]*|encant[a-z]*|mola[n]?|interes[a-z]*|mir(?:o|ando)|vist[oa]s?|pens[a-z]*|pienso|entre|dud[a-z]*|prob[a-z]*|compr[a-z]*|pill[a-z]*|tengo|teni[a-z]*|tuve|tiene|vend[a-z]*|llev[a-z]* (?:una?|la|mi)|mi|mi[ao]|como|parecid[a-z]*|similar[a-z]*|alternativ[a-z]*|tipo|estilo|mas|menos|que la|no|ni|sin|vengo|paso de|dej[a-z]*|cambi[a-z]*|cual|que tal|mejor|ideal|recomi[a-z]*)\b/;

/** "Se me cayó una Pan European de 300 kilos, ahora quiero...": la moto de lo que se cuenta no es la que se busca. */
function withoutStory(text: string, catalog: IndexedBike[]): string {
  const clauses = text.split(/([,.;|])(?!\d)/);
  const wish = clauses.findIndex((clause) => WISH.test(clause));
  return clauses
    .map((clause, i) => {
      if (
        i >= wish ||
        IS_ABOUT_WISH.test(clause.replace(/ que (?:ya )?no [a-z]+/g, ''))
      )
        return clause;
      const model = findModel(clause, catalog);
      const [lead = ''] =
        /^(?:.*\S )?(?=(?:una?|la|las|el|dos)(?: |$))/.exec(
          model?.before ?? '',
        ) ?? [];
      return /^ *y /.test(lead) || lead.split(' ').length > 2 ? lead : clause;
    })
    .join('');
}

/** Donde se deja de contar y se pide: "..., quiero algo", "... pero busco una trail". */
const ASKS = new RegExp(
  `(?:(?:^|[,.;:|?]) ?|\\b(?:pero|y|asi que) )(?:(?:yo|ahora|ya|hoy|me|hay|que|una?|algun[ao]?) )*(?:quiero|busco|necesito|queremos|buscamos|necesitamos|gustaria|pillarme|algo|alternativas?|cojo|pillo|${TYPE})\\b`,
);
/** Lo que se dice de una moto para no comprarla, o de quién es. */
const DISMISSED =
  /\b(?:pero|fe[ao]|pareci[oa]|probe|probado|prestaron|alquile|queja|quejo|duele|accidente|burrada|arrepiento|no|ni|nada|locura|armario|jubilar|regal[a-z]*|ofrec[a-z]*|vende|deja|se (?:ha )?(?:quedo|pillado|comprado)|he (?:ido|hecho|llegado)|fue|sentir|muy|demasiado|mucho)\b/;
/** "Más ligera", "50 kilos menos": se mide con la que se ha citado. */
const RELATIVE_WISH =
  /(?<!\b(?:la|el|lo|las|los|que) )\b(?:mas|menos)\b(?! (?:de|que|no|como)\b| ?\d)/;
const ALIKE_WISH =
  /\b(?:parecid[ao]s?|similar(?:es)?|(?:del )?(?:mismo|ese) (?:estilo|rollo)|asi)\b(?! (?:a|de)\b)/;
/** De estas ya se ocupa la moto de referencia. */
const IS_OWN =
  /\b(?:tengo|tenia|tuve(?! un (?:accidente|susto|percance))|vengo de|vend[io]|paso de|cambi[a-z]*|dejo|robaron|robado)\b[^,.;|]*$|(?<!\b(?:volver|sentir|echo de menos)\b.*)\bmi $/;
/** Lo que no deja de contar aunque se diga hablando de otra moto. */
const OF_THE_RIDER =
  /\b(?:mido |mi )?1\.\d\d?\b|\ba-?[12]\b|\bno llego(?: bien)?(?: al suelo)?\b/g;

/** "Me regalan la Vespa pero quiero otra cosa" y "las Harley me parecen caras": tampoco se busca esa marca. */
function dismissBrand(text: string, brands: string[]): string {
  const [brand, ...others] = brands.toSorted(
    (a, b) => text.search(brandPattern(a)) - text.search(brandPattern(b)),
  );
  if (!brand) return text;
  const [cited = '', before = '', article = ''] =
    new RegExp(`^(.*?)\\b(las?|una) ${brandPattern(brand)}(?: \\d+)?`).exec(
      text,
    ) ?? [];
  const asks = ASKS.exec(text.slice(cited.length));
  if (!cited || !asks || IS_OWN.test(before)) return text;
  const start = cited.length + asks.index;
  const told = text.slice(0, start);
  const isRefused =
    article === 'las'
      ? /\b(?:car[ao]s|carisim[ao]s|fe[ao]s|pesad[ao]s|no me)\b/.test(told)
      : DISMISSED.test(told) && !/\bme (?:gust|encant|mol|flip)/.test(told);
  if (
    !isRefused ||
    ASKS.test(before) ||
    others.some((one) => new RegExp(brandPattern(one)).test(told))
  )
    return text;
  return `${before.slice(0, before.search(/[^,.;|]*$/))} ${others.length ? '' : `| que no sea ${normalize(brand)} `}| ${text.slice(start)}`;
}

/** Un nombre corriente, como "custom", solo es un modelo si va junto a la marca. */
const isNextToBrand = (
  text: string,
  { name, start, end }: ModelMatch,
  brands: string[],
) =>
  /\d|^[a-z ]{3,}$/.test(name) && !new RegExp(`^${TYPE}$`).test(name)
    ? true
    : brands.some(
        (brand) =>
          new RegExp(`${brandPattern(brand)} *$`).test(text.slice(0, start)) ||
          new RegExp(`^ *${brandPattern(brand)}`).test(text.slice(end)),
      );

/** "La Rocket 3 es una burrada, quiero una custom de 80 CV": la que se descarta no es la que se busca. */
function dismissStory(text: string, catalog: IndexedBike[]): string {
  const brands = findBrands(text, catalog);
  const nameless = brands.reduce(
    (rest, brand) =>
      rest.replace(new RegExp(brandPattern(brand), 'g'), (name) =>
        ' '.repeat(name.length),
      ),
    text,
  );
  const model =
    findModel(nameless, catalog) ??
    (brands.length
      ? findModel(nameless, catalog, { brands, isShort: true })
      : undefined);
  if (!model || !isNextToBrand(text, model, brands))
    return dismissBrand(text, brands);
  const asks = ASKS.exec(text.slice(model.end));
  if (!asks) return text;
  const start = model.end + asks.index;
  const wish = text.slice(start);
  // "Una custom de 125 cc" no pide la Custom 125 ni la 125 CC.
  const wished = findModel(nameless.slice(start), catalog);
  const [
    brand = findBrands(text.slice(model.end, model.end + 20), catalog)[0],
    before,
  ] = splitBrand(text.slice(0, model.start), catalog);
  if (
    IS_OWN.test(`${before.trimEnd()} `) ||
    /\b(?:no|ni|descart[oa]|aparte de|entre)\b[^,.;|]*$/.test(before) ||
    ANNOYS.test(text.slice(model.end)) ||
    !DISMISSED.test(text.slice(0, start)) ||
    ASKS.test(before.replace(/\bme gustaria volver\b/, '')) ||
    (wished && !new RegExp(`^(?:${TYPE}|\\d+ cc)\\b`).test(wished.name))
  )
    return text;
  const clause = before.search(/[^,.;|]*$/);
  const told = text.slice(clause, start);
  const name = `${brand ? `${normalize(brand)} ` : ''}${model.name}`;
  const kept = [
    before.slice(0, clause),
    ...(told.match(OF_THE_RIDER) ?? []).map((it) =>
      it
        .replace('mi ', 'mido ')
        .replace(/^no llego.*/, /\b1\.\d/.test(told) ? '' : 'asiento bajo'),
    ),
    ...findBrands(told, catalog)
      .map(normalize)
      .filter((one) =>
        /\b(?:no|ni|nada)\b[^,.;|]*$/.test(told.slice(0, told.indexOf(one))),
      )
      .map((one) => `no quiero ${one}`),
  ].join(' | ');
  if (ALIKE_WISH.test(wish))
    return `${kept} ${wish.replace(ALIKE_WISH, `parecida a la ${name}`)}`;
  if (RELATIVE_WISH.test(wish))
    return /\bme (?:gust|encant|mol|flip)[a-z]*\b/.test(told)
      ? `${kept} | como la ${name} pero ${wish}`
      : `${kept} | tengo una ${name} ${wish}`;
  // "La Z500 y la CB500 ya las he probado y no me dicen nada".
  const other = findModel(nameless.slice(model.end, start), catalog);
  return [
    kept,
    `no quiero la ${name}`,
    ...(other ? [`no quiero la ${other.name}`] : []),
    wish,
  ].join(' | ');
}

function respond(
  written: string,
  query: string,
  catalog: IndexedBike[],
): Answer {
  const text = dismissStory(
    joinExactName(placeBetween(written, catalog), catalog),
    catalog,
  );
  const comparison = tryCompare(text, catalog);
  if (comparison?.bikes.length) return comparison;
  const request = interpret(withoutStory(text, catalog), catalog);
  // "naked vs trail" compara tipos, no modelos: se responde como descripción.
  if (comparison?.summary.length && !request.criteria.length) return comparison;
  const recommendation = recommend(request, catalog);
  if (request.assumed)
    recommendation.summary.push(
      `Mido con la ${request.assumed}: si es de otros años, escribe el año.`,
    );
  if (recommendation.candidates.length)
    recommendation.summary.unshift(
      ...findUnused(query, request, recommendation.criteria, catalog),
    );
  return recommendation;
}

export function answer(query: string, catalog: IndexedBike[]): Answer {
  const original = normalize(query.slice(0, MAX_QUERY_LENGTH));
  const written = clarify(withoutNicknames(original));
  const told = tellSpec(withoutNicknames(original), catalog);
  if (told) return told;
  const { ignored, doubts } = interpret(
    joinExactName(written, catalog),
    catalog,
  );
  const { text, notices } = fixTypos(written, [...ignored, ...doubts], catalog);
  const result = respond(text, original, catalog);
  result.summary.push(...notices);
  return result;
}
