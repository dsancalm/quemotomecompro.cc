import { useEffect, useState } from 'react';
import { cardFigures, type FigureSpec, figureOf } from '~/bike/figures';
import { fullName, yearRange } from '~/catalog/names';
import { CATEGORY_NAMES, isInapplicable } from '~/catalog/specs';
import { markButtons } from '~/garage';
import type { Recommendation } from '~/search/recommend';
import BikeCard from './BikeCard';
import CompareButton from './CompareButton';
import { painted, transition } from './transition';

interface Props {
  result: Recommendation;
  baseUrl: string;
}

/** Criterios de ordenación, con la indicación de si el valor mayor va primero. */
const ORDERS: { key: FigureSpec; label: string; isDescending?: true }[] = [
  { key: 'consumptionL100Km', label: 'Consumo' },
  { key: 'weightKg', label: 'Peso' },
  { key: 'powerKw', label: 'Potencia', isDescending: true },
  { key: 'seatHeightMm', label: 'Asiento' },
  { key: 'priceEur', label: 'Precio' },
];
/** Columnas de la tabla, cuyo título incluye la unidad. */
const HEADS: Partial<Record<FigureSpec, string>> = {
  displacementCc: 'cc',
  powerKw: 'CV',
  weightKg: 'kg',
  consumptionL100Km: 'l/100 km',
  seatHeightMm: 'Asiento, mm',
  priceEur: 'Nueva, €',
};
const COLUMNS = Object.keys(HEADS) as FigureSpec[];

type Candidates = Recommendation['candidates'];

/**
 * Motivos por los que encaja la moto, sin repetir las cifras visibles ni los requisitos que cumplen
 * todas.
 */
function Reasons({
  bike,
  facts,
  misses,
  criteria,
  first,
}: Candidates[number] & {
  criteria: string[];
  first: FigureSpec | undefined;
}) {
  const figures = cardFigures(bike, first).map(
    ({ value, unit }) => `${value} ${unit}`,
  );
  const shared = criteria.map((one) => one.replace(':', '').toLowerCase());
  const reasons = facts.filter(
    (fact) =>
      !shared.includes(fact.toLowerCase()) &&
      !figures.some((figure) => fact.includes(figure)),
  );
  return (
    <>
      {reasons.length > 0 && (
        <p className="reasons first-letter:uppercase">{reasons.join(', ')}</p>
      )}
      {misses.length > 0 && <p className="misses">{misses.join('; ')}</p>}
    </>
  );
}

/** Al volver de una ficha se conserva el estado de la lista. */
const save = (view: { order?: FigureSpec | undefined; isTable?: boolean }) =>
  history.replaceState({ ...history.state, ...view }, '');

/** Las motos sin el dato se colocan al final. */
function sortBy(candidates: Candidates, key: FigureSpec | undefined) {
  const order = ORDERS.find((one) => one.key === key);
  if (!order) return candidates;
  const value = ({ bike }: Candidates[number]) => {
    const figure = bike.specs[order.key];
    if (figure === undefined) return Infinity;
    return order.isDescending ? -figure : figure;
  };
  return candidates.toSorted((a, b) => value(a) - value(b) || 0);
}

