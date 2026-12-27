import type { IndexedBike } from '~/catalog/schema';
import { demandFor, THIS_YEAR } from './bikes';
import { isFiller } from './filler';
import { atoms, normalize } from './text';

interface Name {
  text: string;
  /** Posiciones de `text` donde empieza o acaba un átomo. */
  edges: Set<number>;
}

const nameCache = new WeakMap<IndexedBike, Name>();

function nameOf(bike: IndexedBike): Name {
  const cached = nameCache.get(bike);
  if (cached) return cached;
  let text = '';
  const edges = new Set([0]);
  for (const atom of atoms(bike.model)) {
    text += atom;
    edges.add(text.length);
  }
  const name = { text, edges };
  nameCache.set(bike, name);
  return name;
}

/** Una "a" final suele indicar ABS: la CB650RA es una CB650R. */
const withoutAbs = (name: string) => name.replace(/(\d[a-z]*)a$/, '$1');

/** "V-Strom 800DE" y "Z900SE": si no está esa versión, vale el modelo. */
const withoutVersion = (name: string) =>
  name.replace(/(\d{3,})(?:de|se|xt)$/, '$1');

const joined = (words: string[]) => atoms(words.join('')).join('');

/** Las formas de leer un nombre: tal cual, sin el ABS y, para "duke 890 r" y "hornet cb1000", con la cifra o el código delante. */
function spellings(words: string[]): string[] {
  const name = joined(words);
  const [first = '', number = '', ...others] = words;
  const code = words.at(-1) ?? '';
  return [
    ...new Set([name, withoutAbs(name), withoutVersion(name)]),
    ...(words.length === 1
      ? [name.replace(/^([a-z]{2,})(\d{3,4})$/, '$2$1')]
      : []),
    ...(/^\d{3,}$/.test(number) ? [joined([number, first, ...others])] : []),
    ...(words.length > 1 && /^[a-z]{1,4}\d{3,4}[a-z]*$/.test(code)
      ? [joined([code, ...words.slice(0, -1)])]
      : []),
  ];
}

/** Se llama justo así, sin nada más. Nadie escribe el "YZF" de la R1. */
const isNamed = (bike: IndexedBike, wanted: string) =>
  [wanted, `yzf${wanted}`].includes(nameOf(bike).text);

/** Añade un apellido a lo escrito: la R1M para "r1", la GS Adventure para "gs". */
const isVariant = (bike: IndexedBike, wanted: string) =>
  !/^\d+$/.test(wanted) &&
  nameOf(bike).text.includes(wanted) &&
  /^[a-z]+$/.test(nameOf(bike).text.split(wanted).at(-1) ?? '');

/**
 * Lo probable que es que se refieran a esta. Llamarse justo así pesa, pero no
 * basta: "multistrada" es la V4 y no la de 2013 con 6 matriculaciones.
 */
function likelihood(bike: IndexedBike, wanted: string): number {
  const demand = demandFor(bike);
  // Lo que ya no se vende desde hace mucho no tapa a las actuales: "tiger 900".
  if (isNamed(bike, wanted))
    return bike.yearTo > THIS_YEAR - 20 ? demand * 20 : demand;
  return isVariant(bike, wanted) ? demand / 30 : demand;
}

/** "125" o "400" sueltos son una cilindrada; "916" o "748", un modelo. */
const isRound = (number: string) => Number(number) % 5 === 0;

/** Compara sin espacios ni guiones, pero sin partir números: "z90" no es la Z900. */
function matches(bike: IndexedBike, wanted: string): boolean {
  const { text, edges } = nameOf(bike);
  for (
    let start = text.indexOf(wanted);
    start >= 0;
    start = text.indexOf(wanted, start + 1)
  )
    if (edges.has(start) && edges.has(start + wanted.length)) return true;
  return false;
}

/** Marcas que casi nadie escribe enteras. */
const SHORT_BRANDS = ['harley', 'guzzi', 'enfield', 'morini', 'agusta'];

/** La marca entera o su forma corta. */
export function brandPattern(brand: string): string {
  const parts = atoms(brand);
  const short = parts.filter((part) => SHORT_BRANDS.includes(part));
  return `\\b(?:${[parts.join('[ -]?'), ...short].join('|')})\\b`;
}

/** También cuenta la marca que va dentro del modelo: "Piaggio Vespa Primavera" es una Vespa. */
export function isOfBrands(brands: string[]): (bike: IndexedBike) => boolean {
  const prefixes = brands.map((brand) => atoms(brand).join(''));
  return (bike) => {
    const { text, edges } = nameOf(bike);
    return (
      brands.includes(bike.brand) ||
      prefixes.some((name) => text.startsWith(name) && edges.has(name.length))
    );
  };
}

