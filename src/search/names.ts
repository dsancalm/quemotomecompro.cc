import type { IndexedBike } from '~/catalog/schema';
import { atoms } from './text';

export const fullName = (bike: IndexedBike) => `${bike.brand} ${bike.model}`;

export const yearRange = ({ yearFrom, yearTo }: IndexedBike) =>
  yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}-${yearTo}`;

export const THIS_YEAR = new Date().getFullYear();

/** Matriculaciones, que cuentan la mitad a los 7 años de dejar de venderse: una de 1995 ya casi no se encuentra. */
export const demandFor = ({ registrations = 0, yearTo }: IndexedBike) =>
  registrations / (1 + ((THIS_YEAR - yearTo) / 7) ** 2);

interface Name {
  text: string;
  /** Posiciones de `text` donde empieza o acaba un átomo. */
  edges: Set<number>;
}

const names = new WeakMap<IndexedBike, Name>();

function nameOf(bike: IndexedBike): Name {
  const cached = names.get(bike);
  if (cached) return cached;
  let text = '';
  const edges = new Set([0]);
  for (const atom of atoms(bike.model)) {
    text += atom;
    edges.add(text.length);
  }
  const name = { text, edges };
  names.set(bike, name);
  return name;
}

/** Una "a" final suele indicar ABS: la CB650RA es una CB650R. */
const withoutAbs = (name: string) => name.replace(/(\d[a-z]*)a$/, '$1');

const joined = (words: string[]) => atoms(words.join('')).join('');

/** Las formas de leer un nombre: tal cual, sin el ABS y, para "gs 1200", del revés. */
function spellings(words: string[]): string[] {
  const name = joined(words);
  const isSwapped = words.length === 2 && /^\d{3,}$/.test(words[1] ?? '');
  return [
    ...new Set([name, withoutAbs(name)]),
    ...(isSwapped ? [joined(words.toReversed())] : []),
  ];
}

/** Se llama justo así, sin nada más. Nadie escribe el "YZF" de la R1. */
const isNamed = (bike: IndexedBike, wanted: string) =>
  [wanted, `yzf${wanted}`]
    .map(withoutAbs)
    .includes(withoutAbs(nameOf(bike).text));

/** Añade un apellido a lo escrito: la R1M para "r1", la GS Adventure para "gs". */
const isVariant = (bike: IndexedBike, wanted: string) =>
  !/^\d+$/.test(wanted) &&
  /^[a-z]+$/.test(nameOf(bike).text.split(wanted).at(-1) ?? '');

/**
 * Lo probable que es que se refieran a esta. Llamarse justo así pesa, pero no
 * basta: "multistrada" es la V4 y no la de 2013 con 6 matriculaciones.
 */
function likelihood(bike: IndexedBike, wanted: string): number {
  const demand = demandFor(bike);
  if (isNamed(bike, wanted)) return demand * 20;
  return isVariant(bike, wanted) ? demand / 30 : demand;
}

/** "125" o "400" sueltos son una cilindrada; "916" o "748", un modelo. */
const isRound = (number: string) => Number(number) % 5 === 0;

/** Compara sin espacios ni guiones, pero sin partir números: "z90" no es la Z900. */
function matches(bike: IndexedBike, wanted: string): boolean {
  const { text, edges } = nameOf(bike);
  if (withoutAbs(text) === wanted) return true;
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
  /** Todos los modelos seguidos: descarta de una vez lo que no está en ninguno. */
  models: string;
}

const catalogNames = new WeakMap<IndexedBike[], CatalogNames>();

function namesIn(catalog: IndexedBike[]): CatalogNames {
  const cached = catalogNames.get(catalog);
  if (cached) return cached;
  const brands = [...new Set(catalog.map(({ brand }) => brand))];
  const models = new Set(catalog.map((bike) => nameOf(bike).text));
  const result: CatalogNames = {
    brands: brands.map((brand) => [brand, new RegExp(brandPattern(brand))]),
    models: [...models].join(' '),
  };
  catalogNames.set(catalog, result);
  return result;
}

export const brandsIn = (catalog: IndexedBike[]) =>
  namesIn(catalog).brands.map(([brand]) => brand);

export const findBrands = (text: string, catalog: IndexedBike[]): string[] =>
  namesIn(catalog)
    .brands.filter(([, pattern]) => pattern.test(text))
    .map(([brand]) => brand);

const FILLER = new Set(
  `a acabo actual al alcance algo algun alguna alguno altura anos asiento aunque bien buena buenas
  bueno busca busco cada carnet chica chico como comprar comprarme compro con conducir consuma
  cual cualquier cuesta cueste da de del desde dia diario diarios dias domingos dos duda dudo e el
  ella en entre es esta este estilo esto estoy euros favor gasta gastar gaste gracias gran grande
  gusta gustaria hace hacer hasta hija hijo hola hombre kilometros la las le llevar lo los marido
  mas matriculada mayor me mejor menos mi mide mido mis moto motor motos mujer muy necesito ni no
  novia novio o otra pa para parezca pequena pero persona peso poco por porque potencia prefiero
  presupuesto pueda puede que quiere quiero quisiera recomiendas sacar saque se sea sean ser si
  sin sobre solo soy su sus tambien tan tener tenga tengo tia tiene tio tipo toda todas todo todos
  trabajar tu u un una unas uno unos usar uso vale valga velocidad ver wena y ya yo`.split(
    /\s+/,
  ),
);

/** Modelos con nombre de palabra corriente: solo cuentan si se cita la marca. */
const COMMON_WORDS = new Set(
  `abs adventure alto aventura base bike black california centro chopper city classic cosa cross
  custom dark enduro evo free fun gran india largo light limited mar max montana naked
  new one pan paso plus pro race racing red retro rider road scooter speed sport star street super
  terra tour touring track trail trial two white`.split(/\s+/),
);

export const isFiller = (text: string) =>
  (text.match(/[a-z\d]+/g) ?? []).every((word) => FILLER.has(word));

interface ModelMatch {
  /** De la más a la menos probable. */
  bikes: IndexedBike[];
  isExact: boolean;
  /** El nombre tal como se ha escrito. */
  name: string;
  /** El texto anterior y posterior al nombre encontrado. */
  before: string;
  after: string;
}

interface Options {
  brands?: string[];
  /** Con marca, acepta que un número suelto sea parte del nombre: "harley 883". */
  numbers?: boolean;
}

/** Busca el nombre de modelo más largo que aparezca en el texto. `|` separa trozos inconexos. */
export function findModel(
  text: string,
  catalog: IndexedBike[],
  { brands = [], numbers = false }: Options = {},
): ModelMatch | undefined {
  const { models } = namesIn(catalog);
  const hasBrand = brands.length > 0;
  const candidates = hasBrand ? catalog.filter(isOfBrands(brands)) : catalog;
  const words = text.match(/[a-z\d]+|\|/g) ?? [];
  const isAlone = words.filter((word) => !isFiller(word)).length === 1;

  const isDistinctive = (word: string) =>
    hasBrand
      ? word.length > 1
      : word.length > (isAlone ? 1 : 2) && !COMMON_WORDS.has(word);

  const search = (wanted: string): IndexedBike[] => {
    const isNumber = /^\d+$/.test(wanted);
    const canBeName = isNumber
      ? numbers || ((hasBrand || isAlone) && !isRound(wanted))
      : /\d/.test(wanted) || isDistinctive(wanted);
    if (!canBeName || !models.includes(wanted)) return [];
    return candidates.filter((bike) =>
      isNumber && !numbers ? isNamed(bike, wanted) : matches(bike, wanted),
    );
  };

  for (let length = Math.min(words.length, 6); length > 0; length--)
    for (let start = 0; start + length <= words.length; start++) {
      const span = words.slice(start, start + length);
      if (
        span.includes('|') ||
        isFiller(span[0] ?? '') ||
        isFiller(span.at(-1) ?? '')
      )
        continue;
      for (const wanted of spellings(span)) {
        const bikes = search(wanted);
        if (!bikes.length) continue;
        return {
          bikes: bikes.sort(
            (a, b) =>
              likelihood(b, wanted) - likelihood(a, wanted) ||
              Number(isNamed(b, wanted)) - Number(isNamed(a, wanted)),
          ),
          isExact: bikes.slice(0, 1).some((bike) => isNamed(bike, wanted)),
          name: span.join(' '),
          before: words.slice(0, start).join(' '),
          after: words.slice(start + length).join(' '),
        };
      }
    }
  return undefined;
}

/** Igual para el mismo modelo aunque cambie la generación o lleve ABS. */
export const modelKey = (bike: IndexedBike) =>
  `${bike.brand} ${withoutAbs(nameOf(bike).text)}`;

/** De la más reciente a la más antigua. */
export const generationsOf = (bike: IndexedBike, bikes: IndexedBike[]) =>
  bikes
    .filter((other) => modelKey(bike) === modelKey(other))
    .sort((a, b) => b.yearTo - a.yearTo);
