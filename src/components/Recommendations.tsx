import { fullName, yearRange } from '~/search/bikes';
import type { Recommendation } from '~/search/recommend';
import BikePicture from './BikePicture';

interface Props {
  result: Recommendation;
  baseUrl: string;
}

export default function Recommendations({ result, baseUrl }: Props) {
  return (
    <>
      {result.criteria.length > 0 && (
        <ul
          aria-label="Lo que he entendido"
          className="mt-6 flex flex-wrap gap-2"
        >
          {result.criteria.map((criterion) => (
            <li
              key={criterion}
              className="rounded bg-foreground px-3 py-1 font-semibold text-background"
            >
              {criterion}
            </li>
          ))}
        </ul>
      )}
      {result.candidates.length > 0 && (
        <ol aria-label="Motos recomendadas" className="picks">
          {result.candidates.map(({ bike, facts, misses }) => (
            <li key={bike.id} className="pick">
              <BikePicture
                bike={bike}
                baseUrl={baseUrl}
                className="pick-photo"
              />
              <div>
                <h2 className="display pick-name">
                  <a
                    data-astro-prefetch="viewport"
                    href={`${baseUrl}motos/${bike.id}/`}
                  >
                    {fullName(bike)}
                  </a>
                </h2>
                <p className="mt-1 text-muted-foreground">{yearRange(bike)}</p>
                {facts.length > 0 && (
                  <ul className="pick-facts">
                    {facts.map((fact) => (
                      <li key={fact} className="first-letter:uppercase">
                        {fact}
                      </li>
                    ))}
                  </ul>
                )}
                {misses.length > 0 && (
                  <p className="mt-2 text-ring">{misses.join('; ')}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
