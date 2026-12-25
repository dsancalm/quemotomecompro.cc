import type { IndexedBike } from '~/catalog/schema';
import type { Criterion } from './criteria';
import type { Request } from './interpret';
import { fullName, yearRange } from './names';
import { formatNumber, joinList } from './text';

const MAX_RESULTS = 12;
/** Con menos resultados exactos que estos, se completa con los que se acercan. */
const ENOUGH = 6;

export interface Candidate {
  bike: IndexedBike;
  /** Datos de la moto que responden a lo pedido. */
  facts: string[];
  /** Requisitos que no cumple o que no se pueden comprobar. */
  misses: string[];
}

export interface Recommendation {
  kind: 'recommendation';
  /** Cómo se ha entendido la búsqueda. */
  criteria: string[];
  /** Cuántas motos cumplen todos los requisitos, aunque no quepan en la lista. */
  total: number;
  candidates: Candidate[];
  summary: string[];
}

interface Ranked {
  bike: IndexedBike;
  misses: string[];
  score: number;
}

function rank(bike: IndexedBike, { criteria }: Request): Ranked {
  const misses: string[] = [];
  let points = 0;
  let weights = 0;
  for (const { label, required, weight, score } of criteria) {
    const value = score(bike);
    if (required && value !== 1)
      misses.push(value === undefined ? `Sin dato: ${label}` : label);
    points += weight * (value ?? 0);
    weights += weight;
  }
  // Redondear deja que la popularidad decida entre motos casi igual de adecuadas.
  const score = weights ? Math.round((points / weights) * 20) : 0;
  return { bike, misses, score };
}

const byFit = (a: Ranked, b: Ranked) =>
  a.misses.length - b.misses.length ||
  b.score - a.score ||
  (b.bike.registrations ?? 0) - (a.bike.registrations ?? 0) ||
  b.bike.yearTo - a.bike.yearTo;

export function recommend(
  request: Request,
  catalog: IndexedBike[],
): Recommendation {
  const { criteria, brand, named } = request;
  const labels = [
    ...(brand ? [`Marca: ${brand}`] : []),
    ...criteria.map(({ label }) => label),
  ];
  if (!labels.length && !named)
    return {
      kind: 'recommendation',
      criteria: [],
      total: 0,
      candidates: [],
      summary: [explainNothingUnderstood(request)],
    };

  const pool =
    named ?? catalog.filter((bike) => !brand || bike.brand === brand);
  const ranked = pool.map((bike) => rank(bike, request));
  // Con nombre propio, el orden de coincidencia del nombre ya es el bueno.
  if (criteria.length || !named) ranked.sort(byFit);
  const distinct = named ? ranked : onePerModel(ranked);
  const total = distinct.filter(({ misses }) => !misses.length).length;
  const isEnough = total >= ENOUGH;
  const tolerated = isEnough ? 0 : Math.max(1, distinct[0]?.misses.length ?? 0);
  const candidates = distinct
    .filter(({ misses }) => misses.length <= tolerated)
    .slice(0, isEnough || !total ? MAX_RESULTS : ENOUGH)
    .map(({ bike, misses }) => ({
      bike,
      facts: factsFor(bike, criteria),
      misses,
    }));
  return {
    kind: 'recommendation',
    criteria: [...new Set(labels)],
    total,
    candidates,
    summary: summarize(request, candidates, total),
  };
}

const factsFor = (bike: IndexedBike, criteria: Criterion[]) => [
  ...new Set(criteria.flatMap(({ fact }) => fact(bike) ?? [])),
];

/** Deja solo la generación que mejor encaja de cada modelo. */
function onePerModel(ranked: Ranked[]): Ranked[] {
  const seen = new Set<string>();
  return ranked.filter(({ bike }) => {
    const name = fullName(bike);
    return !seen.has(name) && seen.add(name);
  });
}

const explainNothingUnderstood = ({ unsupported }: Request) =>
  unsupported.length
    ? `El catálogo no tiene datos sobre ${joinList(unsupported)}. Prueba con la cilindrada, el tipo de moto, el uso o tu estatura.`
    : 'No he entendido qué buscas. Prueba con la cilindrada, el tipo de moto, el uso, tu estatura o el nombre de un modelo.';

function summarize(
  { criteria, named, unsupported }: Request,
  candidates: Candidate[],
  total: number,
): string[] {
  const [first, ...others] = candidates;
  if (!first) return ['No hay ninguna moto que encaje.'];
  const summary: string[] = [];
  if (criteria.some(({ required }) => required))
    summary.push(
      total
        ? `${formatNumber(total)} ${total === 1 ? 'modelo cumple' : 'modelos cumplen'} todo lo que pides.`
        : 'Ninguna moto cumple todo lo que pides con los datos que tengo. Estas son las que más se acercan.',
    );
  else if (named)
    summary.push(
      `${formatNumber(total)} ${total === 1 ? 'moto coincide' : 'motos coinciden'} con ese nombre.`,
    );

  const facts = first.facts.length ? `: ${joinList(first.facts)}` : '';
  summary.push(
    `La que mejor encaja es la ${fullName(first.bike)} (${yearRange(first.bike)})${facts}.`,
  );
  const next = others
    .filter(({ misses }) => misses.length === first.misses.length)
    .slice(0, 2)
    .map(({ bike }) => `la ${fullName(bike)}`);
  if (next.length && !named) summary.push(`Después, ${joinList(next)}.`);

  const unknown = criteria
    .filter(({ required }) => !required)
    .flatMap(({ label, score }) => {
      const count = candidates.filter(
        ({ bike }) => score(bike) === undefined,
      ).length;
      return count ? [`«${label}» en ${count} de ${candidates.length}`] : [];
    });
  if (unknown.length)
    summary.push(`Me faltan datos para valorar ${joinList(unknown)}.`);
  if (unsupported.length)
    summary.push(
      `No puedo tener en cuenta ${joinList(unsupported)}: el catálogo no lo recoge.`,
    );
  return summary;
}
