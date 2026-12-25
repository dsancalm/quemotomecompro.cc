import type { IndexedBike } from '~/catalog/schema';

export const MAX_QUERY_LENGTH = 200;
export const MAX_COMPARED = 4;

export interface Answer {
  kind: 'recommendation' | 'comparison';
  bikes: IndexedBike[];
  summary: string;
}

const normalize = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]/g, '');

const fullName = (bike: IndexedBike) => `${bike.brand} ${bike.model}`;

function findByName(name: string, bikes: IndexedBike[]) {
  const wanted = normalize(name);
  if (!wanted) return [];
  return bikes
    .filter((bike) => normalize(fullName(bike)).includes(wanted))
    .sort((a, b) => (b.registrations ?? 0) - (a.registrations ?? 0));
}

// shortcut: solo encuentra por nombre y el resumen lista las motos; lo
// sustituye el buscador por necesidades con la misma firma.
export function answer(query: string, catalog: IndexedBike[]): Answer {
  const names = query.split(/\s+(?:vs\.?|versus|contra)\s+/i);
  if (names.length > 1) {
    const bikes = names
      .slice(0, MAX_COMPARED)
      .flatMap((name) => findByName(name, catalog).slice(0, 1));
    return {
      kind: 'comparison',
      bikes,
      summary: `Comparativa: ${bikes.map(fullName).join(', ')}.`,
    };
  }
  const bikes = findByName(query, catalog);
  return {
    kind: 'recommendation',
    bikes,
    summary: bikes.length
      ? `Coinciden ${bikes.length} motos.`
      : 'No hay ninguna moto que encaje.',
  };
}
