import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { MAX_COMPARED, versusUrl } from '~/bike/versus';
import { pictureOf } from '~/catalog/drawings';
import { fullName, named, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { loadCatalog } from '~/explore/load';
import { follow, parkedIds } from '~/garage';
import { type Comparison, compare } from '~/search/compare';
import BikePicker from './BikePicker';
import Versus from './Versus';
import './versus.css';

interface Props {
  baseUrl: string;
  indexUrl: string;
  /** Comparativas propuestas, que se muestran cuando no hay ninguna moto elegida. */
  children?: ReactNode;
}

/** Nombres para el título, con los años cuando dos motos comparten el modelo. */
const joinNames = (bikes: IndexedBike[]) =>
  bikes
    .map((bike) =>
      bikes.filter(({ model }) => model === bike.model).length > 1
        ? `${fullName(bike)} de ${yearRange(bike)}`
        : bike.model,
    )
    .join(', ')
    .replace(/, (?=[^,]*$)/, ' o ');

const TITLE = 'Comparador de motos';
const SEEKER = '.picker input';
const REMOVER = '.versus .compare';

/**
 * Busca las motos de la dirección. Los identificadores van antes que el texto, porque los enlaces
 * antiguos llevan los dos y el texto no distingue las generaciones.
 */
async function read(
  catalog: IndexedBike[],
  baseUrl: string,
): Promise<Comparison> {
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
    comparison.summary.push(
      'Alguna moto de este enlace ya no está en el catálogo.',
    );
  return comparison;
}

const parkedFrom = (bike: IndexedBike) => ({
  ...named(bike),
  photo: pictureOf(bike),
});

export default function Comparator({ baseUrl, indexUrl, children }: Props) {
  const [catalog, setCatalog] = useState<IndexedBike[]>();
  const [result, setResult] = useState<Comparison>();
  const [failed, setFailed] = useState<'catalog' | 'search'>();
  const root = useRef<HTMLDivElement>(null);
  /** Dónde continúa el foco tras añadir o quitar una moto, por orden de preferencia. */
  const next = useRef<string[]>([]);

  const load = () => {
    setFailed(undefined);
    loadCatalog(indexUrl).then(setCatalog, () => {
      setFailed('catalog');
      document.documentElement.removeAttribute('data-pending');
    });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo se carga al abrir la página.
  useLayoutEffect(load, []);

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
    const show = async () => {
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
        if (
          shown ||
          (ids.length > 1 &&
            document.referrer.startsWith(location.origin + baseUrl))
        )
          follow(shown ?? ids, next);
        shown = ids;
      }
      setResult(found);
      setFailed(hasFailed ? 'search' : undefined);
      document.title =
        found && found.bikes.length > 1 ? joinNames(found.bikes) : TITLE;
      document.documentElement.removeAttribute('data-pending');
    };
    show();
    addEventListener('popstate', show);
    return () => removeEventListener('popstate', show);
  }, [catalog, baseUrl]);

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
    dispatchEvent(new PopStateEvent('popstate'));
  };
  const picker = (
    <BikePicker
      label={bikes.length ? 'Añadir otra moto' : 'Elige la primera moto'}
      baseUrl={baseUrl}
      catalog={catalog?.filter((bike) => !bikes.includes(bike))}
      onPick={(bike) => open([...bikes, bike], [SEEKER, REMOVER])}
      key={ids.join()}
    />
  );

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
            onClick={failed === 'catalog' ? load : () => location.reload()}
          >
            Reintentar
          </button>
        </div>
      )}
      {result && bikes.length ? (
        <Versus
          result={result}
          baseUrl={baseUrl}
          onRemove={(bike) =>
            open(
              bikes.filter((one) => one !== bike),
              [REMOVER, SEEKER],
            )
          }
          picker={bikes.length < MAX_COMPARED && picker}
        />
      ) : (
        <div className="start">
          <div className="wrap">
            {result?.summary.map((one) => (
              <p key={one}>{one}</p>
            ))}
            {catalog ? picker : <div className="waiting" />}
          </div>
          {children}
        </div>
      )}
    </div>
  );
}
