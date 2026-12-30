import { MAX_COMPARED } from '~/bike/versus';
import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { clarify } from './clarify';
import { answerMost, type Comparison, compare } from './compare';
import { anyLicence, type Criterion, popular } from './criteria';
import { interpret } from './interpret';
import { findMentions } from './mentions';
import {
  brandPattern,
  findBrands,
  generationsOf,
  joinExactName,
  modelKey,
} from './names';
import { REJECTION } from './reader';
import {
  chooseFor,
  explainDoubts,
  explainLimits,
  type Recommendation,
  recommend,
  withAllSales,
} from './recommend';
import { readReference } from './reference';
import { dismissStory } from './story';
import { tellSpec } from './tellSpec';
import { joinList, normalize } from './text';
import { fixTypos } from './typos';
import { explainUntold, findUnused } from './unused';
import { TYPE } from './vocabulary';

export const MAX_QUERY_LENGTH = 200;

/** Nombres de uso común que no coinciden con los del catálogo. */
const withoutNicknames = (text: string) =>
  text
    .replace(/\bgi?xx?er(?: r)?(?= ?\d)/g, 'gsxr')
    .replace(/(?<!\b(?:aprilia|symphony|sym) )\bsr[ -]?125\b/g, 'yamaha sr125')
    .replace(/\b(?:ninja )?zx[ -]?14 ?r?\b/g, 'zzr1400')
    .replace(/\bbiaj/g, 'viaj')
    // Abreviaturas habituales al escribir en el móvil.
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
    .replace(/\btrai\b/g, 'trail')
    .replace(
      /(?<=^|[,.;|] ?|\b(?:y|pero|aun|todavia) )ns (?=(?:si|que|q|cual)\b)/g,
      'no se ',
    )
    // "80 carretera 20 campo" y "50 50 ciudad y carretera".
    .replace(
      /\b[1-9]0 ((?:carretera|asfalto|ciudad|campo|autopista|autovia|pista|tierra|monte)s?,? (?:y )?)[1-9]0 (?=(?:carretera|asfalto|ciudad|campo|autopista|autovia|pista|tierra|monte)s?\b)|\b50 50\b(?! ?(?:cc|cv|kg|€|euros))/g,
      '$1',
    )
    .replace(/\bfuera del asfalto\b/g, 'por campo')
    .replace(/\bbara ta\b/g, 'barata')
    .replace(
      /\bcual (?:(?:de (?:las|estas) )?(?:dos|tres|cuatro) )?es (?:la )?(?:moto )?(?:que )?mas pesada\b(?: de (?:las|estas) (?:dos|tres|cuatro)\b)?/g,
      'cual pesa mas',
    )
    .replace(/\bdl\b(?! ?\d)/g, 'del')
    .replace(/\basta(?= \d)/g, 'hasta')
    .replace(/\b([1-9])oo\b/g, '$100')
    // La X puede formar parte del nombre de la moto: "CB 500 X de 2019", "NC 750 X usada 2018", "NC
    // 750 X con 58 CV".
    .replace(
      /(?<=\d[a-z]*) x (?!(?:a[12]?|al|ano|carnet|con|consumo|de|del|desde|en|entre|hasta|km|maximo|mid[eo]|minimo|para|por|tiene|unos|y)\b|[a-z]+ (?:(?:19|[2-9]\d)\d\d\b|\d+ ?(?:cv|kw|kg|km|kilos|euros|€)))(?=[a-z]+[ -]?\d)/g,
      ' vs ',
    )
    .replace(/(?<=[a-z]\d{3,4}r?)vs(?= )/g, ' vs')
    .replace(/\b(?:vu|b)sc/g, 'busc')
    .replace(/\b(?:honda )?scoopy(?: ?sh(?![a-z]))?/g, 'honda sh')
    // El "VS" de estos modelos no indica una comparativa.
    .replace(/\b(sym|xciting) vs (?=\d)/g, '$1 vs')
    .replace(/\b(gs|rt|xr)(?=\d{3,4}\b)/g, '$1 ')
    .replace(/\b(cf|qj) (?=moto)/g, '$1')
    // La GSA es la GS Adventure y no una GS con ABS.
    .replace(/\bgsa ?(\d{3,4})\b/g, '$1 gs adventure')
    .replace(
      /(?<=\b|\d)gs(?:a\b| a(?= *(?:$|[,.;|]|(?:vs|o|y|contra)\b)))/g,
      'gs adventure',
    )
    // Sin la marca y fuera de una comparación, son tipos de moto y no el modelo de Ducati.
    .replace(
      /(?<!\bducati )\bstreetfighters?\b(?!,? (?:pero )?(?:no )?(?:la )?v ?\d| ?(?:v|848|1098))(?<!\b(?:vs|contra|o|y) (?:la )?streetfighters?)(?! (?:vs|contra|o|y)\b)/g,
      'naked',
    )
    // Suzuki identifica el año con una letra y una cifra: la K6 es de 2006 y la L1, de 2011.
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
    // Se trata de la versión SE y no del pronombre: "Z900 SE o MT-09".
    .replace(
      /(?<=[a-z] ?\d{3}) se\b(?= *(?:$|[,;?]|(?:o|y|vs|contra)\b))/g,
      'se',
    )
    // Kawasaki denomina VN a casi todas las Vulcan.
    .replace(/\bvulcan (?=(?:750|800|900|1[567]00|2000)\b)/g, 'vn')
    .replace(/\bbusa\b/g, 'hayabusa')
    // La familia no es otra moto. En la Softail Standard y la Deluxe, en cambio, forma parte del
    // nombre.
    .replace(
      /\b(?:softail|dyna|sportster) (?=(?:fat (?:boy|bob)|breakout|street bob|low rider|wide glide|slim|iron|forty|nightster|night rod|heritage)\b)/g,
      '',
    )
    .replace(/\b(sprint|primavera) s ?(?=\d{3}\b)/g, '$1 ')
    .replace(
      /\b(?:bandit )?gsf ?(\d+)(?![\df])(?: ?n\b|( ?s)\b)?(?: bandit\b)?/g,
      (_, cc, half = '') => `bandit ${cc}${half}`,
    )
    .replace(/\btuono factory(?: v4)?\b/g, 'tuono v4 factory')
    // El texto incluye el nombre y también su código: "Fireblade CBR", "Vulcan VN900", "Forza
    // NSS350".
    .replace(
      /\b(?:fireblade (?=cbr)|gold ?wing (?=gl ?1800b)|vulcan (?=vn ?\d))/g,
      '',
    )
    .replace(/\b(cub|dax) (?:c|st) ?(?=125\b)/g, '$1 ')
    .replace(
      /\b(forza|xmax|tmax|burgman) (?:nss|yp|xp|uh|an) ?(?=\d{3}\b)/g,
      '$1 ',
    )
    .replace(
      /(?<=\b(?:vs|contra|o|u) (?:la |una )?)883\b(?! ?(?:cc|kg|€|euros?|iron))|(?<=^|[,.;|] ?)883\b(?= (?:vs|contra|o|u)\b)/g,
      'harley 883',
    )
    .replace(/\bzx[ -]?4 ?rr\b/g, 'zx-4r')
    .replace(/\btriumf\b/g, 'triumph')
    .replace(/\bmulti(?= ?(?:v ?\d|(?:950|1[012]\d0)\b))/g, 'multistrada')
    .replace(/\bsas\b/g, 'super adventure s')
    .replace(/(?<=\bv-?strom \d+) dl\b/g, '')
    // En la ADV350 de Honda, ese es el nombre real.
    .replace(/(?<=\b(?:ktm|gs|\d{3,4}) ?)adv\b/g, 'adventure')
    .replace(/(?<=\b(?:fazer(?: 600)?|fz6)) s2\b/g, '')
    .replace(/\bfazer(?: 600)?(?= fz[168]\b)|(?<=\bfz6 )600 (?=fazer)/g, '')
    .replace(/\b(?:v-?strom )?dl ?(?=\d)/g, 'v-strom ')
    .replace(/\b(525|625|900) ?dsx\b/g, 'ds$1x');

