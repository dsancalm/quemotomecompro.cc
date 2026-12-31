import type { IndexedBike } from '~/catalog/schema';
import { demandFor, THIS_YEAR } from './bikes';
import { isFiller } from './filler';
import { atoms, normalize } from './text';

interface Name {
  /** Fragmentos de letras o de cifras del nombre. */
  parts: string[];
  text: string;
  /** Posiciones de `text` en las que empieza o termina un átomo. */
  edges: Set<number>;
}

/** Por modelo y no por moto, porque muchas se llaman igual y al valorarlas se copian. */
const nameCache = new Map<string, Name>();

function nameOf({ model }: IndexedBike): Name {
  const cached = nameCache.get(model);
  if (cached) return cached;
  let text = '';
  const edges = new Set([0]);
  const parts = atoms(model);
  for (const part of parts) {
    text += part;
    edges.add(text.length);
  }
  const name = { parts, text, edges };
  nameCache.set(model, name);
  return name;
}

/** Una "a" final suele indicar ABS: la CB650RA es una CB650R. */
const withoutAbs = (name: string) => name.replace(/(\d[a-z]*)a$/, '$1');

/** En "V-Strom 800DE" y "Z900SE" se acepta el modelo si no existe esa versión. */
const withoutVersion = (name: string) =>
  name.replace(/(\d{3,})(?:de|se|xt)$/, '$1');

const joined = (words: string[]) => atoms(words.join('')).join('');

/**
 * Formas de leer un nombre: literal, sin el ABS y con la cifra o el código delante, como en "duke
 * 890 r" y "hornet cb1000".
 */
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

/** El nombre coincide exactamente. El "YZF" de la R1 es opcional, porque casi nadie lo escribe. */
const isNamed = (bike: IndexedBike, wanted: string) =>
  [wanted, `yzf${wanted}`].includes(nameOf(bike).text);

/** El nombre añade un apellido al texto escrito: la R1M para "r1", la GS Adventure para "gs". */
const isVariant = (bike: IndexedBike, wanted: string) =>
  !/^\d+$/.test(wanted) &&
  nameOf(bike).text.includes(wanted) &&
  /^[a-z]+$/.test(nameOf(bike).text.split(wanted).at(-1) ?? '');

/**
 * Probabilidad de que el texto se refiera a esta moto. La coincidencia exacta aumenta el
 * valor, pero no es suficiente: "multistrada" es la V4 y no la de 2013, con 6
 * matriculaciones.
 */
function likelihood(bike: IndexedBike, wanted: string): number {
  const demand = demandFor(bike);
  // Las motos que dejaron de venderse hace mucho no ocultan a las actuales: "tiger 900".
  if (isNamed(bike, wanted))
    return bike.yearTo > THIS_YEAR - 20 ? demand * 20 : demand;
  return isVariant(bike, wanted) ? demand / 30 : demand;
}

/** "125" o "400" sin nada más son una cilindrada, mientras que "916" o "748" son un modelo. */
const isRound = (number: string) => Number(number) % 5 === 0;

/** Compara sin espacios ni guiones, pero sin dividir los números: "z90" no es la Z900. */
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

/** Marcas que casi nunca se escriben completas. */
const SHORT_BRANDS = ['harley', 'guzzi', 'enfield', 'morini', 'agusta'];

/** Nombre completo de la marca o su forma corta. */
export function brandPattern(brand: string): string {
  const parts = atoms(brand);
  const short = parts.filter((part) => SHORT_BRANDS.includes(part));
  return `\\b(?:${[parts.join('[ -]?'), ...short].join('|')})\\b`;
}

/** Incluye también la marca que forma parte del modelo: "Piaggio Vespa Primavera" es una Vespa. */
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
  /** Palabras sueltas de los nombres de los modelos. */
  words: Set<string>;
  /**
   * Todos los modelos en un solo texto, para descartar de una vez las palabras que no están en
   * ninguno.
   */
  models: string;
  /** Nombres de las marcas, sin espacios ni guiones. */
  brandWords: Set<string>;
}

const catalogNames = new WeakMap<IndexedBike[], CatalogNames>();
const modelTexts = new WeakMap<IndexedBike, string>();

/** Limpiar un nombre es costoso y, al comparar, todos se consultan varias veces. */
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
    words: new Set(catalog.flatMap((bike) => nameOf(bike).parts)),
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
  // "Mash X-Ride" y "Harley-Davidson LiveWire" no citan además las marcas Ride y LiveWire.
  const isModelOfAnother = ([name, pattern]: [string, RegExp]) =>
    catalog.some(
      (bike) =>
        bike.brand !== name &&
        brands.includes(bike.brand) &&
        pattern.test(modelTextOf(bike)),
    );
  return found.filter((it) => !isModelOfAnother(it)).map(([brand]) => brand);
}

/** Modelos cuyo nombre es una palabra común. Solo se tienen en cuenta si se cita la marca. */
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

/**
 * Modelos cuyo nombre se usa también en el lenguaje cotidiano: "un caballero", "la senda del
 * monte".
 */
const MASCULINE_WORDS =
  /^(?:alpinista|bravo|caballero|cargo|centauro|delirio|demonio|libero|mantra|milano|mito|puma|robo|saturno|sonar|tango|tornado|vigor)$/;
const FEMININE_WORDS =
  /^(?:area|calima|cota|diversion|duna|elite|eva|gamma|integra|leonardo|napoleon|paul|primavera|rambla|senda|vienna|vision)$/;

