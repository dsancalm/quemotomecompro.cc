import { MAX_COMPARED } from '~/bike/versus';
import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { THIS_YEAR } from './bikes';
import { isFiller } from './filler';
import {
  brandPattern,
  findBrands,
  findModel,
  generationsOf,
  isModelWord,
  missingVersion,
  modelKey,
  withoutBrand,
} from './names';
import { isRejected, isRejectedAfter, limited, YEAR } from './reader';
import { atoms, joinList, normalize } from './text';

interface Mentions {
  /** Motos citadas, en el orden del texto y con repeticiones. */
  bikes: IndexedBike[];
  /** Año que se indica para cada una. */
  years: (number | undefined)[];
  /** Suposiciones y nombres no encontrados que se comunican en los avisos. */
  notices: string[];
  /** Nombres que no están en el catálogo. */
  unknown: string[];
  /** Motos que comparten nombre con otras, como "la Z125". */
  ambiguous: string[];
  /** Texto que no corresponde al nombre de ninguna moto. */
  rest: string[];
  /** Última moto citada, necesaria para entender "la de 2025". */
  last?: string;
  /** La última moto que se ha leído es una que no se quiere. */
  isRejecting?: boolean;
}

const noMentions = (): Mentions => ({
  bikes: [],
  years: [],
  notices: [],
  unknown: [],
  ambiguous: [],
  rest: [],
});

const SIDES = /\b(?:vs|versus|contra|frente al?)\b\.?/;
// "Y-AMT" y "E-1" forman parte de un nombre, igual que la barra de "SR/F".
const PARTS =
  /((?<!-)\b(?:con|y|e|o|u)\b(?!-| *$)|[,;&+]| [-/] |(?= (?:pero|(?<!\bno )(?:tengo|tenia|tuve|vengo|viene)|para|no me gustan? (?:nada )?(?!(?:nada|del|mucho|tanto|por|porque|y|pero)\b)[a-z]+|(?<!\bno )me gusta[ns]?)\b))/;
const UNIT =
  '(?:€|(?:cv|kw|kg|cm(?: de asiento)?|mm|km/h|km(?: de autonomia| sin repostar)?|caballos|kilos|litros(?: de deposito)?|euros)\\b)';
/** Peticiones que acompañan a la comparación y que no forman parte de ningún nombre. */
const MEASURES = new RegExp(
  [
    `\\bentre (?:(?:el|los) )?${YEAR} y (?:(?:el|los) )?${YEAR}\\b|\\bdel? ${YEAR} al? ${YEAR}\\b|\\b${YEAR}-${YEAR}\\b`,
    `(?:\\b(?:entre|de) (?!${YEAR} )\\d[\\d.]*(?: ?(?:cc|${UNIT}))? (?:y|a) |\\b\\d+-)\\d[\\d.]* ?(?:cc\\b|${UNIT})`,
    '\\b(?:desde|hasta|(?:mas|menos) de|maximo|minimo) \\d+ ?cc\\b|\\bentre \\d{3,4} y \\d{3,4}\\b',
    `(?:\\b(?:deposito|autonomia|asiento|sillin|pese|haga) (?:de |a )?)?${limited(`\\b\\d+(?:\\.\\d+)? ?${UNIT}`)}`,
    // "Más ligera que la Z900 y de 500 cc".
    '(?<=(?: y|,) )de \\d+ ?cc\\b',
    '(?:\\b(?:no|limitables?) (?:[a-z]+ ){0,4})?\\ba[12]\\b',
  ].join('|'),
  'g',
);
const LOOKS_LIKE_YEAR = /^(?:19|20)\d\d$/;

/**
 * Si el número que acompaña al nombre no es de ese modelo ni su cilindrada, se trata de otra moto.
 */