export type Answer = Recommendation | Comparison;

/** En "CBR600F vs GSX-R 750 de los 90" se elige la generación de esa época, si existe. */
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

/** En "Tenía una Hornet y ahora dudo entre...", la moto anterior no se compara. */
const FORMER_BIKE =
  /\b(?:tengo|tenia|tuve|vend[io]|vengo de|llevo|he tenido) (?:una?|la|mi) (?!duda)[^.;|]*?(?:[,.]| y| pero)(?= (?:(?:ahora|dudo|estoy|quiero|busco|no se)\b|(?:una|de) \d{2,4}(?: ?cc)?(?= *(?:$|[,.;|]|(?:para|que|con|y)\b))))/;

/** Una moto que ya no se tiene no se incluye nunca en la comparativa. */
const SOLD_BIKE =
  /\b(?:tuve|tenia|vend[io]|he tenido) (?:una?|la|mi) (?:(?! (?:y|pero|para|que|por|vs|contra)\b)[^,.;|])*/;

/** En "Cambio mi ER-6N por una MT-09 o una Z900", la moto que se entrega tampoco se compara. */
const TRADED_BIKE =
  /\b(?:cambi(?:o|ar)|entreg(?:o|ar)|vend(?:o|er)) (?:la|mi) (?:(?! (?:vs|contra|o)\b)[^,.;|])*? (?:por|y (?:me )?(?:llevo|compro|pillo)) (?=[^.;|]* (?:o|u|vs) )/;