/**
 * Sin la marca ni la cilindrada, solo se interpretan como la moto si aparecen solos o si el
 * artículo lo indica: "una Caballero", "un Integra".
 */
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
  /** Motos de mayor a menor probabilidad. */
  bikes: IndexedBike[];
  /** La primera coincide exactamente y es el único modelo con ese nombre. */
  isExact: boolean;
  /** Nombre tal como se ha escrito. */
  name: string;
  /** Texto anterior y posterior al nombre encontrado. */
  before: string;
  after: string;
  /** Posiciones en las que empieza y termina el nombre dentro del texto. */
  start: number;
  end: number;
}

interface Options {
  brands?: string[];
  /** Si se indica la marca, acepta que un número suelto forme parte del nombre: "harley 883". */
  numbers?: boolean;
  /**
   * Texto sobrante junto a otro nombre: el "XT" de "V-Strom 650 XT" es su versión y no otra moto.
   */
  isLeftover?: boolean;
  /** Admite nombres de dos letras: "la GS no". */
  isShort?: boolean;
}

/** Versión que se ha escrito y que no está en el catálogo, como "650 XT". */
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

/**
 * Espacios y símbolos finales. La puntuación se conserva, porque en "Z900 no, MT-07" solo se
 * rechaza la primera.
 */
const LOOSE_END = /[^a-z\d|¬€,.;]+$/;

/**
 * Busca el nombre de modelo más largo que aparece en el texto. `|` y los signos de puntuación
 * separan fragmentos independientes.
 */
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
  // Ningún nombre continúa después de una coma: "custom, 125".
  const words = tokens.map(([word]) => word.replace(/[,;.]$/, '|'));
  const isAlone = words.filter((word) => !isFiller(word)).length === 1;

  const shortest = isLeftover ? 4 : isAlone || isShort ? 2 : 3;
  // "Hero Honda" y "Bajaj Kawasaki" incluyen otra marca en el nombre, y "una Honda" no las cita.
  const isDistinctive = (word: string) =>
    hasBrand ||
    (word.length >= shortest &&
      !COMMON_WORDS.has(word) &&
      !brandWords.has(word));

  // "honda foo 125" no equivale a cualquier Honda de 125, porque la Foo no está en el catálogo.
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
    // "2t o 4t me da igual" se refiere al motor.
    const isStroke = !hasBrand && /^[24]t$/.test(wanted);
    if (!canBeName || isStroke || !models.includes(wanted)) return [];
    return candidates.filter((bike) =>
      onlyExact || (isNumber && !numbers)
        ? isNamed(bike, wanted)
        : matches(bike, wanted),
    );
  };

  /** La Street Triple RS es una 765, aunque su nombre no lo indique. */
  const withSize = (span: string[]): IndexedBike[] => {
    const size = span.find((word) => /^\d{3,4}$/.test(word));
    const name = joined(span.filter((word) => word !== size));
    // "Street Glide 2009" incluye el año.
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
      // La mención del carnet no cita la Street Triple S A2 si el nombre no está completo.
      if (length < 3 && /^a[12]$/.test(span.at(-1) ?? '')) continue;
      // "Con 300 cc más" no cita la 300 CC.
      if (
        span.at(-1) === 'cc' &&
        /^(?:mas|menos)$/.test(words[start + length] ?? '')
      )
        continue;
      if (numbers && /^\d+$/.test(span.join('')) && isPartOfOther(start))
        continue;
      // "Zontes 125 U" es un nombre, mientras que "una 125" no lo es.
      const isPadded = isFiller(span[0] ?? '') || isFiller(span.at(-1) ?? '');
      const tries = (isPadded ? [joined(span)] : spellings(span)).map(
        (wanted) => ({
          wanted,
          found: search(wanted, isPadded || wanted.length === 1),
        }),
      );
      // "Panigale 899" se interpreta como la 899 Panigale antes que como otra Panigale de esa
      // cilindrada.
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

/** Marca con la que termina el texto y contenido que la precede. */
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
 * Une las palabras del modelo citado con su marca y su nombre exacto, para que "KTM 890
 * Adventure" o "Honda Cross Cub" no se interpreten como un tipo de moto.
 */
export function joinExactName(text: string, catalog: IndexedBike[]): string {
  const brands = findBrands(text, catalog);
  const model = findModel(brands.reduce(withoutBrand, text), catalog, {
    brands,
  });
  const name = joined([model?.name ?? '']);
  // Sin la marca, solo se acepta si el número va delante: "790 adventure" es la KTM y "scrambler
  // 125", un tipo.
  if (!brands.length && !/^\d{3,4}[a-z]{4}/.test(name)) return text;
  if (!model?.bikes.some((bike) => nameOf(bike).text === name)) return text;
  const written = new RegExp(
    `\\b${model.name.replaceAll(' ', '[^a-z\\d|]+')}\\b`,
  );
  return text.replace(written, (words) => words.replace(/[^a-z\d]+/g, ''));
}

/** Es igual para el mismo modelo, aunque cambie la generación. */
export const modelKey = (bike: IndexedBike) =>
  `${bike.brand} ${nameOf(bike).text}`;

/** Ordena de la más reciente a la más antigua. */
export const generationsOf = (bike: IndexedBike, bikes: IndexedBike[]) =>
  bikes
    .filter((other) => modelKey(bike) === modelKey(other))
    .sort((a, b) => b.yearTo - a.yearTo);
