import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { IndexedBike } from '~/catalog/schema';
import type { Recommendation } from '~/search/recommend';

/** A partir de esta longitud, la frase va en un cuerpo menor para no llenar la pantalla. */
const LONG = 60;

/**
 * Frases de la respuesta que explican cómo se ha calculado. Las demás responden a la búsqueda o avisan de
 * algo que no se ha entendido, y se ven siempre. Se redactan en `search/recommend.ts`.
 */
const DETAIL =
  /^(En [\d.]+ (más|falta)|«.*(no descartan? ninguna|se decide|no se puede decidir)|Faltan? |Se ha buscado con|Las matriculaciones suman)/;

/** Quien busca con el carnet de coche tiene también una lista, que deja fuera las antiguas. */
const WITH_CAR_LICENCE = 'Carnet de coche con más de 3 años';

interface Props {
  query: string;
  baseUrl: string;
  /** La frase es el titular de la página, y no solo el de la lista. */
  isPage: boolean;
  catalog: IndexedBike[] | undefined;
  answered: Recommendation | undefined;
  isWaiting: boolean;
  /** Frases de la respuesta que no se ven ya en la lista. */
  said: string[];
  onClear: () => void;
}

/** La búsqueda escrita, con lo que se ha entendido resaltado, y la respuesta debajo. */
export default function Asked({
  query,
  baseUrl,
  isPage,
  catalog,
  answered,
  said,
  isWaiting,
  onClear,
}: Props) {
  const words = query.split(/\s+/);
  const [read, setRead] = useState<{ query: string; counts: boolean[] }>();
  useEffect(() => {
    if (!catalog || !answered) return;
    let isCurrent = true;
    // Es un adorno que tarda en calcularse, y primero se ven las motos.
    const timer = setTimeout(async () => {
      const { understoodWords } = await import('~/explore/understood');
      const counts = await understoodWords(query.split(/\s+/), catalog);
      if (isCurrent) setRead({ query, counts });
    }, 600);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [query, catalog, answered]);
  // Si no se ha entendido nada, atenuar la frase entera no añade información.
  const counts =
    read?.query === query && read.counts.some(Boolean)
      ? read.counts
      : undefined;
  const Title = isPage ? 'h1' : 'h2';
  // «En 166 falta algún dato. Estas son las que más se acercan.» es una sola frase de la respuesta.
  const sentences = said.flatMap((one) =>
    one.split(/(?<=\bdato\.) (?=Estas son)/),
  );
  // Si las que no se pueden comprobar son más que las que salen, no es un detalle.
  const isDetail = (one: string) =>
    DETAIL.test(one) &&
    Number(/^En ([\d.]+) más/.exec(one)?.[1]?.replace('.', '') ?? 0) <=
      (answered?.total ?? 0);
  const details = sentences.filter(isDetail);
  const criteria = answered?.criteria ?? [];
  return (
    <div className="asked">
      <div className={query.length > LONG ? 'phrase is-long' : 'phrase'}>
        <Title>
          {words.map((word, index) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: una palabra se puede repetir en la frase.
              key={index}
              data-unused={(counts && !counts[index]) || undefined}
            >
              {word}
              {index < words.length - 1 && ' '}
            </span>
          ))}
        </Title>
        <button type="button" onClick={onClear}>
          <span className="sr-only">Quitar «{query}»</span>
          <X size={22} aria-hidden="true" />
        </button>
      </div>
      <div className="summary">
        {/* Este texto reserva el sitio de la respuesta, para que la lista no se mueva cuando llegue. */}
        {isWaiting && <p>Buscando las motos que mejor encajan…</p>}
        {answered &&
          sentences
            .filter((one) => !isDetail(one))
            .map((one) => <p key={one}>{one}</p>)}
        {criteria.includes(WITH_CAR_LICENCE) && (
          <a href={`${baseUrl}listas/con-carnet-de-coche/`}>
            Ver la lista para el B
          </a>
        )}
        {answered && criteria.length + details.length > 0 && (
          <details>
            <summary>Cómo se ha entendido</summary>
            {criteria.length > 0 && (
              <ul>
                {criteria.map((one) => (
                  <li key={one}>{one}</li>
                ))}
              </ul>
            )}
            {details.map((one) => (
              <p key={one}>{one}</p>
            ))}
          </details>
        )}
      </div>
    </div>
  );
}
