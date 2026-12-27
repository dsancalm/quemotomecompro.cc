import type { ReactNode } from 'react';
import { yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import type { Comparison } from '~/search/compare';
import BikeShot from './BikeShot';

// En el móvil la tabla se coloca como una rejilla, y Safari deja entonces de leerla como tabla.
const as = (role: string) => ({ role });

/** Todos los datos, uno por fila, con lo mejor de cada una señalado. */
export default function ComparisonTable({
  bikes,
  rows,
  baseUrl,
}: Pick<Comparison, 'bikes' | 'rows'> & { baseUrl: string }) {
  const isSame = (values: (string | undefined)[]) => new Set(values).size === 1;
  return (
    <div className="facts">
      <div className="heading">
        <h2>Todos los datos</h2>
        {bikes.length > 1 && (
          <label className="switch">
            <input type="checkbox" />
            Mostrar solo las diferencias
          </label>
        )}
      </div>
      <section className="sheet" aria-label="Tabla comparativa">
        <table {...as('table')} data-bikes={bikes.length}>
          <thead>
            <tr {...as('row')}>
              <td />
              {bikes.map((bike) => (
                <th key={bike.id} scope="col" {...as('columnheader')}>
                  <BikeShot bike={bike} baseUrl={baseUrl} />
                  <Name bike={bike} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, values, best }) => (
              <tr key={label} {...as('row')} data-same={isSame(values)}>
                <th scope="row" {...as('rowheader')}>
                  {label}
                </th>
                {bikes.map(({ id }, index) => (
                  <td
                    key={id}
                    {...as('cell')}
                    data-best={best.includes(index)}
                    data-missing={values[index] === undefined}
                    className="first-letter:uppercase"
                  >
                    <Value text={values[index] ?? 'Sin dato'}>
                      {best.includes(index) && (
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M4 10.5l4 4 8-9" />
                        </svg>
                      )}
                    </Value>
                    {best.includes(index) && (
                      <span className="sr-only"> (la mejor)</span>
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

/** La señal va pegada a la cifra; lo que hay entre paréntesis, «(92,2 kW)», puede bajar a otra línea. */
function Value({ text, children }: { text: string; children: ReactNode }) {
  const [, figure, unit, aside] =
    /^([\d.,]+) ([^(]+?)( \(.+\))?$/.exec(text) ?? [];
  if (!figure)
    return (
      <>
        {text}
        {children}
      </>
    );
  return (
    <>
      <span className="value">
        {figure}{' '}
        <small>
          {unit}
          {children}
        </small>
      </span>
      {aside && <small className="aside">{aside}</small>}
    </>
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