function hasNumber(bike: IndexedBike, number: string): boolean {
  const parts = atoms(bike.model);
  const { displacementCc } = bike.specs;
  if (parts.includes(number) || displacementCc === Number(number)) return true;
  return (
    displacementCc !== undefined &&
    !LOOKS_LIKE_YEAR.test(number) &&
    !parts.some((part) => /^\d{3,}$/.test(part)) &&
    Math.abs(displacementCc - Number(number)) <= Number(number) * 0.05
  );
}

/** Busca el modelo citado. Si se indica la marca, solo se busca entre sus modelos. */
function findCited(text: string, catalog: IndexedBike[], isLeftover: boolean) {
  const position = (name: string) => text.search(brandPattern(name));
  const [brand] = findBrands(text, catalog).sort(
    (a, b) => position(a) - position(b),
  );
  return brand
    ? findModel(withoutBrand(text, brand), catalog, {
        brands: [brand],
        numbers: true,
      })
    : findModel(text, catalog, { isLeftover });
}

const NUMBER_INSIDE = /\b([a-z]+\d*) (\d{3,4}) ([a-z]{3,})\b/;
// Por encima de 2600 se trata de un precio.
const NUMBER_BEFORE = /(?: |^)(\d{3}|1\d{3}|2[0-5]\d\d)$/;
const NUMBER_AFTER =
  /^(?:\| )?(?:(?:del?|ano) )*(\d{3}|1\d{3}|2[0-5]\d\d)(?![\w.])|^(\d\d?)$/;

/** Añade a `found` las motos citadas en `text`, de izquierda a derecha. */
function readMentions(
  text: string,
  catalog: IndexedBike[],
  found: Mentions,
  isLeftover = false,
): void {
  // En "¿La NMAX gasta menos que la PCX?", tres letras precedidas del artículo ya son un nombre.
  if (/\bque la (?:sh|[a-z]{3})\b *[?]? *$/.test(text)) isLeftover = false;
  // En "RSV4 1100 Factory", la cifra divide el nombre en dos, salvo que forme parte de él, como en
  // la Tiger 850 Sport.
  const [inside, first, , last] = NUMBER_INSIDE.exec(text) ?? [];
  const written = findCited(text, catalog, isLeftover);
  const whole =
    inside === undefined || written?.name.includes(inside)
      ? undefined
      : findCited(text.replace(NUMBER_INSIDE, '$1 $3 $2'), catalog, isLeftover);
  const match = whole?.name.includes(`${first} ${last}`) ? whole : written;
  if (!match) {
    found.rest.push(text);
    return;
  }
  let { bikes } = match;
  let year: number | undefined;
  /** El número que sigue al nombre forma parte de él o indica el año. */
  const narrow = (number: string) => {
    const same = bikes.filter((bike) => hasNumber(bike, number));
    if (!same.length && LOOKS_LIKE_YEAR.test(number)) year = Number(number);
    else bikes = same;
    return '|';
  };
  const before = match.before.replace(NUMBER_BEFORE, (_, number) =>
    narrow(number),
  );
  const readNumber = (rest: string) =>
    rest.replace(NUMBER_AFTER, (all, number, short) => {
      // En "Tracer 9 790 Duke", la cifra corresponde a la moto siguiente.
      const next = /^\d{3,4} [a-z]/.test(rest)
        ? findModel(rest, catalog, { isLeftover: true })
        : undefined;
      if (
        next?.isExact &&
        next.name.startsWith(`${number} `) &&
        !bikes.some((bike) => hasNumber(bike, number))
      )
        return all;
      return narrow(number ?? short);
    });
  // En "Shadow VT600", el código indica de qué moto de la familia se trata.
  const readCode = (rest: string) =>
    rest.replace(/^[a-z]{1,4}\d{3,4}[a-z\d]*(?:-[a-z]+)?/, (code) => {
      // La "a" final suele indicar que lleva ABS.
      const squashed = atoms(code)
        .join('')
        .replace(/(\d[a-z]*)a$/, '$1');
      const same = bikes.filter(({ model }) =>
        new RegExp(`${squashed}(?!\\d)`).test(atoms(model).join('')),
      );
      if (!same.length || /\d/.test(match.name)) return code;
      bikes = same;
      return '|';
    });
  // Pueden ser dos cifras: "hornet 600 2005".
  const after = readNumber(readNumber(readCode(match.after)));

  readMentions(before, catalog, found, true);
  const [likeliest] = bikes;
  const lead = before.replace(/ ?\|$/, '');
  // La moto que no se quiere no se incluye en la comparativa, ni tampoco las de la misma lista.
  found.isRejecting =
    isRejected(lead) ||
    Boolean(found.isRejecting && /^(?:las?|una?)?$/.test(lead.trim()));
  const isWanted = !found.isRejecting && !isRejectedAfter(after);
  if (likeliest && isWanted) {
    found.last = `${normalize(likeliest.brand)} ${match.name}`;
    const bike = chooseGeneration(likeliest, bikes, year);
    found.bikes.push(bike);
    found.years.push(year);
    const name = `la ${fullName(bike)}`;
    const version = missingVersion(match);
    if (version)
      found.notices.push(
        `El catálogo no incluye la versión ${version.toUpperCase()}. En su lugar se usa ${name}.`,
      );
    // No se puede indicar que se usa una moto que se ha dejado fuera.
    const isUsed = new Set(found.bikes).size <= MAX_COMPARED;
    if (isUsed && year && !isFrom(bike, year))
      found.notices.push(
        `El catálogo no incluye ${name} de ${year}. En su lugar se usa la de ${yearRange(bike)}.`,
      );
    if (
      isUsed &&
      (hasNamesake(bike, bikes) ||
        (!(match.isExact && modelKey(bike) === modelKey(likeliest)) &&
          bikes.some((other) => modelKey(other) !== modelKey(bike))))
    )
      found.ambiguous.push(name);
    else if (
      isUsed &&
      !year &&
      bikes.some(({ yearTo }) => yearTo > bike.yearTo + 5)
    )
      found.notices.push(
        `Se usa ${name} de ${yearRange(bike)}, aunque hay versiones más recientes. Escribe el nombre completo para elegir otra.`,
      );
  } else if (!likeliest) found.unknown.push(clean(text));
  readMentions(after, catalog, found, true);
}

