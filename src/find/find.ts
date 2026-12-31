import { fullName, plain, versionOf } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { CHOICES } from '~/explore/filters';
import { LISTS } from '~/explore/lists';
import { isFiller } from '~/search/filler';
import { findBrands, findModel } from '~/search/names';
import { normalize } from '~/search/text';
import { fixTypos } from '~/search/typos';
import { brandsOf, typesOf } from './groups';

const wordsOf = (text: string) => text.split(/\s+/).map(plain).filter(Boolean);
const partsOf = (name: string) => name.split(/[^\p{L}\d]+/u).map(plain);
export const longName = (bike: IndexedBike) =>
  `${fullName(bike)}, ${versionOf(bike)}`;

interface Entry {
  bike: IndexedBike;
  name: string;
  /** Con los años y la cilindrada. */
  parts: string[];
  /** Marca y modelo. */
  main: string[];
}
const entries = new WeakMap<IndexedBike[], Entry[]>();

// La lista se prepara una vez. Prepararla con cada letra bloquearía un móvil lento.
function entriesOf(catalog: IndexedBike[]): Entry[] {
  const cached = entries.get(catalog);
  if (cached) return cached;
  const list = catalog.map((bike) => {
    const parts = partsOf(longName(bike));
    return { bike, name: parts.join(''), parts, main: partsOf(fullName(bike)) };
  });
  entries.set(catalog, list);
  return list;
}

/** Con «mt-07 2019» se busca la generación que se vendía ese año, aunque empezara antes. */
const isYearOf = (word: string, { yearFrom, yearTo }: IndexedBike) =>
  /^(?:19|20)\d\d$/.test(word) &&
  Number(word) >= yearFrom &&
  Number(word) <= yearTo;

/** Motos cuyo nombre, años o cilindrada contienen todas las palabras escritas. */
export function findByName(
  text: string,
  catalog: IndexedBike[],
): IndexedBike[] {
  const words = wordsOf(text);
  if (!words.length) return [];
  return entriesOf(catalog)
    .filter(({ bike, name }) =>
      words.every((word) => name.includes(word) || isYearOf(word, bike)),
    )
    .map(({ bike, parts, main }) => ({
      bike,
      // Primero, lo que empieza así: con «honda cb», la CB650R. Una sola letra suele ser el principio de
      // una sigla: con «yamaha r», la YZF-R1 antes que la RayZR. Y un número completo manda más: con
      // «r1», la YZF-R1 antes que la R125.
      fit: words
        .flatMap((word) => [
          main.some((part) => part.startsWith(word)),
          /^[a-z]$/.test(word) &&
            new RegExp(`\\b${word} ?\\d`).test(main.join(' ')),
          /\d/.test(word) && parts.includes(word),
        ])
        .filter(Boolean).length,
    }))
    .sort(
      (a, b) =>
        b.fit - a.fit ||
        (b.bike.registrations ?? 0) - (a.bike.registrations ?? 0),
    )
    .map(({ bike }) => bike);
}

/** Lo mismo, pero admite erratas y las formas de citar una moto que entiende el buscador. */
function findBikes(text: string, catalog: IndexedBike[]): IndexedBike[] {
  const found = findByName(text, catalog);
  // Con una o dos letras, casi todo parece una errata.
  if (found.length || plain(text).length < 3) return found;
  const asked = normalize(text);
  const fixed = fixTypos(asked, [asked], catalog).text;
  const near = fixed === asked ? [] : findByName(fixed, catalog);
  if (near.length) return near;
  const brands = findBrands(fixed, catalog);
  const cited = findModel(fixed, catalog, { brands })?.bikes ?? [];
  // «honda naked» no pide una Hero Honda.
  return brands.length
    ? cited.filter(({ brand }) => brands.includes(brand))
    : cited;
}

/** Marca, tipo o lista, que tienen su propia página. */
export interface Page {
  kind: 'Marca' | 'Tipo' | 'Lista';
  name: string;
  /** Ruta desde la raíz del sitio. */
  path: string;
  count?: number;
}
const pages = new WeakMap<IndexedBike[], (Page & { parts: string[] })[]>();

