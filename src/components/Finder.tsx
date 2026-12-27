import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { type Columns, toRows } from '~/columns';
import { type Answer, answer, MAX_QUERY_LENGTH } from '~/search/answer';
import { compare, MAX_COMPARED } from '~/search/compare';
import Recommendations from './Recommendations';
import { painted, transition } from './transition';
import Versus from './Versus';
import { warmUp } from './warmUp';
import './finder.css';

interface Props {
  indexUrl: string;
  /** Raíz del sitio, acabada en barra. */
  baseUrl: string;
}

const EXAMPLES = [
  'Z900 vs CB650R',
  'Mido 1,60 m',
  '500 cc para ciudad con consumo muy bajo',
];

/** Las primeras ya se ven, por orden: estas frases son para quien escucha. */
const ORDER = /^(La que mejor encaja|Después,)/;

const isEmpty = (found: Answer) =>
  !(found.kind === 'comparison' ? found.bikes : found.candidates).length;

/** Con la marca y los años si no, se leería dos veces lo mismo: «CBR600RR o CBR600RR». */
const joinNames = (bikes: IndexedBike[]) =>
  bikes
    .map((bike) =>
      bikes.filter(({ model }) => model === bike.model).length > 1
        ? `${fullName(bike)} de ${yearRange(bike)}`
        : bike.model,
    )
    .join(', ')
    .replace(/, (?=[^,]*$)/, ' o ');

/** Lo que cabe en un móvil estrecho: de menos, la segunda línea saldría cortada. */
const LINE_LENGTH = 22;
const TITLE = '¿Qué moto me compro?';

/** Deja terminar primero lo que se ve al llegar. */
const WARM_UP_MS = 2500;
const NOTICEABLE_MS = 150;

/** Al volver, el navegador restaura el desplazamiento antes de que haya resultados. */
function saveScroll() {
  history.replaceState({ ...history.state, scrollY }, '');
}

function scrollPage(top: number) {
  scrollTo({ top, behavior: 'instant' });
  saveScroll();
}

/** La portada deja sitio a la respuesta. */
function render(update: () => void, isSearching: boolean) {
  const page = document.documentElement;
  const paint = () => {
    update();
    page.toggleAttribute('data-searching', isSearching);
    // Al volver a la portada, sus motos ya han llegado.
    page.toggleAttribute('data-toured', true);
  };
  // Al abrir un enlace no hay nada que tapar: subir la página solo retrasaría la respuesta.
  if (
    isSearching &&
    document.querySelector('[data-searching] .answer:not([data-kind])')
  )
    return flushSync(paint);
  return transition(paint, 'page');
}

