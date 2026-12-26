import { SPEC_KEYS, specLabel } from '~/catalog/specs';
import { fullName, yearRange } from '~/search/bikes';
import type { Comparison } from '~/search/compare';
import BikePicture from './BikePicture';

interface Props {
  result: Comparison;
  baseUrl: string;
}

/** Cada cifra como fracción de la mayor de su fila, para dibujarla. */
function sharesOf(label: string, bikes: Comparison['bikes']) {
  const key = SPEC_KEYS.find((spec) => specLabel(spec) === label);
  const values = bikes.map(({ specs }) => key && specs[key]);
  const numbers = values.filter((value) => typeof value === 'number');
  if (numbers.length < 2) return [];
  const highest = Math.max(...numbers);
  return values.map((value) => ((value as number | undefined) ?? 0) / highest);
}

export default function ComparisonTable({ result, baseUrl }: Props) {
  if (!result.bikes.length) return null;
  return (
    <section className="versus-table" aria-label="Tabla comparativa">
      <table style={{ minWidth: `${8.5 + 9 * result.bikes.length}rem` }}>
        <thead>
          <tr>
            <td />
            {result.bikes.map((bike) => (
              <th key={bike.id} scope="col">
                <BikePicture
                  bike={bike}
                  baseUrl={baseUrl}
                  className="mb-3 font-normal"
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
            const shares = sharesOf(label, result.bikes);
            return (
              <tr key={label}>
                <th scope="row">{label}</th>
                {result.bikes.map((bike, index) => (
                  <td key={bike.id} data-best={best.includes(index)}>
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
