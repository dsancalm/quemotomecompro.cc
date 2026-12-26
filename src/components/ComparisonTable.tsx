import { fullName, yearRange } from '~/search/bikes';
import type { Comparison } from '~/search/compare';

interface Props {
  result: Comparison;
  bikesUrl: string;
}

export default function ComparisonTable({ result, bikesUrl }: Props) {
  if (!result.bikes.length) return null;
  return (
    <section
      className="relative mt-6 scroll-pl-28 overflow-x-auto"
      aria-label="Tabla comparativa"
    >
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            <td className="sticky left-0 bg-zinc-950" />
            {result.bikes.map((bike) => (
              <th key={bike.id} scope="col" className="p-2 align-bottom">
                <a
                  data-astro-prefetch="viewport"
                  className="underline"
                  href={`${bikesUrl}${bike.id}/`}
                >
                  {fullName(bike)}
                </a>
                <span className="block font-normal text-zinc-400">
                  {yearRange(bike)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map(({ label, values, best }) => (
            <tr key={label} className="border-t border-zinc-800">
              <th
                scope="row"
                className="sticky left-0 bg-zinc-950 p-2 font-normal text-zinc-400"
              >
                {label}
              </th>
              {result.bikes.map((bike, index) => (
                <td key={bike.id} className="p-2">
                  {best.includes(index) ? (
                    <strong className="text-orange-300">
                      {values[index]}{' '}
                      <span className="sr-only">(la mejor)</span>
                    </strong>
                  ) : (
                    (values[index] ?? (
                      <span className="text-zinc-400">Sin dato</span>
                    ))
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
