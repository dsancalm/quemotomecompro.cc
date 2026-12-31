import type { CSSProperties } from 'react';
import { shownOf } from '~/bike/figures';
import { toneOf } from '~/catalog/drawings';
import type { IndexedBike } from '~/catalog/schema';
import { formatNumber, specLabel } from '~/catalog/specs';
import { Checkbox } from '~/components/ui/checkbox';
import { type Comparison, TIE } from '~/search/compare';
import { versionsOf } from './advice';
import { shadesOf } from './shades';

type Row = Comparison['rows'][number];

// En el móvil, la tabla se presenta como una rejilla y Safari deja de anunciarla como tabla. Los
// roles lo evitan.
const as = (role: string) => ({ role });

/**
 * Datos que se dibujan. En los demás, como el peso o el precio, las barras saldrían casi iguales o
 * ganaría la más corta, y la diferencia se entiende mejor escrita.
 */
const DRAWN = (['powerKw', 'torqueNm', 'topSpeedKmh'] as const).map(specLabel);

/** Kilos que mueve cada caballo. Es el único dato de la tabla que no está en las fichas. */
function ratioRow(bikes: IndexedBike[]): Row[] {
  // Con los caballos que se leen en la tabla y en la ficha, para que la división cuadre.
  const ratios = bikes.map((bike) => {
    const power = shownOf('powerKw', bike);
    return bike.specs.weightKg && power && bike.specs.weightKg / power;
  });
  const known = ratios.filter((ratio) => ratio !== undefined);
  if (!known.length) return [];
  const limit = Math.min(...known) * (1 + TIE);
  const best = ratios.flatMap((ratio, index) =>
    ratio && ratio <= limit ? [index] : [],
  );
  return [
    {
      label: 'Peso por caballo',
      values: ratios.map((ratio) =>
        ratio ? `${formatNumber(ratio)} kg/CV` : undefined,
      ),
      best:
        known.length === bikes.length && best.length < known.length ? best : [],
      shares: ratios,
    },
  ];
}

