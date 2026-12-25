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

/**
 * Compara sin espacios ni guiones, pero sin partir números: "z90" no es la
 * Z900. "cb650r" sí es la CB650RA, porque la letra final suele indicar ABS.
 */
function matches(bike: IndexedBike, wanted: string): boolean {
  const { text, edges } = nameOf(bike);
  const canExtend = /\d.*[a-z]$/.test(wanted);
  for (
    let start = text.indexOf(wanted);
    start >= 0;
    start = text.indexOf(wanted, start + 1)
  ) {
    const end = start + wanted.length;
    if (
      edges.has(start) &&
      (edges.has(end) || (canExtend && /[a-z]/.test(text[end] ?? '')))
    )
      return true;
  }
  return false;
}

export function findBrand(words: string[], catalog: IndexedBike[]) {
  const text = ` ${words.join(' ')} `;
  const brands = [...new Set(catalog.map((bike) => bike.brand))];
  return (
    brands.find((brand) => text.includes(` ${atoms(brand).join(' ')} `)) ??
    brands.find((brand) => {
      const parts = atoms(brand);
      return (
        parts.length > 1 &&
        parts.some((part) => part.length > 4 && text.includes(` ${part} `))
      );
    })
  );
}

const FILLER = new Set(
  `a al algo alguna alguno algun aunque bien buena buenas bueno busco cada como con cual cualquier
  da de del desde dos e el ella en entre es esta este esto estoy gran grande gusta gustaria hacer
  hasta la las le lo los mas me mejor menos mi mis moto motos muy ni no o otra para pero persona poco
  por porque puede pueda que quiero quisiera se sea sean ser si sin sobre solo soy su sus tan tambien
  tenga tener tengo tipo todo todos tu u un una unas uno unos usar uso ver y ya yo`.split(
    /\s+/,
  ),
);

export interface ModelMatch {
  /** Las que se llaman exactamente así van primero; después, las más matriculadas. */
  bikes: IndexedBike[];
  /** El texto sin el nombre encontrado. */
  rest: string;
}

/** Busca el nombre de modelo más largo que aparezca en el texto. `|` separa trozos inconexos. */
export function findModel(
  text: string,
  catalog: IndexedBike[],
  brand?: string,
): ModelMatch | undefined {
  const candidates = brand
    ? catalog.filter((bike) => bike.brand === brand)
    : catalog;
  const words = text.split('|').flatMap((part) => [...atoms(part), '|']);
  const isName = (span: string[]) => {
    if (span.includes('|')) return false;
    if (FILLER.has(span[0] ?? '') || FILLER.has(span.at(-1) ?? ''))
      return false;
    const key = span.join('');
    return /[a-z]/.test(key)
      ? /\d/.test(key) || key.length > (brand ? 1 : 3)
      : Boolean(brand) || words.length === 2;
  };
  for (let length = Math.min(words.length, 6); length > 0; length--)
    for (let start = 0; start + length <= words.length; start++) {
      const span = words.slice(start, start + length);
      if (!isName(span)) continue;
      const wanted = span.join('');
      const isExact = (bike: IndexedBike) => nameOf(bike).text === wanted;
      const bikes = /[a-z]/.test(wanted)
        ? candidates.filter((bike) => matches(bike, wanted))
        : candidates.filter(isExact);
      if (!bikes.length) continue;
      words.splice(start, length, '|');
      return {
        bikes: bikes.sort(
          (a, b) =>
            Number(isExact(b)) - Number(isExact(a)) ||
            (b.registrations ?? 0) - (a.registrations ?? 0),
        ),
        rest: words.join(' '),
      };
    }
  return undefined;
}