/**
 * Otra marca vende más unidades de una moto con un nombre parecido: la Dominator es una Norton,
 * pero también la Honda NX650.
 */
const hasNamesake = (bike: IndexedBike, bikes: IndexedBike[]) =>
  bikes.some(
    ({ brand, registrations = 0 }) =>
      brand !== bike.brand && registrations > (bike.registrations ?? 0),
  );

const isFrom = ({ yearFrom, yearTo }: IndexedBike, year: number) =>
  yearFrom <= year && year <= yearTo;

const yearsAway = ({ yearFrom, yearTo }: IndexedBike, year: number) =>
  Math.max(yearFrom - year, year - yearTo, 0);

const closestTo = (year: number, bikes: IndexedBike[]) =>
  bikes.reduce((best, bike) =>
    yearsAway(bike, year) < yearsAway(best, year) ? bike : best,
  );

/**
 * Generación del año solicitado o la más cercana. Si no se indica el año, la última del modelo más
 * probable.
 */
function chooseGeneration(
  likeliest: IndexedBike,
  bikes: IndexedBike[],
  year: number | undefined,
): IndexedBike {
  if (year) {
    const inYear = bikes.find((bike) => isFrom(bike, year));
    return inYear ?? closestTo(year, generationsOf(likeliest, bikes));
  }
  // Una generación con cuatro matriculaciones aisladas suele deberse a un error de fechas.
  const minimum = (likeliest.registrations ?? 0) * 0.05;
  const latest = generationsOf(likeliest, bikes).find(
    ({ registrations = 0 }) => registrations >= minimum,
  );
  return latest ?? likeliest;
}

