import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { IndexedBike } from '~/catalog/schema';
import { type Answer, answer, MAX_QUERY_LENGTH } from '~/search/answer';
import { compare, MAX_COMPARED } from '~/search/compare';
import ComparisonTable from './ComparisonTable';
import Recommendations from './Recommendations';
import './finder.css';

interface Props {
  indexUrl: string;
  /** Raíz del sitio, acabada en barra. */
  baseUrl: string;
}

const EXAMPLES = [
  'Moto de 500cc con consumo muy bajo para ciudad',
  'Moto para persona pequeña de 1,60 m',
  'Z900 vs CB650R',
];

/** Deja terminar primero lo que se ve al llegar. */
const WARM_UP_MS = 2500;

/** La portada deja sitio a la respuesta; donde se puede, con una transición. */
function render(update: () => void, isSearching: boolean) {
  function paint() {
    flushSync(update);
    document.documentElement.toggleAttribute('data-searching', isSearching);
  }
  if (!document.startViewTransition) return paint();
  return document.startViewTransition(paint).updateCallbackDone;
}

export default function Finder({ indexUrl, baseUrl }: Props) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Answer>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const box = useRef<HTMLTextAreaElement>(null);
  const output = useRef<HTMLDivElement>(null);
  /** La búsqueda de la URL que se está viendo. */
  const searched = useRef('');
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
    searched.current = asked;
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
    // Las fichas enlazan comparativas con las motos exactas, no solo con su nombre.
    const ids = new Set(new URLSearchParams(asked).getAll('id'));
    const exact = [...ids]
      .flatMap((id) => bikes.find((bike) => bike.id === id) ?? [])
      .slice(0, MAX_COMPARED);
    // Quien llama desplaza la página: los resultados ya tienen que estar pintados.
    await render(() => {
      setResult(exact.length > 1 ? compare(exact) : answer(text, bikes));
      setStatus('idle');
    }, true);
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
      // Un enlace a otra parte de la página (#datos) también pasa por aquí.
      if (location.search === searched.current) return;
      if (searchFromUrl()) return;
      searched.current = '';
      render(() => {
        setQuery('');
        setResult(undefined);
        setStatus('idle');
      }, false);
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
    // Con restos en la URL (?fbclid=…), ir a otra parte de la portada borraría lo escrito.
    if (!restored && location.search)
      history.replaceState(null, '', location.pathname + location.hash);
    // Preparar el catálogo bloquea el móvil un instante: mejor antes de que se escriba.
    const warmUp = setTimeout(() => loadCatalog().catch(() => {}), WARM_UP_MS);
    addEventListener('pagehide', saveScroll);
    // Al recargar, lo guardado en `pagehide` se pierde.
    addEventListener('beforeunload', saveScroll);
    addEventListener('popstate', handlePopState);
    return () => {
      clearTimeout(warmUp);
      removeEventListener('pagehide', saveScroll);
      removeEventListener('beforeunload', saveScroll);
      removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Los resultados anteriores se quedan hasta que llegan los nuevos: así las fotos viajan.
  const shown = status === 'failed' ? undefined : result;

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (query.trim()) submit(query.trim());
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="ask wrap">
        <label htmlFor="query" className="text-lg font-semibold">
          Describe la moto que buscas o compara hasta cuatro
        </label>
        <div className="ask-box">
          <textarea
            id="query"
            name="q"
            ref={box}
            required
            rows={2}
            maxLength={MAX_QUERY_LENGTH}
            value={query}
            placeholder="Naked de 600 cc que gaste poco"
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
          />
          <span id="query-length" className="ask-length">
            {query.length}/{MAX_QUERY_LENGTH}
            <span className="sr-only"> caracteres</span>
          </span>
          <button type="submit" className="display ask-button">
            Buscar
          </button>
        </div>
        <ul aria-label="Ejemplos" className="flex flex-wrap gap-x-6">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <a
                href={`?${new URLSearchParams({ q: example })}`}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  submit(example);
                }}
                className="link inline-block py-2.5"
              >
                {example}
              </a>
            </li>
          ))}
        </ul>
      </form>
      <div className="answer">
        <div
          ref={output}
          tabIndex={-1}
          aria-live="polite"
          className="wrap wrap-anywhere outline-none"
        >
          {status === 'loading' && !result && (
            <p
              ref={(lane) => {
                // Solo si se acaba de pulsar Buscar: al abrir un enlace la página empieza arriba.
                if (document.activeElement === output.current)
                  lane?.scrollIntoView({ block: 'nearest' });
              }}
              className="lane display text-3xl"
            >
              Buscando…
            </p>
          )}
          {status === 'failed' && (
            <p className="text-xl">
              No se ha podido cargar el catálogo. Comprueba la conexión y
              recarga la página.
            </p>
          )}
          {shown && (
            <p className="max-w-4xl text-2xl font-semibold sm:text-3xl">
              {shown.summary[0]}
            </p>
          )}
        </div>
        {shown && (
          <div className="wrap">
            <div className="mt-4 grid max-w-3xl gap-2 wrap-anywhere">
              {shown.summary.slice(1).map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            {shown.kind === 'recommendation' && (
              <Recommendations result={shown} baseUrl={baseUrl} />
            )}
            {shown.kind === 'comparison' && (
              <ComparisonTable result={shown} baseUrl={baseUrl} />
            )}
          </div>
        )}
      </div>
    </>
  );
}
