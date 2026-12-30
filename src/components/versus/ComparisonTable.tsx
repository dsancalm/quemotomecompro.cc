import type { CSSProperties, ReactNode } from 'react';
import { yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { Checkbox } from '~/components/ui/checkbox';
import type { Comparison } from '~/search/compare';

// En el móvil, la tabla se presenta como una rejilla y Safari deja de anunciarla como tabla. Los
// roles lo evitan.
const as = (role: string) => ({ role });

/** Tabla con todos los datos, uno por fila, en la que se señala el mejor valor de cada uno. */
export default function ComparisonTable({
  bikes,
  rows,
}: Pick<Comparison, 'bikes' | 'rows'>) {
  // La falta de un dato no es una diferencia.
  const isSame = (values: (string | undefined)[]) =>
    new Set(values.filter((value) => value !== undefined)).size < 2;
  return (
    <div className="facts">
      <div className="heading">
        <h2>Todos los datos</h2>
        {bikes.length > 1 && (
          // biome-ignore lint/a11y/noLabelWithoutControl: la casilla está dentro.
          <label className="switch">
            <Checkbox />
            Mostrar solo las diferencias
          </label>
        )}
      </div>
      <table
        {...as('table')}
        style={{ '--bikes': bikes.length } as CSSProperties}
      >
        <thead {...as('rowgroup')}>
          <tr {...as('row')}>
            <td {...as('cell')} />
            {bikes.map((bike) => (
              <th key={bike.id} scope="col" {...as('columnheader')}>
                <Name bike={bike} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody {...as('rowgroup')}>
          {rows.map(({ label, values, best, shares }) => (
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
                  {bikes.length > 1 && shares?.[index] && (
                    <i
                      aria-hidden="true"
                      style={{ '--share': shares[index] } as CSSProperties}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * La señal se mantiene junto a la cifra. El texto entre paréntesis, como «(92,2 kW)», puede pasar a
 * otra línea.
 */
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

/** Incluye los años, que permiten distinguir dos generaciones del mismo modelo. */
function Name({ bike }: { bike: IndexedBike }) {
  return (
    <>
      <span>{bike.brand}</span> {bike.model} <small>{yearRange(bike)}</small>
    </>
  );
}
