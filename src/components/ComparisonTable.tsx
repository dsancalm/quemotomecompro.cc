import type { CSSProperties } from 'react';
import { versionOf } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { SPEC_KEYS, specLabel } from '~/catalog/specs';
import { fullName, withEstimates, yearRange } from '~/search/bikes';
import type { Comparison } from '~/search/compare';
import BikePicture from './BikePicture';

interface Props {
  result: Comparison;
  baseUrl: string;
}

/** Cada cifra como fracción de la mayor de su fila, para dibujarla. */
function sharesOf(label: string, bikes: Comparison['bikes']) {
  const key = SPEC_KEYS.find((spec) => specLabel(spec) === label);
  const values = bikes.map(withEstimates).map(({ specs }) => key && specs[key]);
  const numbers = values.filter((value) => typeof value === 'number');
  if (numbers.length < 2) return [];
  const highest = Math.max(...numbers);
  return values.map((value) => ((value as number | undefined) ?? 0) / highest);
}

/** Dos generaciones del mismo modelo solo se distinguen por los años. */
const columnName = (bike: IndexedBike, bikes: IndexedBike[]) =>
  bikes.filter(({ model }) => model === bike.model).length > 1
    ? `${bike.model} ${versionOf(bike)}`
    : bike.model;

export default function ComparisonTable({ result, baseUrl }: Props) {
  if (!result.bikes.length) return null;
  return (
    <section className="versus-table" aria-label="Tabla comparativa">
      <table style={{ '--bikes': result.bikes.length } as CSSProperties}>
        <thead>
          <tr>
            <td />
            {result.bikes.map((bike) => (
              <th key={bike.id} scope="col">
                <BikePicture
                  bike={bike}
                  baseUrl={baseUrl}
                  className="mb-3 font-normal"
                  isTravelling
                />
                <a
                  data-astro-prefetch="viewport"
                  className="display text-2xl sm:text-3xl"
                  href={`${baseUrl}motos/${bike.id}/`}
                >
                  {fullName(bike)}
                </a>
                <span className="mt-1 block font-normal text-muted-foreground">
                  {yearRange(bike)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map(({ label, values, best }) => {
            // Sin una mejor que otra, la barra no diría nada.
            const shares = best.length ? sharesOf(label, result.bikes) : [];
            // Gana también quien casi empata: la mayor solo se queda fuera si gana la menor.
            const isLessBetter =
              shares.length > 0 && !best.some((index) => shares[index] === 1);
            return (
              <tr key={label}>
                <th scope="row">
                  {label}
                  {isLessBetter && (
                    <span className="block text-sm">Menos es mejor</span>
                  )}
                </th>
                {result.bikes.map((bike, index) => (
                  <td
                    key={bike.id}
                    data-best={best.includes(index)}
                    data-model={columnName(bike, result.bikes)}
                    className="first-letter:uppercase"
                  >
                    {best.includes(index) ? (
                      <strong>
                        {values[index]}{' '}
                        <span className="sr-only">(la mejor)</span>
                      </strong>
                    ) : (
                      (values[index] ?? (
                        <span className="text-muted-foreground">Sin dato</span>
                      ))
                    )}
                    {shares[index] ? (
                      <svg
                        viewBox="0 0 100 1"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="bar"
                      >
                        <rect width={shares[index] * 100} height="1" />
                      </svg>
                    ) : null}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