/** Cifra que se lee en la celda. Las diferencias salen de ella, para que siempre cuadren. */
const FIGURE = /^([\d.,]+) ([^(]+?)( \(.+\))?$/;
const unitIn = (text = '') => FIGURE.exec(text)?.[2];
const numberIn = (text = '') =>
  Number(FIGURE.exec(text)?.[1]?.replaceAll('.', '').replace(',', '.'));

/** Lo que se dice bajo la cifra de una moto: que gana, que empata o cuánto le falta. */
function noteFor({ values, best, shares }: Row, index: number) {
  // Si falta el dato de alguna o no se le aplica, no se sabe cuál es la mejor.
  if (!shares || values.length < 2) return;
  if (!values.every((value) => value && FIGURE.test(value))) return;
  // La lista queda vacía cuando empatan todas.
  if (!best.length) return new Set(values).size > 1 ? 'Empate' : undefined;
  if (best.includes(index)) return best.length > 1 ? 'Empate' : 'La mejor';
  const rivals = best.map((one) => numberIn(values[one]));
  const own = numberIn(values[index]);
  // La referencia es la mejor de todas, que es la más lejana a esta.
  const top =
    own > Math.max(...rivals) ? Math.min(...rivals) : Math.max(...rivals);
  return `${own > top ? '+' : '−'}${formatNumber(Math.abs(own - top))}`;
}

/** Tabla con todos los datos, uno por fila, en la que se señala el mejor valor de cada uno. */
export default function ComparisonTable({
  bikes,
  rows,
}: Pick<Comparison, 'bikes' | 'rows'>) {
  const isMany = bikes.length > 1;
  const power = rows.findIndex(({ label }) => label === specLabel('powerKw'));
  const all = [
    ...rows.slice(0, power + 1),
    ...ratioRow(bikes),
    ...rows.slice(power + 1),
  ];
  const isAlone = ({ values }: Row) =>
    isMany && values.filter((value) => value !== undefined).length < 2;
  const lonely = all.filter(isAlone);
  const shared = all.filter((row) => !isAlone(row));
  const hasTies = shared.some((row) =>
    bikes.some((_, index) => noteFor(row, index) === 'Empate'),
  );
  return (
    <div className="facts wrap">
      <div className="heading">
        <h2>Todos los datos</h2>
        {isMany && (
          // biome-ignore lint/a11y/noLabelWithoutControl: la casilla está dentro.
          <label className="switch">
            <Checkbox />
            Mostrar solo las diferencias
          </label>
        )}
      </div>
      {hasTies && (
        <p className="basis">
          Se marca empate cuando la diferencia con la mejor no pasa del 3 %, o
          del 1,5 % en la altura del asiento.
        </p>
      )}
      <Table name="Todos los datos" bikes={bikes} rows={shared} />
      {lonely.length > 0 && (
        <details className="lonely">
          <summary>
            {lonely.length > 1
              ? `Ver ${lonely.length} datos que solo constan de una moto`
              : 'Ver un dato que solo consta de una moto'}
          </summary>
          <Table
            name="Datos que solo constan de una moto"
            bikes={bikes}
            rows={lonely}
          />
        </details>
      )}
    </div>
  );
}

function Table({
  name,
  bikes,
  rows,
}: Pick<Comparison, 'bikes' | 'rows'> & { name: string }) {
  const shades = shadesOf(bikes);
  const versions = versionsOf(bikes);
  // La falta de un dato no es una diferencia.
  const isSame = (values: Row['values']) =>
    new Set(values.filter((value) => value !== undefined)).size < 2;
  return (
    <table
      {...as('table')}
      aria-label={name}
      data-bikes={bikes.length}
      style={{ '--bikes': bikes.length } as CSSProperties}
    >
      <thead {...as('rowgroup')}>
        <tr {...as('row')}>
          <td {...as('cell')} />
          {bikes.map((bike, index) => (
            <th
              key={bike.id}
              scope="col"
              {...as('columnheader')}
              className={`tone-${toneOf(bike)}`}
              data-shade={shades[index]}
            >
              {/* Los años permiten distinguir dos generaciones del mismo modelo. */}
              <span>{bike.brand}</span> {bike.model.replaceAll(' /', '\u00a0/')}{' '}
              <small>{versions[index]}</small>
            </th>
          ))}
        </tr>
      </thead>
      <tbody {...as('rowgroup')}>
        {rows.map((row) => {
          const { label, values, shares } = row;
          const unit = values.map(unitIn).find(Boolean);
          return (
            <tr key={label} {...as('row')} data-same={isSame(values)}>
              <th scope="row" {...as('rowheader')}>
                {label}
                {unit && (
                  <span className="unit" aria-hidden="true">
                    , {unit}
                  </span>
                )}
              </th>
              {bikes.map((bike, index) => {
                const note = noteFor(row, index);
                return (
                  <td
                    key={bike.id}
                    {...as('cell')}
                    data-best={note === 'La mejor' || note === 'Empate'}
                    data-missing={values[index] === undefined}
                    className={`tone-${toneOf(bike)}`}
                  >
                    <Value text={values[index]} />
                    {note && (
                      <span className="note">
                        {' '}
                        {note === 'La mejor' && (
                          <svg viewBox="0 0 20 20" aria-hidden="true">
                            <path d="M4 10.5l4 4 8-9" />
                          </svg>
                        )}
                        {note}
                        {/\d/.test(note) && <small> {unit}</small>}
                      </span>
                    )}
                    {bikes.length > 1 &&
                      DRAWN.includes(label) &&
                      shares?.[index] && (
                        <i
                          aria-hidden="true"
                          style={{ '--share': shares[index] } as CSSProperties}
                        />
                      )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** El texto entre paréntesis, como «(92,2 kW)», puede pasar a otra línea. */
function Value({ text }: { text: string | undefined }) {
  if (text === undefined)
    return (
      <>
        <span aria-hidden="true">–</span>
        <span className="sr-only">Sin dato</span>
      </>
    );
  const [, figure, unit, aside] = FIGURE.exec(text) ?? [];
  if (!figure) return <span className="words">{text}</span>;
  return (
    <>
      <span className="value">
        {figure} <small>{unit}</small>
      </span>
      {aside && <small className="aside">{aside}</small>}
    </>
  );
}