function pagesOf(catalog: IndexedBike[]) {
  const cached = pages.get(catalog);
  if (cached) return cached;
  const list = (
    [
      ...brandsOf(catalog).map(({ name, slug, count }) => ({
        kind: 'Marca' as const,
        name,
        path: `marcas/${slug}/`,
        count,
      })),
      ...typesOf(catalog).map(({ type, count }) => ({
        kind: 'Tipo' as const,
        name: CHOICES.tipo.name(type),
        path: `catalogo/?tipo=${type}`,
        count,
      })),
      ...LISTS.map(({ slug, title }) => ({
        kind: 'Lista' as const,
        name: title,
        path: `listas/${slug}/`,
      })),
    ] satisfies Page[]
  ).map((page) => ({
    ...page,
    parts: partsOf(page.name),
  }));
  pages.set(catalog, list);
  return list;
}

/** «scooters» y «viaje» deben encontrar «Scooter» y «Para viajar lejos». */
const stem = (word: string) =>
  word.length > 4 ? word.replace(/(?:es|s|ar|e|a|o)$/, '') : word;

/**
 * Páginas que se citan. Si además hay motos con ese nombre, la página debe contener todo lo escrito:
 * con «honda cb» ya no se busca la marca.
 */
function findPages(
  text: string,
  catalog: IndexedBike[],
  needsAll: boolean,
): Page[] {
  const words = normalize(text)
    .split(/[^\p{L}\d]+/u)
    .filter((word) => word.length > 1 && !isFiller(word))
    .map(stem);
  if (!words.length) return [];
  return pagesOf(catalog)
    .map((page) => {
      // En una descripción, una marca debe estar completa: «trail a2 baja» no habla de Bajaj.
      const isWhole = page.kind === 'Marca' && !needsAll && words.length > 1;
      const hits = words.filter((word) =>
        page.parts.some((part) =>
          isWhole ? stem(part) === word : part.startsWith(word),
        ),
      ).length;
      return { page, hits, share: hits / page.parts.length };
    })
    .filter(({ hits }) => (needsAll ? hits === words.length : hits > 0))
    .sort((a, b) => b.hits - a.hits || b.share - a.share)
    .map(({ page: { parts, ...page } }) => page);
}

/** Indica si las palabras escritas completan el nombre: «r9» en «YZF-R9», pero no «z900» en «Z900RS». */
function completes(words: string[], bike: IndexedBike): boolean {
  const parts = partsOf(fullName(bike));
  const ends = parts.map((_, at) => parts.slice(0, at + 1).join('').length);
  const name = parts.join('');
  const named = words.filter((word) => !isYearOf(word, bike));
  const reached = named.map((word) => {
    const start = [0, ...ends].find((from) => name.startsWith(word, from));
    return start === undefined ? -1 : start + word.length;
  });
  return (
    reached.every((end) => ends.includes(end)) && reached.includes(name.length)
  );
}

/**
 * La moto cuyo nombre se ha escrito entero, si solo hay una. Sin la marca se exige un número, porque
 * «custom» o «classic» también describen lo que se busca.
 */
function findExact(text: string, found: IndexedBike[]) {
  const words = wordsOf(text);
  const [bike, ...others] = found.filter((one) => completes(words, one));
  if (!bike || others.length) return undefined;
  const isNamed = words.includes(plain(bike.brand)) && words.length > 1;
  return isNamed || (/\p{L}/u.test(text) && /\d/.test(text)) ? bike : undefined;
}

export interface Suggestions {
  /** Moto cuyo nombre se ha escrito entero, si no hay otra igual. Intro abre su ficha. */
  exact?: IndexedBike | undefined;
  /** Comparativas que se ofrecen con «a vs b». */
  duels: IndexedBike[][];
  bikes: IndexedBike[];
  /** Motos que coinciden, aunque no se enseñen todas. */
  total: number;
  pages: Page[];
  /** Lo escrito es el principio del nombre de una página, que se enseña antes que las motos. */
  isPage: boolean;
}

