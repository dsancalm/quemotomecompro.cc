import { fullName, yearRange } from '~/search/bikes';
import type { Recommendation } from '~/search/recommend';

interface Props {
  result: Recommendation;
  bikesUrl: string;
}

export default function Recommendations({ result, bikesUrl }: Props) {
  return (
    <>
      {result.criteria.length > 0 && (
        <ul
          aria-label="Lo que he entendido"
          className="mt-4 flex flex-wrap gap-2"
        >
          {result.criteria.map((criterion) => (
            <li
              key={criterion}
              className="rounded-full bg-zinc-800 px-3 py-1 text-sm"
            >
              {criterion}
            </li>
          ))}
        </ul>
      )}
      {result.candidates.length > 0 && (
        <ol aria-label="Motos recomendadas" className="mt-6 grid gap-3">
          {result.candidates.map(({ bike, facts, misses }) => (
            <li key={bike.id} className="rounded-lg border border-zinc-700 p-4">
              <a
                data-astro-prefetch="viewport"
                className="font-semibold underline"
                href={`${bikesUrl}${bike.id}/`}
              >
                {fullName(bike)}
              </a>{' '}
              <span className="text-zinc-400">({yearRange(bike)})</span>
              {facts.length > 0 && (
                <p className="text-sm">{facts.join(' · ')}</p>
              )}
              {misses.length > 0 && (
                <p className="text-sm text-orange-300">{misses.join('; ')}</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
