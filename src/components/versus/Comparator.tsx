import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { isFromSite } from '~/arrival';
import { rivalsOf } from '~/bike/rivals';
import { MAX_COMPARED, versusUrl } from '~/bike/versus';
import { pictureOf } from '~/catalog/drawings';
import { fullName, named } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { loadCatalog } from '~/explore/load';
import { follow, parkedIds } from '~/garage';
import { type Comparison, compare, shortNames } from '~/search/compare';
import { adviceFor } from './advice';
import BikePicker from './BikePicker';
import Rivals from './Rivals';
import { ride } from './ride';
import Versus from './Versus';
import Wall from './Wall';
import './versus.css';

interface Props {
  baseUrl: string;
  indexUrl: string;
  /** Comparativa que se enseña cuando no hay ninguna moto elegida. */
  featured: IndexedBike[];
  /** Otras comparativas propuestas, que van debajo. */
  children?: ReactNode;
}

/** Nombres para el título, con los años o los cc cuando dos motos comparten el modelo. */
const joinNames = (bikes: IndexedBike[]) =>
  shortNames(bikes)
    .map((name) => name.replace(/^la /, ''))
    .join(', ')
    .replace(/, (?=[^,]*$)/, ' o ');

/** Comparativa de una dirección, con lo que no se ha podido abrir de ella. */
type Linked = Comparison & { warning?: string };

const TITLE = 'Comparador de motos';
const SEEKER = '.picker input';
const REMOVER = '.versus .compare';

/**
 * Busca las motos de la dirección. Los identificadores van antes que el texto, porque los enlaces
 * antiguos llevan los dos y el texto no distingue las generaciones.
 */
async function read(catalog: IndexedBike[], baseUrl: string): Promise<Linked> {
  const params = new URLSearchParams(location.search);
  const query = params.get('q');
  const ids = [...new Set(params.getAll('id'))];
  const bikes = ids.flatMap(
    (id) => catalog.find((bike) => bike.id === id) ?? [],
  );
  if (query && (!ids.length || bikes.length < ids.length)) {
    const { answer } = await import('~/search/answer');
    const found = answer(query, catalog);
    if (found.kind === 'comparison') return found;
    // El texto es una búsqueda, que se responde en el catálogo. Se espera a que se abra esa página.
    if (!bikes.length) {
      location.replace(`${baseUrl}catalogo/?q=${encodeURIComponent(query)}`);
      return new Promise(() => {});
    }
  }
  const comparison = compare(bikes.slice(0, MAX_COMPARED));
  if (bikes.length < ids.length)
    return {
      ...comparison,
      warning: 'Alguna moto de este enlace ya no está en el catálogo.',
    };
  if (bikes.length > MAX_COMPARED)
    return {
      ...comparison,
      warning: `Este enlace lleva ${bikes.length} motos, y se comparan las ${MAX_COMPARED} primeras.`,
    };
  return comparison;
}

/**
 * Comparativa de una dirección que lleva los identificadores. Solo descarga esas motos, y se ve antes
 * que con el catálogo entero. Si falta alguna, la resuelve `read`.
 */
async function readAhead(baseUrl: string): Promise<Comparison | undefined> {
  const ids = [...new Set(new URLSearchParams(location.search).getAll('id'))];
  if (ids.length < 2 || ids.length > MAX_COMPARED) return undefined;
  const responses = await Promise.all(
    ids.map((id) => fetch(`${baseUrl}motos/${encodeURIComponent(id)}.json`)),
  );
  if (!responses.every(({ ok }) => ok)) return undefined;
  return compare(await Promise.all(responses.map((one) => one.json())));
}

const parkedFrom = (bike: IndexedBike) => ({
  ...named(bike),
  photo: pictureOf(bike),
});

