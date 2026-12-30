import type { IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import { type Filters, select } from '~/explore/filters';
import { listActive } from './ActiveFilters';

export interface Reason {
  title: string;
  details: string;
}

interface Props {
  /** Motos entre las que se filtra: el catálogo o la respuesta a la búsqueda. */
  pool: IndexedBike[];
  filters: Filters;
  /** Aviso de las motos que se descartan porque les falta un dato. */
  missing: string | undefined;
  /** Por qué la búsqueda no encuentra ninguna moto, aunque se quiten los filtros. */
  reason: Reason | undefined;
  onFilter: (filters: Filters) => void;
  onClear: () => void;
}

/** Sin resultados se ofrece quitar solo los filtros que devuelven alguna moto. */
export default function NoMatches({
  pool,
  filters,
  missing,
  reason,
  onFilter,
  onClear,
}: Props) {
  const asked = listActive(filters);
  const options = asked
    .map((one) => ({ ...one, count: select(pool, one.without).bikes.length }))
    .filter(({ count }) => count);
  let advice = 'Prueba a escribirlo de otra forma.';
  if (options.length) advice = 'Prueba a quitar uno de los filtros:';
  else if (asked.length)
    advice = 'Prueba a quitar varios filtros o a escribirlo de otra forma.';
  return (
    <div className="empty">
      <h2>{reason?.title ?? 'Ninguna moto cumple todo'}</h2>
      {reason?.details && <p>{reason.details}</p>}
      {missing && <p>{missing}</p>}
      <p>{advice}</p>
      {options.length > 0 && (
        <ul>
          {options.map(({ key, text, without, count }) => (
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
      )}
      <button type="button" className="link" onClick={onClear}>
        Quitarlo todo y ver el catálogo entero
      </button>
    </div>
  );
}