/** En "CBR600RR o R6 de 2006", el año final se aplica a todas. */
function shareYear(found: Mentions, catalog: IndexedBike[]): void {
  const year = found.years.at(-1);
  if (!year || found.years.filter(Boolean).length > 1) return;
  const dated = found.bikes.at(-1);
  found.bikes = found.bikes.map((bike) => {
    if (dated && modelKey(bike) === modelKey(dated)) return bike;
    const closest = closestTo(year, generationsOf(bike, catalog));
    if (!isFrom(closest, year))
      found.notices.push(
        `El catálogo no incluye la ${fullName(closest)} de ${year}. En su lugar se usa la de ${yearRange(closest)}.`,
      );
    return closest;
  });
}

/**
 * En "F 800 GS vs Tiger 800" no se indica el año, por lo que se comparan las que se vendieron en la
 * misma época.
 */
function shareTime(found: Mentions, catalog: IndexedBike[]): void {
  if (found.years.some(Boolean)) return;
  for (const [i, bike] of found.bikes.entries()) {
    const others = found.bikes.filter((_, j) => j !== i);
    // Una diferencia de uno o dos años no implica que sean de otra época.
    const isOfSameTime = (one: IndexedBike, margin: number) =>
      others.every(
        (other) =>
          one.yearFrom <= other.yearTo + margin &&
          other.yearFrom <= one.yearTo + margin,
      );
    if (isOfSameTime(bike, 5)) continue;
    found.bikes[i] =
      generationsOf(bike, catalog).find(
        (one) =>
          !others.includes(one) &&
          (one.registrations ?? 0) >= (bike.registrations ?? 0) / 2 &&
          isOfSameTime(one, 0),
      ) ?? bike;
  }
}

const clean = (text: string) =>
  (text.match(/[a-z\d/.-]+/g) ?? [])
    .filter((word) => !isFiller(word))
    .join(' ');

/** "La Z900 de 2018 con la de 2025" y "Z900 2018 vs 2025". */
const SAME_IN_OTHER_YEAR =
  /^ *(la |una )?(?:del? )?(?:ano )?((?:19|20)\d\d) *$/;

/** En "Duke 125 o 390", "MT-07 o la 09" y "CB500F o X", la segunda toma el nombre de la primera. */
const SHORT_FOR_ANOTHER =
  /^ *(?:la |una |de )*(\d{1,4}|\d{3,4} (?:rr?|sp?|gt|x|f)|v[24]|[b-df-hj-np-tv-xz][a-z]?)(?= *$| (?:para|con|que|de|me|en|cual)\b)/;

/** Completa el nombre del fragmento si así corresponde a otra moto del catálogo. */
function spellOut(
  part: string,
  last: string | undefined,
  catalog: IndexedBike[],
): string {
  const [, short] = SHORT_FOR_ANOTHER.exec(part) ?? [];
  if (!last || !short) return part;
  const sameKind = /^v\d/.test(short)
    ? /v\d+$/
    : /\d/.test(short)
      ? /\d+(?=[^\d]*$)/
      : /[a-z]+$/;
  for (const name of [
    last.replace(sameKind, short),
    // La Monster 937 se denomina solo "Monster", por lo que el número va aparte.
    last.replace(sameKind, ` ${short}`),
    `${last} ${short}`,
  ]) {
    const trial = noMentions();
    readMentions(name, catalog, trial);
    if (
      name !== last &&
      trial.bikes.length === 1 &&
      !/[a-z\d]/.test(trial.rest.join())
    )
      return part.replace(SHORT_FOR_ANOTHER, name);
  }
  return part;
}

const MISSING_MODEL =
  /^[| ]*(?:(?:la|una?) )?[| ]*(?!(?:de|del|con|por|para|hasta|desde|menos|mas|entre|usada|nueva|naked|trail|custom|scooter|deportiva)\b)[a-z]{3,} \d{2,4} *$/;