interface CatalogNames {
  brands: [brand: string, pattern: RegExp][];
  /** Las palabras sueltas de los modelos. */
  words: Set<string>;
  /** Todos los modelos seguidos: descarta de una vez lo que no está en ninguno. */
  models: string;
  /** Las marcas, sin espacios ni guiones. */
  brandWords: Set<string>;
}

const catalogNames = new WeakMap<IndexedBike[], CatalogNames>();
const modelTexts = new WeakMap<IndexedBike, string>();

/** Limpiar un nombre cuesta, y al comparar se miran todos varias veces. */
function modelTextOf(bike: IndexedBike): string {
  const text = modelTexts.get(bike) ?? normalize(bike.model);
  modelTexts.set(bike, text);
  return text;
}

function namesIn(catalog: IndexedBike[]): CatalogNames {
  const cached = catalogNames.get(catalog);
  if (cached) return cached;
  const brands = [...new Set(catalog.map(({ brand }) => brand))];
  const models = new Set(catalog.map((bike) => nameOf(bike).text));
  const result: CatalogNames = {
    brands: brands.map((brand) => [brand, new RegExp(brandPattern(brand))]),
    brandWords: new Set(brands.map((brand) => atoms(brand).join(''))),
    words: new Set(catalog.flatMap(({ model }) => atoms(model))),
    models: [...models].join(' '),
  };
  catalogNames.set(catalog, result);
  return result;
}

export const isModelWord = (word: string, catalog: IndexedBike[]) =>
  namesIn(catalog).words.has(word);

export const brandsIn = (catalog: IndexedBike[]) =>
  namesIn(catalog).brands.map(([brand]) => brand);

export function findBrands(text: string, catalog: IndexedBike[]): string[] {
  const found = namesIn(catalog).brands.filter(([, pattern]) =>
    pattern.test(text),
  );
  const brands = found.map(([brand]) => brand);
  if (brands.length < 2) return brands;
  // "Mash X-Ride" y "Harley-Davidson LiveWire" no citan también las marcas Ride y LiveWire.
  const isModelOfAnother = ([name, pattern]: [string, RegExp]) =>
    catalog.some(
      (bike) =>
        bike.brand !== name &&
        brands.includes(bike.brand) &&
        pattern.test(modelTextOf(bike)),
    );
  return found.filter((it) => !isModelOfAnother(it)).map(([brand]) => brand);
}

/** Modelos con nombre de palabra corriente: solo cuentan si se cita la marca. */
const COMMON_WORDS = new Set(
  `abs adventure africa alex alto america aventura base bike black cafe california carbon carrera cc centro chopper
  city classic cm country cross custom cv dark delivery deluxe dream edition electric enduro estrella evo
  express factory fast final flash florida four free freedom fun futura gold good grand gt habana high hybrid icon
  ibiza ice india largo legend light limited line lite long low luna magic mar martin max mini mono montana
  monte motion naked nevada new night one over pan paso passion performance pista plus police pro
  race racing rally red replica retro rider road royal rr rs scooter silver sixty smart special speed sport sports
  standard star storm strada street style super supermoto te terra tour tourer touring town track
  trail travel trial triple turismo two ultra urban vertical vino vintage white wild`.split(
    /\s+/,
  ),
);

/** Modelos que se llaman como una palabra de la calle: "un caballero", "la senda del monte". */
const MASCULINE_WORDS =
  /^(?:alpinista|bravo|caballero|cargo|centauro|delirio|demonio|libero|mantra|milano|mito|puma|robo|saturno|sonar|tango|tornado|vigor)$/;
const FEMININE_WORDS =
  /^(?:area|calima|cota|diversion|duna|elite|eva|gamma|integra|leonardo|napoleon|paul|primavera|rambla|senda|vienna|vision)$/;

/** Sin la marca ni la cilindrada, solo son la moto si van solas o el artículo la delata: "una Caballero", "un Integra". */
function isEverydayWord(words: string[], start: number): boolean {
  const word = words[start] ?? '';
  const before = words[start - 1] ?? '';
  const isMasculine = MASCULINE_WORDS.test(word);
  if (!isMasculine && !FEMININE_WORDS.test(word)) return false;
  if (words.filter((one) => one !== '|').length === 1) return false;
  if (/^(?:vs|contra|o)$/.test(words[start + 1] ?? '')) return false;
  return !(
    isMasculine
      ? /^(?:una|la|vs|contra|o|tipo)$/
      : /^(?:una?|el|vs|contra|o|tipo)$/
  ).test(before);
}