export default function Finder({ indexUrl, baseUrl }: Props) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<Answer & { asked: string }>();
  const [bikes, setBikes] = useState<IndexedBike[]>([]);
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
      .then((columns: Columns) => {
        const bikes = toRows<IndexedBike>(columns);
        warmUp(bikes, () => !searched.current);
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
    // Con el catálogo ya cargado no llega a verse «Buscando…».
    const waiting = setTimeout(() => {
      if (location.search === asked) setStatus('loading');
    }, NOTICEABLE_MS);
    // Las fichas enlazan comparativas con las motos exactas, no solo con su nombre.
    const ids = new Set(new URLSearchParams(asked).getAll('id'));
    // Interpretar por primera vez es lo que más tarda: se adelanta mientras se descarga el catálogo.
    if (!catalog.current && !ids.size) setTimeout(() => answer(text, []));
    let bikes: IndexedBike[];
    try {
      bikes = await loadCatalog();
    } catch {
      if (location.search === asked) setStatus('failed');
      return;
    } finally {
      clearTimeout(waiting);
    }
    // Con Atrás se puede haber cambiado de búsqueda mientras cargaba el catálogo.
    if (location.search !== asked) return;
    const exact = [...ids]
      .flatMap((id) => bikes.find((bike) => bike.id === id) ?? [])
      .slice(0, MAX_COMPARED);
    // Si alguna ya no tiene esa dirección, el texto la encuentra por su nombre.
    const isWhole = exact.length === Math.min(ids.size, MAX_COMPARED);
    const found =
      isWhole && exact.length > 1 ? compare(exact) : answer(text, bikes);
    document.title =
      found.kind === 'comparison' && found.bikes.length > 1
        ? joinNames(found.bikes)
        : text;
    // Quien llama desplaza la página: los resultados ya tienen que estar pintados.
    await render(() => {
      setBikes(bikes);
      setResult({ ...found, asked });
      setStatus('idle');
    }, true);
  }

  /** La búsqueda va en la URL para compartirla y recuperarla con Atrás. */
  async function visit(url: string) {
    const { search: asked } = new URL(url, location.href);
    if (location.search !== asked) {
      saveScroll();
      // Al volver, el navegador movería primero los resultados y luego llegaría la portada.
      history.scrollRestoration = 'manual';
      history.pushState(null, '', url);
    }
    // Cierra el teclado del móvil y deja el tabulador ante los resultados.
    output.current?.focus({ preventScroll: true });
    await painted();
    if (location.search !== asked) return;
    await search(new URLSearchParams(asked).get('q') ?? '');
    if (location.search === asked) scrollPage(0);
  }

  function submit(text: string) {
    // Repetir el mismo texto conserva las motos exactas que pedía el enlace.
    const isSame = new URLSearchParams(location.search).get('q') === text;
    visit(isSame ? location.search : `?${new URLSearchParams({ q: text })}`);
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: `search` solo usa refs y setters.
  useEffect(() => {
    function searchFromUrl() {
      const shared = new URLSearchParams(location.search).get('q')?.trim();
      return shared && search(shared.slice(0, MAX_QUERY_LENGTH));
    }
    function saveOwnScroll() {
      // Entre que cambia la dirección y llega su página, lo que se ve es de otra.
      if (location.search === searched.current) saveScroll();
    }
    async function handlePopState() {
      const saved = history.state?.scrollY;
      // Un enlace a otra parte de la página (#datos) también pasa por aquí.
      if (location.search === searched.current) {
        if (saved !== undefined && history.scrollRestoration === 'manual')
          scrollPage(saved);
        return;
      }
      const { search: asked } = location;
      const top = saved ?? 0;
      const restored = searchFromUrl();
      if (!restored) {
        searched.current = '';
        document.title = TITLE;
      }
      await (restored ||
        render(() => {
          setQuery('');
          setResult(undefined);
          setStatus('idle');
        }, false));
      if (location.search === asked) scrollPage(top);
    }
    /** Safari recupera la página tal como se dejó, pero arriba del todo. */
    function handlePageShow({ persisted }: PageTransitionEvent) {
      if (persisted && history.scrollRestoration === 'manual')
        scrollPage(history.state?.scrollY ?? 0);
    }
    /** La barra de comparar cede su enlace, y sus fotos viajan a la comparativa. */
    function handleVersus(event: Event) {
      event.preventDefault();
      document.documentElement.dataset.flown = '';
      visit((event as CustomEvent<string>).detail)
        // Redibuja la barra: sus fotos ya no viajan.
        .finally(() => dispatchEvent(new Event('storage')));
    }
    // Sin búsqueda en la URL, conserva lo escrito antes de que cargara React.
    const scrolled = history.state?.scrollY;
    const restored = searchFromUrl();
    if (!restored) setQuery(box.current?.value ?? '');
    if (scrolled && (restored || history.scrollRestoration === 'manual'))
      Promise.resolve(restored).then(() => scrollTo(0, scrolled));
    // Con restos en la URL (?fbclid=…), ir a otra parte de la portada borraría lo escrito.
    if (!restored && location.search)
      history.replaceState(null, '', location.pathname + location.hash);
    // Mejor antes de que se escriba.
    const warming = setTimeout(() => loadCatalog().catch(() => {}), WARM_UP_MS);
    addEventListener('pageshow', handlePageShow);
    addEventListener('pagehide', saveScroll);
    // Al recargar, lo guardado en `pagehide` se pierde.
    addEventListener('beforeunload', saveScroll);
    // Al salir con Atrás o Adelante, la dirección ya es otra cuando se avisa.
    addEventListener('scrollend', saveOwnScroll);
    addEventListener('popstate', handlePopState);
    addEventListener('versus', handleVersus);
    return () => {
      clearTimeout(warming);
      removeEventListener('pageshow', handlePageShow);
      removeEventListener('pagehide', saveScroll);
      removeEventListener('beforeunload', saveScroll);
      removeEventListener('scrollend', saveOwnScroll);
      removeEventListener('popstate', handlePopState);
      removeEventListener('versus', handleVersus);
    };
  }, []);

  // Fuera de la comparativa que abrió la barra, las motos vuelven a entrar rodando.
  useEffect(() => {
    if (result?.kind !== 'comparison')
      delete document.documentElement.dataset.flown;
  }, [result]);

  // Los resultados anteriores se quedan hasta que llegan los nuevos: así las fotos viajan.
  const shown = status === 'failed' ? undefined : result;
  const isVersus = shown?.kind === 'comparison' && shown.bikes.length > 1;

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (query.trim()) submit(query.trim());
    else box.current?.focus();
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="ask">
        <label htmlFor="query">
          Describe la moto que buscas o compara varias con «vs»
        </label>
        <div className="ask-box">
          <textarea
            id="query"
            name="q"
            ref={box}
            // `required` haría que Firefox lo anunciara como erróneo estando vacío.
            aria-required
            // Donde no crece sola.
            rows={1 + Math.floor(query.length / LINE_LENGTH)}
            maxLength={MAX_QUERY_LENGTH}
            value={query}
            placeholder="Naked que gaste poco"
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
          <span
            id="query-length"
            data-near={query.length > MAX_QUERY_LENGTH * 0.8}
          >
            {query.length}/{MAX_QUERY_LENGTH}
            <span className="sr-only"> caracteres</span>
          </span>
          <button type="submit">
            <span>Buscar</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 10h13M11 5l5 5-5 5" />
            </svg>
          </button>
        </div>
        <ul aria-label="Ejemplos" className="examples">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <a
                href={`?${new URLSearchParams({ q: example })}`}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                  event.preventDefault();
                  submit(example);
                }}
                className="link"
              >
                {example}
              </a>
            </li>
          ))}
        </ul>
      </form>
      <div className="answer" data-kind={shown?.kind}>
        <div ref={output} tabIndex={-1} aria-live="polite" className="reply">
          {status === 'loading' && !result && (
            <p
              ref={(line) => {
                // Solo si se acaba de pulsar Buscar: al abrir un enlace la página empieza arriba.
                if (document.activeElement === output.current)
                  line?.scrollIntoView({ block: 'nearest' });
              }}
              className="searching"
            >
              Buscando…
            </p>
          )}
          {status === 'failed' && (
            <h1 className="failed">
              No se ha podido cargar el catálogo. Comprueba la conexión y
              recarga la página.
            </h1>
          )}
          {isVersus ? (
            <>
              {/* El carácter invisible evita que «MT-07» se parta por el guion. */}
              <h1>{joinNames(shown.bikes).replaceAll('-', '-\u2060')}</h1>
              <p className="sr-only">{shown.summary[0]}</p>
            </>
          ) : (
            shown && (
              <>
                <h1>{shown.summary[0]}</h1>
                <p>
                  {shown.summary.slice(1).map((sentence) => (
                    <span
                      key={sentence}
                      className={ORDER.test(sentence) ? 'sr-only' : undefined}
                    >
                      {sentence}{' '}
                    </span>
                  ))}
                </p>
              </>
            )
          )}
        </div>
        {shown?.kind === 'recommendation' && (
          <Recommendations key={shown.asked} result={shown} baseUrl={baseUrl} />
        )}
        {shown?.kind === 'comparison' && (
          <Versus
            result={shown}
            baseUrl={baseUrl}
            catalog={bikes}
            onNavigate={visit}
          />
        )}
        {shown && isEmpty(shown) && (
          <div className="tile tone-drawing nothing">
            <span className="shot">
              <img src={`${baseUrl}illustrations/covered.svg`} alt="" />
            </span>
          </div>
        )}
      </div>
    </>
  );
}