export default function Recommendations({ result, baseUrl }: Props) {
  const [order, setOrder] = useState<FigureSpec | undefined>(
    history.state?.order,
  );
  const [isTable, setIsTable] = useState(Boolean(history.state?.isTable));
  // Los botones de comparar no detectan por sí solos si su moto ya se ha añadido.
  useEffect(() => markButtons());
  const { candidates, criteria } = result;
  const sorted = sortBy(candidates, order);
  const isMixed = new Set(candidates.map(({ bike }) => bike.category)).size > 1;
  const isPartial = candidates.some(({ misses }) => misses.length > 0);
  // El criterio solicitado se muestra junto al nombre.
  const columns = order
    ? [order, ...COLUMNS.filter((key) => key !== order)]
    : COLUMNS;

  return (
    <>
      {criteria.length > 0 && (
        <section className="understood">
          <h2>Criterios de la búsqueda</h2>
          <ul aria-label="Criterios de la búsqueda">
            {criteria.map((criterion) => (
              <li key={criterion}>{criterion}</li>
            ))}
          </ul>
        </section>
      )}
      {candidates.length > 0 && (
        <section className="results" aria-labelledby="results">
          <h2 id="results" className="sr-only">
            Resultados
          </h2>
          <div className="controls">
            <fieldset>
              <legend className="sr-only">Vista</legend>
              {['Fotos', 'Tabla'].map((label, index) => (
                <label key={label} className="pick">
                  <input
                    type="radio"
                    name="view"
                    checked={isTable === Boolean(index)}
                    onChange={() => {
                      save({ isTable: Boolean(index) });
                      setIsTable(Boolean(index));
                    }}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            <div className="orders">
              <fieldset>
                <legend className="sr-only">Ordenar por</legend>
                {/* Safari no permite colocar el título del grupo en línea con sus botones. */}
                <span aria-hidden="true">Ordenar por</span>
                {[{ key: undefined, label: 'Relevancia' }, ...ORDERS].map(
                  ({ key, label }) => (
                    <label key={label} className="pick">
                      <input
                        type="radio"
                        name="order"
                        // El botón se marca en cuanto se pulsa, porque la lista tarda más en
                        // cambiar.
                        defaultChecked={order === key}
                        onChange={async () => {
                          // Se guarda ahora, porque más tarde se anotaría en la búsqueda siguiente.
                          save({ order: key });
                          await painted();
                          transition(() => setOrder(key), 'order');
                        }}
                      />
                      <span>{label}</span>
                    </label>
                  ),
                )}
              </fieldset>
            </div>
          </div>
          {isTable ? (
            <section
              className="sheet"
              aria-label="Tabla de resultados"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: se desplaza de lado con el teclado.
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Moto</th>
                    {isMixed && (
                      <th scope="col" className="text-left max-md:hidden">
                        Tipo
                      </th>
                    )}
                    {columns.map((key) => (
                      <th key={key} scope="col" data-order={key === order}>
                        {HEADS[key]}
                      </th>
                    ))}
                    {isPartial && (
                      <th scope="col" className="text-left">
                        Pegas
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(({ bike, misses }) => (
                    <tr key={bike.id}>
                      <th scope="row">
                        <div>
                          <CompareButton bike={bike} name={fullName(bike)} />
                          <a
                            href={`${baseUrl}motos/${bike.id}/`}
                            className="link"
                          >
                            {fullName(bike)}
                            <span className="sr-only">, </span>
                            <small>{yearRange(bike)}</small>
                          </a>
                        </div>
                      </th>
                      {isMixed && (
                        <td className="text-left first-letter:uppercase max-md:hidden">
                          {bike.category && CATEGORY_NAMES[bike.category]}
                        </td>
                      )}
                      {columns.map((key) => (
                        <td key={key} data-order={key === order}>
                          {figureOf(key, bike)?.value ??
                            (isInapplicable(key, bike.fuel)
                              ? 'No aplica'
                              : 'Sin dato')}
                        </td>
                      ))}
                      {isPartial && (
                        <td className="text-left">{misses.join('; ')}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : (
            <ol
              aria-label="Motos recomendadas"
              className="cards ranked arriving"
            >
              {sorted.map((candidate, index) => (
                <BikeCard
                  key={candidate.bike.id}
                  bike={candidate.bike}
                  baseUrl={baseUrl}
                  isEager={index === 0}
                  isTravelling
                  first={order}
                  place={index}
                >
                  <Reasons {...candidate} criteria={criteria} first={order} />
                </BikeCard>
              ))}
            </ol>
          )}
        </section>
      )}
    </>
  );
}
