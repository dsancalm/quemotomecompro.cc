import { type ReactNode, useEffect, useLayoutEffect, useState } from 'react';
import { versusUrl } from '~/bike/versus';
import { pictureOf } from '~/catalog/drawings';
import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { loadCatalog } from '~/explore/load';
import { park, parkedIds, unpark } from '~/garage';
import { type Comparison, compare, MAX_COMPARED } from '~/search/compare';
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

/**
 * Busca las motos de la dirección. Los identificadores van antes que el texto, porque los enlaces
 * antiguos llevan los dos y el texto no distingue las generaciones.
 */
async function read(catalog: IndexedBike[]): Promise<Comparison | undefined> {
  const params = new URLSearchParams(location.search);
  const query = params.get('q');
  const asked = params.getAll('id');
  const ids = [...new Set(asked.length || query ? asked : parkedIds())];
  const bikes = ids.flatMap(
    (id) => catalog.find((bike) => bike.id === id) ?? [],
  );
  if (query && (!ids.length || bikes.length < ids.length)) {
    const { answer } = await import('~/search/answer');
    const found = answer(query, catalog);
    return found.kind === 'comparison' ? found : undefined;
  }
  return bikes.length ? compare(bikes.slice(0, MAX_COMPARED)) : undefined;
}

export default function Comparator({ baseUrl, indexUrl, children }: Props) {
  const [catalog, setCatalog] = useState<IndexedBike[]>();
  const [result, setResult] = useState<Comparison>();
  const [failed, setFailed] = useState<'catalog' | 'search'>();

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
    let isCurrent = true;
    const show = async () => {
      let hasFailed = false;
      const found = await read(catalog).catch(() => {
        hasFailed = true;
        return undefined;
      });
      if (!isCurrent) return;
      setResult(found);
      setFailed(hasFailed ? 'search' : undefined);
      document.title =
        found && found.bikes.length > 1 ? joinNames(found.bikes) : TITLE;
      document.documentElement.removeAttribute('data-pending');
    };
    show();
    addEventListener('popstate', show);
    return () => {
      isCurrent = false;
      removeEventListener('popstate', show);
    };
  }, [catalog]);

  const bikes = result?.bikes ?? [];
  const ids = bikes.map(({ id }) => id);
  const open = (next: IndexedBike[]) => {
    history.pushState(
      null,
      '',
      next.length
        ? versusUrl(
            baseUrl,
            next.map(({ id }) => id),
          )
        : `${baseUrl}comparar/`,
    );
    dispatchEvent(new PopStateEvent('popstate'));
  };
  const add = (bike: IndexedBike) => {
    park({ id: bike.id, name: fullName(bike), photo: pictureOf(bike) }, ids);
    open([...bikes, bike]);
  };
  const remove = (bike: IndexedBike) => {
    unpark(bike.id, ids);
    open(bikes.filter((one) => one !== bike));
  };

  const picker = (
    <BikePicker
      label={bikes.length ? 'Añadir otra moto' : 'Elige la primera moto'}
      baseUrl={baseUrl}
      catalog={catalog?.filter((bike) => !bikes.includes(bike))}
      onPick={add}
      key={ids.join()}
    />
  );

  return (
    <div className="comparator">
      <p role="status" className="sr-only">
        {bikes.length > 1 && `Comparativa de ${joinNames(bikes)}`}
      </p>
      {failed && (
        <div className="wrap">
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
          onRemove={remove}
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