const ITS_YEARS = /\b(?:19|20)\d\d o (?:del? )?(?:19|20)\d\d\b/;

const OWNED = /\b(?:tengo|tenia|tuve|vend[io]|vengo de|llevo) (?:una?|la|mi)\b/;

/** En "Una café racer o scrambler" se citan tipos, aunque haya modelos con ese nombre. */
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
  // La marca que se rechaza no completa el nombre de ninguna moto: "custom que no sea Harley".
  const rejection = (brand: string) =>
    new RegExp(
      `\\bque no sean? (?:una? )?${brandPattern(brand)}(?= *(?:$|[,.;|]|(?:porque|pq|q|que)\\b))`,
    );
  const rejected = findBrands(current, catalog).filter((brand) =>
    rejection(brand).test(current),
  );
  const cited = rejected.reduce(
    (rest, brand) => rest.replace(rejection(brand), '|'),
    current.replace(FORMER_BIKE, '|'),
  );
  const read = (words: string) =>
    findMentions(
      isAsked || isVersus ? words : words.replace(NAMED_LIKE_A_TYPE, '|'),
      catalog,
    );
  let mentions = read(cited.replace(TRADED_BIKE, '|'));
  // En "Cambio mi MT-07 por una Z900 o no" solo hay una moto nueva, por lo que se compara con la
  // actual.
  if (mentions.bikes.length < 2) mentions = read(cited);
  // En "Tengo una MT-07 y quiero compararla con la Z900" sí se incluye la moto actual.
  if (
    mentions.bikes.length === 1 &&
    (isAsked || /\bdudo si (?:pasar|cambiar|ir)/.test(text))
  )
    mentions = findMentions(current, catalog);
  // "Suzuki trail 650 o 1000" indica dos cilindradas y no dos modelos.
  if (!isAsked && !isVersus && CHOICE_OF_SIZES.test(text)) return undefined;
  const { bikes, notices, unknown, rest } = mentions;
  const isComparison =
    bikes.length > 1 ||
    isVersus ||
    ((isAsked || / o /.test(text)) && bikes.length > 0 && unknown.length > 0);
  if (!isComparison) return undefined;
  // "Tengo una CB500, de 2018" y "MT-07 de 2018 o 2019" citan una sola moto.
  if (
    !isAsked &&
    !isVersus &&
    (OWNED.test(text)
      ? new Set(bikes.map(modelKey)).size === 1
      : new Set(bikes).size === 1 && ITS_YEARS.test(text))
  )
    return undefined;
  // "Más potente que la Z900 y más barata que la Super Duke" no pide compararlas.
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
  // Con el carnet A se puede llevar cualquier moto, por lo que no sirve para decidir entre ellas.
  const criteria = request.criteria.filter((it) => it !== anyLicence);
  const period = criteria.find(({ isPeriod }) => isPeriod);
  const distinct = [
    ...new Set(
      bikes.map((bike, i) =>
        // En "R1 de 2004 vs Z900 nueva", la moto que indica su año ya está elegida.
        mentions.years[i] ? bike : fromPeriod(bike, period, catalog),
      ),
    ),
  ];
  const compared = distinct.slice(0, MAX_COMPARED);
  const comparison = compare(compared);
  // Los nombres que no se encuentran ya tienen su propio aviso.
  const ignored = request.ignored.filter(
    (words) =>
      !unknown.some((name) => name.includes(words)) &&
      // La tabla ya muestra este dato.
      !/^(?:consumo|peso|potencia|precio|asiento|altura|par|autonomia)$/.test(
        words,
      ),
  );
  if (criteria.length && compared.length > 1) {
    // La pregunta se contesta antes de mostrar las cifras.
    const { verdict, details } = chooseFor(
      criteria,
      // Entre dos generaciones del mismo modelo, cada una se valora con sus propias
      // matriculaciones.
      criteria.includes(popular) &&
        !period &&
        new Set(compared.map(modelKey)).size === compared.length
        ? withAllSales(compared, catalog)
        : compared,
    );
    if (verdict) comparison.verdict.unshift(verdict);
    comparison.summary.unshift(...[verdict, details].filter(Boolean));
  }
  const most = answerMost(text, compared);
  comparison.verdict.unshift(...most);
  comparison.summary.unshift(...most);
  comparison.summary.unshift(...explainDoubts(request));
  const unwanted = compared.filter(({ brand }) => rejected.includes(brand));
  if (unwanted.length)
    comparison.summary.unshift(
      `Has escrito que no sea ${joinList(rejected)}, pero la comparativa incluye ${joinList(unwanted.map((bike) => `la ${fullName(bike)}`))} porque ${unwanted.length > 1 ? 'aparecen' : 'aparece'} en tu búsqueda.`,
    );
  comparison.summary.push(
    ...explainLimits({ ...request, ignored }),
    ...new Set(notices),
  );
  if (distinct.length > MAX_COMPARED) {
    const left = distinct
      .slice(MAX_COMPARED)
      .map((bike) => `la ${fullName(bike)}`);
    comparison.summary.push(
      `Se pueden comparar hasta ${MAX_COMPARED} motos a la vez, así que ${left.length > 1 ? 'quedan' : 'queda'} fuera ${joinList(left)}.`,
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

/** "Algo entre la MT-07 y la MT-09" no pide compararlas, sino una moto intermedia. */
const placeBetween = (text: string, catalog: IndexedBike[]) =>
  text.replace(BETWEEN, (all, names: string) => {
    const [low, high, ...others] = findMentions(names, catalog).bikes.sort(
      (a, b) => (a.specs.powerKw ?? 0) - (b.specs.powerKw ?? 0),
    );
    if (!low || !high || others.length) return all;
    return `${/\b(?:naked|trail|deportiva|custom|scooter)\b/.exec(all)?.[0] ?? 'algo'} mas potente que la ${normalize(fullName(low))} y menos potente que la ${normalize(fullName(high))}`;
  });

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
  const request = interpret(text, catalog);
  // "naked vs trail" compara tipos y no modelos, por lo que se responde como una descripción.
  if (comparison?.summary.length && !request.criteria.length) return comparison;
  const recommendation = recommend(request, catalog);
  if (request.assumed)
    recommendation.summary.push(
      `Se ha tomado como referencia la ${request.assumed}. Si es de otros años, escribe el año.`,
    );
  recommendation.summary.push(...explainUntold(query, request));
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

/**
 * La primera respuesta es la más lenta, porque el navegador compila unas mil reglas. Chrome compila
 * cada una dos veces, salvo si el primer texto tiene 1000 caracteres o más
 * (`kTierUpForSubjectLengthValue`, en `js-regexp.h` de V8). Por eso, al cargar el módulo se responde
 * a uno sin significado.
 */
const LONG = normalize('_'.repeat(1000));
respond(clarify(withoutNicknames(LONG)), LONG, []);
