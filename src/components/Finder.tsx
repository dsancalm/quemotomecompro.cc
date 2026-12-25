import { type SubmitEvent, useRef, useState } from 'react';
import type { IndexedBike } from '~/catalog/schema';
import { type Answer, answer, MAX_QUERY_LENGTH } from '~/search/answer';

interface Props {
  indexUrl: string;
  bikesUrl: string;
}

export default function Finder({ indexUrl, bikesUrl }: Props) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Answer>();
  const [failed, setFailed] = useState(false);
  const catalog = useRef<Promise<IndexedBike[]>>(undefined);

  function loadCatalog() {
    catalog.current ??= fetch(indexUrl).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });
    return catalog.current;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    try {
      setResult(answer(query, await loadCatalog()));
      setFailed(false);
    } catch {
      catalog.current = undefined;
      setFailed(true);
    }
  }

  return (
    <section>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="query">
          Describe la moto que buscas o compara hasta cuatro
        </label>
        <textarea
          id="query"
          required
          rows={3}
          maxLength={MAX_QUERY_LENGTH}
          value={query}
          placeholder="Z900 vs CB650R"
          onFocus={() => loadCatalog().catch(() => {})}
          onChange={(event) => setQuery(event.target.value)}
          className="rounded-lg border border-zinc-600 bg-zinc-900 p-3"
        />
        <div className="flex items-center justify-between">
          <span className="text-sm text-zinc-400">
            {query.length}/{MAX_QUERY_LENGTH}
          </span>
          <button
            type="submit"
            className="rounded-lg bg-orange-500 px-5 py-2 font-semibold text-zinc-950"
          >
            Buscar
          </button>
        </div>
      </form>
      <div aria-live="polite" className="mt-8">
        {failed && <p>No se ha podido cargar el catálogo. Prueba otra vez.</p>}
        {!failed && result && (
          <>
            <p>{result.summary}</p>
            <ul className="mt-4 grid gap-2">
              {result.bikes.map((bike) => (
                <li key={bike.id}>
                  <a className="underline" href={`${bikesUrl}${bike.id}/`}>
                    {bike.brand} {bike.model}
                  </a>{' '}
                  ({bike.yearFrom}-{bike.yearTo})
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
