import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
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
      .then((bikes: IndexedBike[]) => {
        // La primera búsqueda prepara los nombres y tarda más: se adelanta aquí.
        setTimeout(() => answer('z900', bikes));
        return bikes;
      })
      .catch((error) => {
        catalog.current = undefined;
        throw error;
      });
    return catalog.current;
  }

  async function search(text: string) {
    const asked = location.search;
    setQuery(text);
    setStatus('loading');
    let bikes: IndexedBike[];
    try {
      bikes = await loadCatalog();
    } catch {
      if (location.search === asked) setStatus('failed');
      return;
    }
    // Con Atrás se puede haber cambiado de búsqueda mientras cargaba el catálogo.
    if (location.search !== asked) return;
    // Quien llama desplaza la página: los resultados ya tienen que estar pintados.
    flushSync(() => {
      setResult(answer(text, bikes));
      setStatus('idle');
    });
  }

  /** La búsqueda va en la URL para compartirla y recuperarla con Atrás. */
  async function submit(text: string) {
    if (new URLSearchParams(location.search).get('q') !== text)
      history.pushState(null, '', `?${new URLSearchParams({ q: text })}`);
    const asked = location.search;
    // Cierra el teclado del móvil y deja el tabulador ante los resultados.
    output.current?.focus({ preventScroll: true });
    await search(text);
    if (location.search === asked)
      output.current?.scrollIntoView({ block: 'start' });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: `search` solo usa refs y setters.
  useEffect(() => {
    function searchFromUrl() {
      const shared = new URLSearchParams(location.search).get('q')?.trim();
      return shared && search(shared.slice(0, MAX_QUERY_LENGTH));
    }
    function handlePopState() {
      if (searchFromUrl()) return;
      setQuery('');
      setResult(undefined);
      setStatus('idle');
    }
    /** El navegador restaura el desplazamiento antes de que haya resultados. */
    function saveScroll() {
      history.replaceState({ scrollY }, '');
    }
    // Sin búsqueda en la URL, conserva lo escrito antes de que cargara React.
    const scrolled = history.state?.scrollY;
    const restored = searchFromUrl();
    if (!restored) setQuery(box.current?.value ?? '');
    else if (scrolled) restored.then(() => scrollTo(0, scrolled));
    addEventListener('pagehide', saveScroll);
    addEventListener('popstate', handlePopState);
    return () => {
      removeEventListener('pagehide', saveScroll);
      removeEventListener('popstate', handlePopState);
    };
  }, []);

  const shown = status === 'idle' ? result : undefined;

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
          enterKeyHint="search"
          aria-describedby="query-length"
          onFocus={() => loadCatalog().catch(() => {})}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key !== 'Enter' ||
              event.shiftKey ||
              event.nativeEvent.isComposing
            )
              return;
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
            <a
              href={`?${new URLSearchParams({ q: example })}`}
              onClick={(event) => {
                if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                event.preventDefault();
                submit(example);
              }}
              className="inline-block rounded-full border border-zinc-500 px-3 py-1 text-sm"
            >
              {example}
            </a>
          </li>
        ))}
      </ul>
      <div
        ref={output}
        tabIndex={-1}
        aria-live="polite"
        className="mt-8 wrap-anywhere outline-none"
      >
        {status === 'loading' && <p>Buscando…</p>}
        {status === 'failed' && (
          <p>
            No se ha podido cargar el catálogo. Comprueba la conexión y recarga
            la página.
          </p>
        )}
        {shown && <p>{shown.summary[0]}</p>}
      </div>
      {shown?.summary.slice(1).map((paragraph) => (
        <p key={paragraph} className="mt-2 wrap-anywhere">
          {paragraph}
        </p>
      ))}
      {shown?.kind === 'recommendation' && (
        <Recommendations result={shown} bikesUrl={bikesUrl} />
      )}
      {shown?.kind === 'comparison' && (
        <ComparisonTable result={shown} bikesUrl={bikesUrl} />
      )}
    </section>
  );
}