export function findMentions(text: string, catalog: IndexedBike[]): Mentions {
  const found = noMentions();
  const names = text
    // En "Z900, de 2019", el año corresponde a la moto ya citada. En "R1 de 1998, de 2004", a otra.
    .replace(/(?<![12]\d{3}) ?, ?(?=de (?:19|20)\d\d\b)/g, ' ')
    .replace(/\b(?:compar[a-z]*|diferencias?)\b/g, '|')
    .replace(MEASURES, (words) => {
      found.rest.push(words);
      return '|';
    })
    .replace(/(\d) ?cc\b/g, '$1')
    // "R1 de 20 años vs R6 de 20 años".
    .replace(
      /(?<!\b(?:hombre|mujer|(?:hij|niet|sobrin|herman|prim|novi|chic)[oa]|persona|soy|muy|ti[oa]|alguien|senora?) )\b([a-z\d-]+) de (?:unos )?(\d\d?) anos\b(?! de\b)/g,
      (all, word: string, age: string) =>
        !/^(?:a[12]?|b|am)$/.test(word) &&
        (/^[a-z-]*\d+[a-z]*$/.test(word) || isModelWord(word, catalog))
          ? `${word} de ${THIS_YEAR - Number(age)}`
          : all,
    );
  for (const side of names.split(SIDES)) {
    const known = found.bikes.length + found.unknown.length;
    // `split` intercala los separadores: fragmento, separador, fragmento...
    const parts = side.split(PARTS);
    for (let i = 0; i < parts.length; i += 2) {
      const [separator = '', part = ''] = [parts[i - 1], parts[i]];
      const [, article, year] = SAME_IN_OTHER_YEAR.exec(part) ?? [];
      const isSame = year && found.last && (article || part === side);
      const previous = found.rest.length - 1;
      readMentions(
        isSame ? `${found.last} ${year}` : spellOut(part, found.last, catalog),
        catalog,
        found,
      );
      // En "La Kymco Downtown 350", la cifra pertenece a una moto que no está en el catálogo y no
      // se pide.
      const [brand] = findBrands(part, catalog);
      if (
        brand &&
        found.rest.at(-1) === part &&
        MISSING_MODEL.test(withoutBrand(part, brand))
      ) {
        found.rest.pop();
        found.unknown.push(clean(part));
        continue;
      }
      // Un fragmento sin motos continúa el anterior: "para ir con mi mujer".
      if (
        i > 0 &&
        found.rest.at(-1) === part &&
        found.rest.length === previous + 2
      )
        found.rest.splice(
          previous,
          2,
          [found.rest[previous], separator, part.trim()].join(' '),
        );
    }
    const isUnknown = found.bikes.length + found.unknown.length === known;
    if (isUnknown && !isFiller(side)) found.unknown.push(clean(side));
  }
  shareYear(found, catalog);
  shareTime(found, catalog);
  const ambiguous = [...new Set(found.ambiguous)];
  if (ambiguous.length)
    found.notices.push(
      `Hay varios modelos con ${ambiguous.length > 1 ? 'esos nombres' : 'ese nombre'}. Se ${ambiguous.length > 1 ? 'usan' : 'usa'} ${joinList(ambiguous)}. Escribe el nombre completo para elegir otro.`,
    );
  if (found.unknown.length)
    found.notices.push(...explainUnknown(found.unknown, catalog));
  return found;
}

function explainUnknown(unknown: string[], catalog: IndexedBike[]): string[] {
  const brands: string[] = [];
  const names: string[] = [];
  for (const name of unknown) {
    const [brand] = findBrands(name, catalog);
    if (brand && isFiller(withoutBrand(name, brand))) brands.push(brand);
    else names.push(`«${name}»`);
  }
  return [
    ...(brands.length
      ? [
          `De ${joinList(brands)} solo se ha indicado la marca. Para comparar hace falta también el modelo.`,
        ]
      : []),
    ...(names.length
      ? [
          `No se ha encontrado ${joinList(names, 'ni')} en el catálogo. Revisa el nombre o escribe también la marca.`,
        ]
      : []),
  ];
}