export interface ModelMatch {
  /** De la más a la menos probable. */
  bikes: IndexedBike[];
  /** La primera se llama justo así y es el único modelo que se llama así. */
  isExact: boolean;
  /** El nombre tal como se ha escrito. */
  name: string;
  /** El texto anterior y posterior al nombre encontrado. */
  before: string;
  after: string;
  /** Dónde empieza y acaba el nombre en el texto. */
  start: number;
  end: number;
}

interface Options {
  brands?: string[];
  /** Con marca, acepta que un número suelto sea parte del nombre: "harley 883". */
  numbers?: boolean;
  /** Lo que sobra junto a otro nombre: el "XT" de "V-Strom 650 XT" es su versión y no otra moto. */
  isLeftover?: boolean;
  /** Admite nombres de dos letras: "la GS no". */
  isShort?: boolean;
}

/** "650 XT": la versión que se ha escrito y que no está en el catálogo. */
export function missingVersion({
  name,
  bikes,
}: Pick<ModelMatch, 'name' | 'bikes'>) {
  const written = joined([name]);
  const base = withoutVersion(written);
  return base !== written &&
    !bikes.some((bike) => nameOf(bike).text.includes(written))
    ? written.slice(base.length)
    : undefined;
}

/** Espacios y símbolos del final. La puntuación se queda: "Z900 no, MT-07" solo rechaza la primera. */
const LOOSE_END = /[^a-z\d|¬€,.;]+$/;

/** Busca el nombre de modelo más largo que aparezca en el texto. `|` y la puntuación separan trozos inconexos. */
export function findModel(
  text: string,
  catalog: IndexedBike[],
  {
    brands = [],
    numbers = false,
    isLeftover = false,
    isShort = false,
  }: Options = {},
): ModelMatch | undefined {
  const { models, brandWords } = namesIn(catalog);
  const hasBrand = brands.length > 0;
  const candidates = hasBrand ? catalog.filter(isOfBrands(brands)) : catalog;
  const tokens = [...text.matchAll(/\d+\.\d+|[a-z\d]+|[|,;]|\.(?= |$)/g)];
  // Ningún nombre sigue tras una coma: "custom, 125".
  const words = tokens.map(([word]) => word.replace(/[,;.]$/, '|'));
  const isAlone = words.filter((word) => !isFiller(word)).length === 1;

  const shortest = isLeftover ? 4 : isAlone || isShort ? 2 : 3;
  // "Hero Honda" y "Bajaj Kawasaki" llevan otra marca en el nombre: "una Honda" no las cita.
  const isDistinctive = (word: string) =>
    hasBrand ||
    (word.length >= shortest &&
      !COMMON_WORDS.has(word) &&
      !brandWords.has(word));

  // "honda foo 125" no es una Honda de 125 cualquiera: falta la Foo.
  const isPartOfOther = (start: number) => {
    const previous = words[start - 1] ?? '|';
    return (
      previous !== '|' && !isFiller(previous) && !COMMON_WORDS.has(previous)
    );
  };

  const search = (wanted: string, onlyExact: boolean): IndexedBike[] => {
    const isNumber = /^\d+$/.test(wanted);
    const canBeName = isNumber
      ? numbers ||
        ((hasBrand || (isAlone && wanted.length > 2)) && !isRound(wanted))
      : /\d/.test(wanted) || isDistinctive(wanted);
    // "2t o 4t me da igual" habla del motor.
    const isStroke = !hasBrand && /^[24]t$/.test(wanted);
    if (!canBeName || isStroke || !models.includes(wanted)) return [];
    return candidates.filter((bike) =>
      onlyExact || (isNumber && !numbers)
        ? isNamed(bike, wanted)
        : matches(bike, wanted),
    );
  };

  /** La Street Triple RS es una 765 aunque su nombre no lo diga. */
  const withSize = (span: string[]): IndexedBike[] => {
    const size = span.find((word) => /^\d{3,4}$/.test(word));
    const name = joined(span.filter((word) => word !== size));
    // "Street Glide 2009" lleva el año.
    if (/^(?:19[89]|20[0-2])\d$/.test(size ?? '')) return [];
    if (!size || !/^[a-z]{6,}$/.test(name) || isFiller(span[0] ?? ''))
      return [];
    return search(name, false).filter(
      ({ specs: { displacementCc = 0 } }) =>
        Math.abs(displacementCc - Number(size)) <= Number(size) * 0.02,
    );
  };

  for (let length = Math.min(words.length, 6); length > 0; length--)
    for (let start = 0; start + length <= words.length; start++) {
      const span = words.slice(start, start + length);
      if (span.includes('|') || isFiller(span.join(' '))) continue;
      if (length === 1 && !hasBrand && isEverydayWord(words, start)) continue;
      // El carnet no cita la Street Triple S A2 si no se dice entera.
      if (length < 3 && /^a[12]$/.test(span.at(-1) ?? '')) continue;
      // "Con 300 cc más" no cita la 300 CC.
      if (
        span.at(-1) === 'cc' &&
        /^(?:mas|menos)$/.test(words[start + length] ?? '')
      )
        continue;
      if (numbers && /^\d+$/.test(span.join('')) && isPartOfOther(start))
        continue;
      // "Zontes 125 U" es un nombre; "una 125", no.
      const isPadded = isFiller(span[0] ?? '') || isFiller(span.at(-1) ?? '');
      const tries = (isPadded ? [joined(span)] : spellings(span)).map(
        (wanted) => ({
          wanted,
          found: search(wanted, isPadded || wanted.length === 1),
        }),
      );
      // "Panigale 899" es la 899 Panigale antes que otra Panigale de esa cilindrada.
      const exact = tries.find(({ wanted, found }) =>
        found.some((bike) => isNamed(bike, wanted)),
      );
      for (const { wanted, found } of exact ? [exact] : tries) {
        const bikes = (
          found.some((bike) => isNamed(bike, wanted))
            ? found
            : [...new Set([...found, ...withSize(span)])]
        ).sort(
          (a, b) =>
            likelihood(b, wanted) - likelihood(a, wanted) ||
            Number(isNamed(b, wanted)) - Number(isNamed(a, wanted)),
        );
        const [likeliest] = bikes;
        if (!likeliest) continue;
        const [first, last] = [tokens[start], tokens[start + length - 1]];
        return {
          bikes,
          isExact:
            isNamed(likeliest, wanted) &&
            bikes.every(
              (bike) =>
                !isNamed(bike, wanted) ||
                modelKey(bike) === modelKey(likeliest),
            ),
          name: span.join(' '),
          start: first?.index ?? 0,
          end: (last?.index ?? 0) + (last?.[0].length ?? 0),
          before: text.slice(0, first?.index).replace(LOOSE_END, ''),
          after: text
            .slice(tokens[start + length]?.index ?? text.length)
            .replace(LOOSE_END, ''),
        };
      }
    }
  return undefined;
}