export const SHOWN = { duels: 4, bikes: 6, pages: 3 };
const VERSUS = /\s+(?:vs\.?|versus|contra|o)\s+/i;
/** En «dudo entre la MT-07 y la Z650», la «y» separa motos. Suelta puede unir cualquier otra cosa. */
const DOUBT = /\b(?:dud[oa]\w*|entre|compar\w+|diferencias?)\b/i;
const EITHER = /\s*,\s*|\s+(?:vs\.?|versus|contra|o|u|y|e|con)\s+/i;
/** Deja solo el nombre, para encontrarlo también a medio escribir. */
const nameIn = (side: string) =>
  side
    .split(/\s+/)
    .filter((word) => !DOUBT.test(word) && !isFiller(normalize(word)))
    .join(' ');

/** La primera de cada modelo, para no ofrecer cuatro veces la misma comparativa. */
function oneOfEach(bikes: IndexedBike[]): IndexedBike[] {
  const seen = new Set<string>();
  return bikes.filter((bike) => {
    const name = fullName(bike);
    return !seen.has(name) && seen.add(name);
  });
}

export function suggest(text: string, catalog: IndexedBike[]): Suggestions {
  const sides = DOUBT.test(text)
    ? text.split(EITHER).map(nameIn)
    : text.split(VERSUS);
  // Entre dos marcas, dos tipos o dos años no hay una comparativa que ofrecer.
  const isModel = (side: string) =>
    !/^\s*(?:19|20)\d\d\s*$/.test(side) &&
    !pagesOf(catalog).some(({ name }) => plain(name) === plain(side));
  if (sides.length > 1 && sides.length <= 4 && sides.every(isModel)) {
    const found = sides.map((side) => oneOfEach(findBikes(side, catalog)));
    const last = found.pop() ?? [];
    const first = found.flatMap((bikes) => bikes.slice(0, 1));
    const duels = last
      .filter((bike) => !first.includes(bike))
      .slice(0, SHOWN.duels)
      .map((bike) => [...first, bike]);
    if (first.length === found.length && duels.length)
      return { duels, bikes: [], total: 0, pages: [], isPage: false };
  }
  const found = findBikes(text, catalog);
  const cited = findPages(text, catalog, found.length > 0);
  const typed = plain(text);
  return {
    exact: cited.length ? undefined : findExact(text, found),
    duels: [],
    // Si no caben todas, primero va una generación de cada modelo.
    bikes: [
      ...new Set(
        found.length > SHOWN.bikes ? [...oneOfEach(found), ...found] : found,
      ),
    ].slice(0, SHOWN.bikes),
    total: found.length,
    pages: cited.slice(0, SHOWN.pages),
    isPage: cited.some(({ name }) => plain(name).startsWith(typed)),
  };
}

/** Principio de palabra o de número: «650» en «CB650R», pero no «el» en «de los». */
const isStart = (name: string, at: number) =>
  at === 0 || !/^(\p{L}{2}|\d{2})$/u.test(name.slice(at - 1, at + 1));

/** Partes de `name` que coinciden con lo escrito, sin tener en cuenta guiones ni tildes. */
export function matchesIn(name: string, text: string): [number, number][] {
  const letters = [...name].flatMap((letter, at) =>
    [...plain(letter)].map((one) => ({ one, at })),
  );
  const joined = letters.map(({ one }) => one).join('');
  return wordsOf(text)
    .flatMap((word): [number, number][] => {
      const start = letters.findIndex(
        ({ at }, index) => joined.startsWith(word, index) && isStart(name, at),
      );
      const [from, to] = [letters[start], letters[start + word.length - 1]];
      return from && to ? [[from.at, to.at + 1]] : [];
    })
    .sort(([a], [b]) => a - b)
    .reduce<[number, number][]>((joined, [from, to]) => {
      const before = joined.at(-1);
      if (before && from <= before[1]) before[1] = Math.max(before[1], to);
      else joined.push([from, to]);
      return joined;
    }, []);
}
