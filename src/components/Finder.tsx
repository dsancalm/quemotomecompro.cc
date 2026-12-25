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
  const catalog = useRef<Promise<IndexedBike[]>>(undefined);

  function loadCatalog() {
    catalog.current ??= fetch(indexUrl).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });
    return catalog.current;
  }

  async function search(text: string) {
    setQuery(text);
    setStatus('loading');
    try {
      setResult(answer(text, await loadCatalog()));
      setStatus('idle');
    } catch {
      catalog.current = undefined;
      setStatus('failed');
    }
  }

  function submit(text: string) {
    // La búsqueda va en la URL para compartirla y no perderla al volver de una ficha.
    history.replaceState(null, '', `?q=${encodeURIComponent(text)}`);
    search(text);
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: solo se lee la URL al cargar.
  useEffect(() => {
    const shared = new URLSearchParams(location.search).get('q')?.trim();
    if (shared) search(shared.slice(0, MAX_QUERY_LENGTH));
    else setQuery(box.current?.value ?? ''); // Lo escrito antes de hidratar.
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
          className="rounded-lg border border-zinc-600 bg-zinc-900 p-3"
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
              className="rounded-full border border-zinc-600 px-3 py-1 text-sm"
            >
              {example}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="mt-8">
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