/** La marca con la que acaba el texto y lo que la precede. */
export function splitBrand(
  text: string,
  catalog: IndexedBike[],
): [brand: string | undefined, before: string] {
  for (const brand of findBrands(text, catalog)) {
    const before = text.replace(new RegExp(`${brandPattern(brand)} *$`), '');
    if (before !== text) return [brand, before.trimEnd()];
  }
  return [undefined, text];
}

export const withoutBrand = (text: string, brand: string) =>
  text.replace(new RegExp(brandPattern(brand)), '|');

/**
 * Junta las palabras del modelo citado con su marca y su nombre exacto, para que
 * "KTM 890 Adventure" o "Honda Cross Cub" no se lean como un tipo de moto.
 */
export function joinExactName(text: string, catalog: IndexedBike[]): string {
  const brands = findBrands(text, catalog);
  const model = findModel(brands.reduce(withoutBrand, text), catalog, {
    brands,
  });
  const name = joined([model?.name ?? '']);
  // Sin marca, solo si el número va delante: "790 adventure" es la KTM y "scrambler 125", un tipo.
  if (!brands.length && !/^\d{3,4}[a-z]{4}/.test(name)) return text;
  if (!model?.bikes.some((bike) => nameOf(bike).text === name)) return text;
  const written = new RegExp(
    `\\b${model.name.replaceAll(' ', '[^a-z\\d|]+')}\\b`,
  );
  return text.replace(written, (words) => words.replace(/[^a-z\d]+/g, ''));
}

/** Igual para el mismo modelo aunque cambie la generación. */
export const modelKey = (bike: IndexedBike) =>
  `${bike.brand} ${nameOf(bike).text}`;

/** De la más reciente a la más antigua. */
export const generationsOf = (bike: IndexedBike, bikes: IndexedBike[]) =>
  bikes
    .filter((other) => modelKey(bike) === modelKey(other))
    .sort((a, b) => b.yearTo - a.yearTo);
