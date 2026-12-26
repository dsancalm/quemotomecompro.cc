import type { IndexedBike } from '~/catalog/schema';
import { type Comparison, compare } from './compare';
import { interpret } from './interpret';
import { findMentions } from './mentions';
import { fullName, joinExactName, yearRange } from './names';
import { chooseFor, type Recommendation, recommend } from './recommend';
import { normalize } from './text';

export const MAX_QUERY_LENGTH = 200;
const MAX_COMPARED = 4;

/** Motes que no están en el nombre del modelo. */
const withoutNicknames = (text: string) =>
  text
    .replace(/\b(?:honda )?scoopy(?: ?sh(?![a-z]))?/g, 'honda sh')
    .replace(/\bhusky\b/g, 'husqvarna');

export type Answer = Recommendation | Comparison;

function tryCompare(
  text: string,
  catalog: IndexedBike[],
): Comparison | undefined {
  const { bikes, notices, unknown, rest } = findMentions(text, catalog);
  const isAsked = /\b(?:contra|frente al?|compar[a-z]*|diferencias?)\b/.test(
    text,
  );
  const isComparison =
    bikes.length > 1 ||
    /\b(?:vs|versus)\b/.test(text) ||
    (isAsked && bikes.length > 0 && unknown.length > 0);
  if (!isComparison) return undefined;

  const distinct = [...new Set(bikes)];
  const compared = distinct.slice(0, MAX_COMPARED);
  const comparison = compare(compared);
  const { criteria } = interpret(rest.join(' | '), []);
  if (criteria.length && compared.length > 1)
    comparison.summary.push(chooseFor(criteria, compared));
  comparison.summary.push(...new Set(notices));
  if (distinct.length > MAX_COMPARED)
    comparison.summary.push(
      `Solo comparo ${MAX_COMPARED} motos a la vez: he usado las primeras.`,
    );
  const [only] = distinct;
  if (only && distinct.length === 1)
    comparison.summary.push(
      bikes.length > 1
        ? `Has escrito la misma moto más de una vez: la ${fullName(only)} (${yearRange(only)}).`
        : 'Hacen falta al menos dos motos para comparar.',
    );
  return comparison;
}

export function answer(query: string, catalog: IndexedBike[]): Answer {
  const text = joinExactName(
    withoutNicknames(normalize(query.slice(0, MAX_QUERY_LENGTH))),
    catalog,
  );
  const comparison = tryCompare(text, catalog);
  if (comparison?.bikes.length) return comparison;
  const request = interpret(text, catalog);
  // "naked vs trail" compara tipos, no modelos: se responde como descripción.
  return comparison && !request.criteria.length
    ? comparison
    : recommend(request, catalog);
}
