import { indexed } from '~/catalog';
import { type Filters, select } from './filters';
import { rankByWeights, type Weights } from './ranking';

/** Motos que ya van escritas en la página, para que se vean sin esperar al catálogo. */
const SHOWN = 24;

export function initialFor(filters: Filters, weights: Weights) {
  const { bikes, facets } = select(indexed, filters);
  return {
    bikes: rankByWeights(bikes, weights).slice(0, SHOWN),
    total: bikes.length,
    facets,
  };
}
