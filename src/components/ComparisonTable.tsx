import type { IndexedBike } from '~/catalog/schema';
import { yearRange } from '~/search/bikes';
import type { Comparison } from '~/search/compare';

/** Todos los datos, uno por fila, con lo mejor de cada una señalado. */
export default function ComparisonTable({
  bikes,
  rows,
}: Pick<Comparison, 'bikes' | 'rows'>) {
  const isSame = (values: (string | undefined)[]) => new Set(values).size === 1;
  return (
    <div className="facts">
      <div className="heading">
        <h2>Dato a dato</h2>
        {bikes.length > 1 && (
          <label className="switch">
            <input type="checkbox" />
            Solo lo que cambia
          </label>
        )}
      </div>
      <section
        className="sheet"
        aria-label="Tabla comparativa"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: se desplaza de lado con el teclado.
        tabIndex={0}
      >
        <table data-bikes={bikes.length}>
          <thead>
            <tr>
              <td />
              {bikes.map((bike) => (
                <th key={bike.id} scope="col">
                  <Name bike={bike} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, values, best }) => (
              <tr key={label} data-same={isSame(values)}>
                <th scope="row">{label}</th>
                {bikes.map(({ id }, index) => (
                  <td
                    key={id}
                    data-best={best.includes(index)}
                    data-missing={values[index] === undefined}
                    className="first-letter:uppercase"
                  >
                    {values[index] ?? 'Sin dato'}
                    {best.includes(index) && (
                      <>
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M4 10.5l4 4 8-9" />
                        </svg>
                        <span className="sr-only"> (la mejor)</span>
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

/** Con los años: es lo que distingue dos generaciones del mismo modelo. */
function Name({ bike }: { bike: IndexedBike }) {
  return (
    <>
      <span>{bike.brand}</span> {bike.model} <small>{yearRange(bike)}</small>
    </>
  );
}