export default function Comparator({
  baseUrl,
  indexUrl,
  featured,
  children,
}: Props) {
  const [catalog, setCatalog] = useState<IndexedBike[]>();
  const [result, setResult] = useState<Linked>();
  const [failed, setFailed] = useState<'catalog' | 'search'>();
  const root = useRef<HTMLDivElement>(null);
  /** Dónde continúa el foco tras añadir o quitar una moto, por orden de preferencia. */
  const next = useRef<string[]>([]);

  const load = (options?: RequestInit) => {
    setFailed(undefined);
    loadCatalog(indexUrl, options).then(setCatalog, () => {
      setFailed('catalog');
      document.documentElement.removeAttribute('data-pending');
    });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo se carga al abrir la página.
  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    // El buscador se descarga a la vez que el catálogo. Si falla, se vuelve a pedir en `read`.
    if (params.has('q') && !params.has('id'))
      import('~/search/answer').catch(() => {});
    readAhead(baseUrl)
      .then((found) => {
        if (!found) return load();
        flushSync(() => setResult(found));
        document.documentElement.removeAttribute('data-pending');
        // Solo hace falta para añadir otra moto, y no debe retrasar las fotos.
        load({ priority: 'low' });
      })
      .catch(() => load());
  }, []);

  useEffect(() => {
    if (!catalog) return;
    /** Motos que se comparan. Es `undefined` hasta que se sabe cuáles son. */
    let shown: string[] | undefined;
    // Las motos de la barra pasan a la dirección, para que «Atrás» vuelva a cada comparativa.
    if (!/[?&](?:id|q)=/.test(location.search)) {
      shown = parkedIds();
      const bikes = shown.flatMap(
        (id) => catalog.find((bike) => bike.id === id) ?? [],
      );
      if (bikes.length)
        history.replaceState(null, '', versusUrl(baseUrl, bikes.map(named)));
    }
    const visit = async (event?: PopStateEvent) => {
      const { search } = location;
      let hasFailed = false;
      const found = await read(catalog, baseUrl).catch(() => {
        hasFailed = true;
        return undefined;
      });
      // Mientras se cargaba el buscador, se ha podido pasar a otra comparativa.
      if (search !== location.search) return;
      if (!hasFailed) {
        const next = (found?.bikes ?? []).map(parkedFrom);
        const ids = next.map(({ id }) => id);
        // Un enlace de fuera no modifica la barra, pero desde la propia web se espera poder seguir.
        if (shown || (ids.length > 1 && isFromSite(baseUrl)))
          follow(shown ?? ids, next);
        shown = ids;
      }
      const update = () => {
        setResult(found);
        setFailed(hasFailed ? 'search' : undefined);
      };
      // Con el gesto de volver, algunos navegadores ya mueven la página.
      if (event && !event.hasUAVisualTransition)
        ride(root.current, () => flushSync(update));
      // Si no se pintara antes de quitar la espera, se vería el ejemplo y se pedirían sus fotos.
      else flushSync(update);
      document.documentElement.removeAttribute('data-pending');
    };
    visit();
    addEventListener('popstate', visit);
    return () => removeEventListener('popstate', visit);
  }, [catalog, baseUrl]);

  useEffect(() => {
    document.title =
      result && result.bikes.length > 1 ? joinNames(result.bikes) : TITLE;
  }, [result]);

  // El control que se ha usado ya no existe, y sin esto el teclado volvería al principio.
  // biome-ignore lint/correctness/useExhaustiveDependencies: los controles cambian con las motos.
  useEffect(() => {
    for (const control of next.current.splice(0)) {
      const found = root.current?.querySelector<HTMLElement>(control);
      if (found) return found.focus();
    }
  }, [result]);

  const bikes = result?.bikes ?? [];
  const ids = bikes.map(({ id }) => id);
  const open = (chosen: IndexedBike[], focus: string[]) => {
    next.current = focus;
    history.pushState(
      null,
      '',
      chosen.length
        ? versusUrl(baseUrl, chosen.map(named))
        : `${baseUrl}comparar/`,
    );
    // Sin el catálogo, todavía nadie atiende a los cambios de dirección.
    if (!catalog) setResult(chosen.length ? compare(chosen) : undefined);
    dispatchEvent(new PopStateEvent('popstate'));
  };
  const add = (bike: IndexedBike) => open([...bikes, bike], [SEEKER, REMOVER]);
  const picker = (
    <BikePicker
      label={bikes.length ? 'Añadir otra moto' : 'Elige la primera moto'}
      baseUrl={baseUrl}
      catalog={catalog?.filter(({ id }) => !ids.includes(id))}
      onPick={add}
      key={ids.join()}
    />
  );
  const [only] = bikes.length === 1 ? bikes : [];
  const duel = compare(featured);

  return (
    <div className="comparator" ref={root}>
      <p role="status" className="sr-only">
        {bikes.length > 1
          ? `Comparativa: ${joinNames(bikes)}`
          : bikes[0] && `${bikes[0].model} elegida. Añade otra para comparar`}
      </p>
      {failed && (
        <div className="wrap" role="alert">
          <p>
            No se ha podido cargar el{' '}
            {failed === 'catalog' ? 'catálogo' : 'buscador'}. Comprueba la
            conexión.
          </p>
          <button
            type="button"
            className="btn"
            // El navegador puede recordar el fallo del buscador hasta que se recarga la página.
            onClick={
              failed === 'catalog' ? () => load() : () => location.reload()
            }
          >
            Reintentar
          </button>
        </div>
      )}
      {result && bikes.length ? (
        <Versus
          result={result}
          warning={result.warning}
          names={only ? `Comparar la ${fullName(only)}` : joinNames(bikes)}
          baseUrl={baseUrl}
          onRemove={(bike) =>
            open(
              bikes.filter((one) => one !== bike),
              [REMOVER, SEEKER],
            )
          }
          picker={
            only ? (
              <>
                {picker}
                <Rivals
                  bikes={rivalsOf(
                    only,
                    catalog?.filter(
                      ({ category }) => category === only.category,
                    ) ?? [],
                  )}
                  baseUrl={baseUrl}
                  onPick={add}
                />
              </>
            ) : (
              bikes.length < MAX_COMPARED && picker
            )
          }
        />
      ) : (
        <div className="start">
          <header className="wrap">
            <div>
              <h1>Comparar motos</h1>
              <p>
                Hasta {MAX_COMPARED} a la vez, a escala real, con todos sus
                datos y cuándo conviene cada una.
              </p>
            </div>
            <div className="first">
              {result?.warning && <p className="warning">{result.warning}</p>}
              {catalog ? picker : <div className="waiting" />}
            </div>
          </header>
          <h2 className="sr-only">{joinNames(featured)}</h2>
          <Wall
            bikes={featured}
            advice={adviceFor(duel.verdict, featured).own}
            baseUrl={baseUrl}
          >
            <a href={versusUrl(baseUrl, featured.map(named))} className="btn">
              Ver todos sus datos
            </a>
          </Wall>
          {children}
        </div>
      )}
    </div>
  );
}
