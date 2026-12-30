import type { IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import { type Filters, select } from '~/explore/filters';
import { listActive } from './ActiveFilters';

interface Props {
  /** Motos entre las que se filtra: el catálogo o la respuesta a la búsqueda. */
  pool: IndexedBike[];
  filters: Filters;
  onFilter: (filters: Filters) => void;
  onClear: () => void;
}

/** Sin resultados se ofrece quitar solo los filtros que devuelven alguna moto. */
export default function NoMatches({ pool, filters, onFilter, onClear }: Props) {
  const asked = listActive(filters);
  return (
    <div className="empty">
      <h2>Ninguna moto cumple todo</h2>
      <p>
        {asked.length
          ? 'Prueba a quitar uno de los filtros:'
          : 'Prueba a escribirlo de otra forma o usa los filtros.'}
      </p>
      <ul>
        {asked
          .map((one) => ({
            ...one,
            count: select(pool, one.without).bikes.length,
          }))
          .filter(({ count }) => count)
          .map(({ key, text, without, count }) => (
            <li key={key + text}>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => onFilter(without)}
              >
                Quitar «{text}» <small>({formatNumber(count)})</small>
              </button>
            </li>
          ))}
      </ul>
      <button type="button" className="link" onClick={onClear}>
        Quitarlo todo y ver el catálogo entero
      </button>
    </div>
  );
}
