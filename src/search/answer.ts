import type { IndexedBike } from '~/catalog/schema';
import { type Comparison, compare } from './compare';
import { interpret } from './interpret';
import { findBrand, findModel } from './names';
import { type Recommendation, recommend } from './recommend';
import { atoms, normalize } from './text';

export const MAX_QUERY_LENGTH = 200;
export const MAX_COMPARED = 4;

export type Answer = Recommendation | Comparison;

const VERSUS = /\b(?:vs|versus|contra|frente al?)\b\.?/;
const COMPARE = /\b(?:compar[a-z]*|diferencias?)\b(?: (?:entre|de|a))?/;
const SEPARATOR = /\b(?:vs|versus|contra|frente al?|con|y|e|o|u)\b\.?|[,;/&]/;

/** La generación vigente en el año citado o, si no se cita, la más reciente. */
function findOne(
  name: string,
  catalog: IndexedBike[],
): IndexedBike | undefined {
  const year = Number(/\b(?:19|20)\d\d\b/.exec(name)?.[0]);
  const text = name.replace(/\b(?:19|20)\d\d\b/, '|');
  const brand = findBrand(atoms(text), catalog);
  const withoutBrand = brand
    ? atoms(brand).reduce((rest, atom) => rest.replace(atom, '|'), text)
    : text;
  const [first, ...others] =
    findModel(withoutBrand, catalog, brand)?.bikes ?? [];
  if (!first) return undefined;
  const generations = [
    first,
    ...others.filter(
      ({ brand, model }) => brand === first.brand && model === first.model,
    ),
  ].sort((a, b) => b.yearTo - a.yearTo);
  return (
    generations.find(
      ({ yearFrom, yearTo }) => yearFrom <= year && year <= yearTo,
    ) ?? generations[0]
  );
}

function tryCompare(
  query: string,
  catalog: IndexedBike[],
): Comparison | undefined {
  const text = normalize(query);
  const names = text
    .replace(COMPARE, '')
    .split(SEPARATOR)
    .map((name) => name.trim())
    .filter(Boolean);
  if (names.length < 2) return undefined;
  const found = names.map((name) => findOne(name, catalog));
  const bikes = [...new Set(found.filter((bike) => bike !== undefined))];
  const isExplicit =
    VERSUS.test(text) || (COMPARE.test(text) && bikes.length > 0);
  if (!isExplicit && found.includes(undefined)) return undefined;
  const notFound = names.filter((_, index) => !found[index]);
  const comparison = compare(bikes.slice(0, MAX_COMPARED), notFound);
  if (bikes.length > MAX_COMPARED)
    comparison.summary.push(
      `Solo comparo ${MAX_COMPARED} motos a la vez: he usado las primeras.`,
    );
  return comparison;
}

export function answer(query: string, catalog: IndexedBike[]): Answer {
  const text = query.slice(0, MAX_QUERY_LENGTH);
  return (
    tryCompare(text, catalog) ?? recommend(interpret(text, catalog), catalog)
  );
}
