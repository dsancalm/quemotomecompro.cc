import type { IndexedBike } from '~/catalog/schema';
import { atoms } from './text';

export const fullName = (bike: IndexedBike) => `${bike.brand} ${bike.model}`;

export const yearRange = ({ yearFrom, yearTo }: IndexedBike) =>
  yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}-${yearTo}`;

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
const withoutAbs = (name: string) => name.replace(/(\d[a-z]+)a$/, '$1');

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

export const findBrands = (text: string, catalog: IndexedBike[]): string[] =>
  [...new Set(catalog.map((bike) => bike.brand))].filter((brand) =>
    new RegExp(brandPattern(brand)).test(text),
  );

const FILLER = new Set(
  `a al algo alguna alguno algun aunque bien buena buenas bueno busco cada como compro con cual cualquier
  da de del desde dos dudo duda e el ella en entre es esta este esto estoy gasta gracias gran grande gusta
  gustaria hacer hasta hola la las le lo los mas me mejor menos mi mis moto motos muy ni no o otra para
  pero persona poco por porque puede pueda que quiero quisiera recomiendas se sea sean ser si sin sobre
  solo soy su sus tan tambien tenga tener tengo tipo todo todos tu u un una unas uno unos usar uso ver y
  ya yo`.split(/\s+/),
);

/** Modelos con nombre de palabra corriente: solo cuentan si se cita la marca. */
const COMMON_WORDS = new Set(
  `adventure california city classic cross custom enduro liberty montana naked retro scooter sport
  street terra touring trail trial vision`.split(/\s+/),
);

export const isFiller = (text: string) =>
  (text.match(/[a-z\d]+/g) ?? []).every((word) => FILLER.has(word));

export interface ModelMatch {
  /** De la que más se parece al nombre escrito a la que menos. */
  bikes: IndexedBike[];
  isExact: boolean;
  /** El texto anterior y posterior al nombre encontrado. */
  before: string;
  after: string;
}

interface Options {
  brands?: string[];
  /** Acepta que un número suelto sea parte del nombre: "harley 883". */
  numbers?: boolean;
}

/** Busca el nombre de modelo más largo que aparezca en el texto. `|` separa trozos inconexos. */
export function findModel(
  text: string,
  catalog: IndexedBike[],
  { brands = [], numbers = false }: Options = {},
): ModelMatch | undefined {
  const hasBrand = brands.length > 0;
  const candidates = hasBrand
    ? catalog.filter((bike) => brands.includes(bike.brand))
    : catalog;
  const words = text.match(/[a-z\d]+|\|/g) ?? [];
  const isAlone = words.filter((word) => !isFiller(word)).length === 1;

  const isDistinctive = (word: string) =>
    hasBrand ? word.length > 1 : word.length > 3 && !COMMON_WORDS.has(word);

  const search = (span: string[]): IndexedBike[] => {
    if (
      span.includes('|') ||
      isFiller(span[0] ?? '') ||
      isFiller(span.at(-1) ?? '')
    )
      return [];
    const wanted = atoms(span.join('')).join('');
    const isNumber = /^\d+$/.test(wanted);
    if (
      isNumber
        ? !hasBrand && !isAlone
        : !/\d/.test(wanted) && !isDistinctive(wanted)
    )
      return [];
    const isExact = (bike: IndexedBike) =>
      withoutAbs(nameOf(bike).text) === withoutAbs(wanted);
    return candidates.filter((bike) =>
      isNumber && !(hasBrand && numbers)
        ? isExact(bike)
        : matches(bike, wanted),
    );
  };

  for (let length = Math.min(words.length, 6); length > 0; length--)
    for (let start = 0; start + length <= words.length; start++) {
      const span = words.slice(start, start + length);
      const bikes = search(span);
      if (!bikes.length) continue;
      const wanted = atoms(span.join('')).join('');
      return {
        bikes: bikes.sort(
          (a, b) =>
            nameOf(a).edges.size - nameOf(b).edges.size ||
            (b.registrations ?? 0) - (a.registrations ?? 0),
        ),
        isExact:
          withoutAbs(nameOf(bikes[0] as IndexedBike).text) ===
          withoutAbs(wanted),
        before: words.slice(0, start).join(' '),
        after: words.slice(start + length).join(' '),
      };
    }
  return undefined;
}

/** El mismo modelo, aunque cambie la generación o lleve ABS. */
export const isSameModel = (a: IndexedBike, b: IndexedBike) =>
  a.brand === b.brand &&
  withoutAbs(nameOf(a).text) === withoutAbs(nameOf(b).text);

/** De la más reciente a la más antigua. */
export const generationsOf = (bike: IndexedBike, bikes: IndexedBike[]) =>
  bikes
    .filter((other) => isSameModel(bike, other))
    .sort((a, b) => b.yearTo - a.yearTo);
