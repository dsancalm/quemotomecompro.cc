import { indexed } from '~/catalog';
import { type Filters, select } from './filters';
import { rankByWeights, type Weights } from './ranking';

/**
 * Motos que ya van escritas en la página, para que se vean sin esperar al catálogo. Con más, el
 * navegador tarda más en poner en marcha los filtros y el buscador.
 */
const SHOWN = 12;

/** Lo que la lista enseña al abrirla. `skip` son las motos que la página ya enseña antes. */
export function initialFor(filters: Filters, weights: Weights, skip = 0) {
  const { bikes, facets } = select(indexed, filters);
  return {
    bikes: rankByWeights(bikes, weights).slice(0, skip + SHOWN),
    total: bikes.length,
    facets,
  };
}
