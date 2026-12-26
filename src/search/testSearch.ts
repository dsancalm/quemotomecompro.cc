import type { IndexedBike } from '~/catalog/schema';
import { answer } from './answer';
import type { Comparison } from './compare';
import type { Recommendation } from './recommend';
import { testBikes } from './testBikes';

/** Las consultas de los tests: fallan si no se responden con lo que se espera. */
export function recommend(query: string, catalog = testBikes): Recommendation {
  const result = answer(query, catalog);
  if (result.kind !== 'recommendation')
    throw new Error(`«${query}» se ha entendido como comparativa`);
  return result;
}

export function compare(query: string, catalog = testBikes): Comparison {
  const result = answer(query, catalog);
  if (result.kind !== 'comparison')
    throw new Error(`«${query}» no se ha entendido como comparativa`);
  return result;
}

/** Los modelos que cumplen todo lo que se pide. */
export const matching = (query: string) =>
  recommend(query)
    .candidates.filter(({ misses }) => !misses.length)
    .map(({ bike }) => bike.model);

/** Los modelos de la respuesta, sea una recomendación o una comparativa. */
export function modelsFor(query: string, catalog: IndexedBike[]): string[] {
  const result = answer(query, catalog);
  const bikes =
    result.kind === 'comparison'
      ? result.bikes
      : result.candidates.map(({ bike }) => bike);
  return bikes.map(({ model }) => model);
}

/** Una moto de prueba de la que solo importan los datos que se indican. */
export const like = (
  brand: string,
  model: string,
  data: Partial<IndexedBike> = {},
): IndexedBike => ({
  ...(testBikes[0] as IndexedBike),
  id: `${brand}-${model}-${data.yearTo}`,
  brand,
  model,
  ...data,
});
