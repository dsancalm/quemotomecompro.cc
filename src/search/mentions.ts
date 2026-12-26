import type { IndexedBike } from '~/catalog/schema';
import {
  brandPattern,
  findBrands,
  findModel,
  fullName,
  generationsOf,
  isFiller,
  modelKey,
  withoutBrand,
  yearRange,
} from './names';
import { atoms, joinList } from './text';

interface Mentions {
  /** Las motos citadas, en el orden del texto y con repetidas. */
  bikes: IndexedBike[];
  /** Lo que se ha supuesto o no se ha encontrado, para decírselo al usuario. */
  notices: string[];
  /** Nombres que no están en el catálogo. */
  unknown: string[];
  /** El texto que no es el nombre de ninguna moto. */
  rest: string[];
}

const SIDES = /\b(?:vs|versus|contra|frente al?)\b\.?/;
// "Y-AMT" y "E-1" son parte de un nombre, igual que la barra de "SR/F".
const PARTS = /(?<!-)\b(?:con|y|e|o|u)\b(?!-| *$)|[,;&+]| [-/] /;
const LOOKS_LIKE_YEAR = /^(?:19|20)\d\d$/;

/** Si el número que acompaña al nombre no es de ese modelo ni su cilindrada, es otra moto. */
function hasNumber(bike: IndexedBike, number: string): boolean {
  const parts = atoms(bike.model);
  if (parts.includes(number)) return true;
  const { displacementCc } = bike.specs;
  return (
    displacementCc !== undefined &&
    !LOOKS_LIKE_YEAR.test(number) &&
    !parts.some((part) => /^\d{3,}$/.test(part)) &&
    Math.abs(displacementCc - Number(number)) <= Number(number) * 0.05
  );
}

const lastWord = /(?: |^)(\d{3,4})$/;
const firstWord = /^(?:(?:del?|ano) )*(\d{3,4})(?: |$)|^(\d\d?)$/;

function read(text: string, catalog: IndexedBike[], found: Mentions): void {
  const position = (name: string) => text.search(brandPattern(name));
  const [brand] = findBrands(text, catalog).sort(
    (a, b) => position(a) - position(b),
  );
  const match = brand
    ? findModel(withoutBrand(text, brand), catalog, {
        brands: [brand],
        numbers: true,
      })
    : findModel(text, catalog);
  if (!match) {
    found.rest.push(text);
    return;
  }

  let { bikes, before, after } = match;
  let year: number | undefined;
  const take = (number: string | undefined) => {
    if (!number) return '';
    const same = bikes.filter((bike) => hasNumber(bike, number));
    if (!same.length && LOOKS_LIKE_YEAR.test(number)) year = Number(number);
    else bikes = same;
    return '|';
  };
  before = before.replace(lastWord, (_, number) => take(number));
  after = after.replace(firstWord, (_, number, short) => take(number ?? short));

  read(before, catalog, found);
  const inYear = bikes.find(
    ({ yearFrom, yearTo }) => year && yearFrom <= year && year <= yearTo,
  );
  const [likeliest] = bikes;
  const closest = inYear ?? likeliest;
  if (likeliest && closest) {
    const generations = generationsOf(closest, bikes);
    // Una generación con cuatro matrículas sueltas suele ser un error de fechas.
    const latest = generations.find(
      ({ registrations = 0 }) =>
        registrations >= (closest.registrations ?? 0) * 0.02,
    );
    const bike = inYear ?? latest ?? closest;
    found.bikes.push(bike);
    const name = `la ${fullName(bike)}`;
    if (year && !inYear)
      found.notices.push(
        `No tengo ${name} de ${year}: uso la de ${yearRange(bike)}.`,
      );
    if (
      !(match.isExact && modelKey(bike) === modelKey(likeliest)) &&
      bikes.some((other) => modelKey(other) !== modelKey(bike))
    )
      found.notices.push(
        `Hay varios modelos con ese nombre: uso ${name}. Escribe el nombre completo para elegir otro.`,
      );
  } else found.unknown.push(clean(text));
  read(after, catalog, found);
}

const clean = (text: string) =>
  (text.match(/[a-z\d/.-]+/g) ?? [])
    .filter((word) => !isFiller(word))
    .join(' ');

export function findMentions(text: string, catalog: IndexedBike[]): Mentions {
  const found: Mentions = { bikes: [], notices: [], unknown: [], rest: [] };
  const names = text
    .replace(/\b(?:compar[a-z]*|diferencias?)\b/g, '|')
    .replace(/(\d) ?cc\b/g, '$1')
    .replace(
      /\b\d+(?:\.\d+)? ?(?:cv|kw|kg|km\/h|km|caballos|kilos|litros|euros)\b|\ba[12]\b/g,
      (words) => {
        found.rest.push(words);
        return '|';
      },
    );
  for (const side of names.split(SIDES)) {
    const known = found.bikes.length + found.unknown.length;
    for (const part of side.split(PARTS)) read(part, catalog, found);
    const isUnknown = found.bikes.length + found.unknown.length === known;
    if (isUnknown && !isFiller(side)) found.unknown.push(clean(side));
  }
  if (found.unknown.length)
    found.notices.push(explainUnknown(found.unknown, catalog));
  return found;
}

function explainUnknown(unknown: string[], catalog: IndexedBike[]): string {
  const brands = unknown.flatMap((name) => {
    const [brand] = findBrands(name, catalog);
    return brand && isFiller(withoutBrand(name, brand)) ? [brand] : [];
  });
  if (brands.length === unknown.length)
    return `Para comparar necesito el modelo, además de la marca: ${joinList(brands)}.`;
  const names = unknown.map((name) => `«${name}»`);
  return `No encuentro en el catálogo: ${names.join(', ')}. Revisa el nombre o escribe también la marca.`;
}
