import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import type { IndexedBike } from '~/catalog/schema';
import { type Answer, answer, MAX_QUERY_LENGTH } from '~/search/answer';
import ComparisonTable from './ComparisonTable';
import Recommendations from './Recommendations';

interface Props {
  indexUrl: string;
  bikesUrl: string;
}

const EXAMPLES = [
  'Moto de 500cc con consumo muy bajo para ciudad',
  'Moto para persona pequeña de 1,60 m',
  'Z900 vs CB650R',
];

export default function Finder({ indexUrl, bikesUrl }: Props) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Answer>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const box = useRef<HTMLTextAreaElement>(null);
  const output = useRef<HTMLDivElement>(null);
  const catalog = useRef<Promise<IndexedBike[]>>(undefined);

  function loadCatalog() {
    catalog.current ??= fetch(indexUrl)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .catch((error) => {
        catalog.current = undefined;
        throw error;
      });
    return catalog.current;
  }

  async function search(text: string) {
    setQuery(text);
    setStatus('loading');
    let bikes: IndexedBike[];
    try {
      bikes = await loadCatalog();
    } catch {
      setStatus('failed');
      return;
    }
    setResult(answer(text, bikes));
    setStatus('idle');
  }

  /** La búsqueda va en la URL para compartirla y recuperarla con Atrás. */
  async function submit(text: string) {
    const url = `?${new URLSearchParams({ q: text })}`;
    if (url !== location.search) history.pushState(null, '', url);
    await search(text);
    output.current?.scrollIntoView({ block: 'nearest' });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: `search` solo usa refs y setters.
  useEffect(() => {
    function searchFromUrl() {
      const shared = new URLSearchParams(location.search).get('q')?.trim();
      if (shared) search(shared.slice(0, MAX_QUERY_LENGTH));
      return Boolean(shared);
    }
    function handlePopState() {
      if (searchFromUrl()) return;
      setQuery('');
      setResult(undefined);
      setStatus('idle');
    }
    // Sin búsqueda en la URL, conserva lo escrito antes de que cargara React.
    if (!searchFromUrl()) setQuery(box.current?.value ?? '');
    addEventListener('popstate', handlePopState);
    return () => removeEventListener('popstate', handlePopState);
  }, []);

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (query.trim()) submit(query.trim());
  }

  return (
    <section>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label htmlFor="query">
          Describe la moto que buscas o compara hasta cuatro
        </label>
        <textarea
          id="query"
          name="q"
          ref={box}
          required
          rows={3}
          maxLength={MAX_QUERY_LENGTH}
          value={query}
          placeholder="Z900 vs CB650R"
          aria-describedby="query-length"
          onFocus={() => loadCatalog().catch(() => {})}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          className="rounded-lg border border-zinc-500 bg-zinc-900 p-3"
        />
        <div className="flex items-center justify-between">
          <span id="query-length" className="text-sm text-zinc-400">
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
      <ul aria-label="Ejemplos" className="mt-4 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <li key={example}>
            <button
              type="button"
              onClick={() => submit(example)}
              className="rounded-full border border-zinc-500 px-3 py-1 text-sm"
            >
              {example}
            </button>
          </li>
        ))}
      </ul>
      <div ref={output} aria-live="polite" className="mt-8 wrap-anywhere">
        {status === 'loading' && <p>Buscando…</p>}
        {status === 'failed' && (
          <p>No se ha podido cargar el catálogo. Prueba otra vez.</p>
        )}
        {status === 'idle' &&
          result?.summary.map((paragraph) => (
            <p key={paragraph} className="mb-2">
              {paragraph}
            </p>
          ))}
      </div>
      {status === 'idle' && result?.kind === 'recommendation' && (
        <Recommendations result={result} bikesUrl={bikesUrl} />
      )}
      {status === 'idle' && result?.kind === 'comparison' && (
        <ComparisonTable result={result} bikesUrl={bikesUrl} />
      )}
    </section>
  );
}
