import { LayoutGrid, Table2 } from 'lucide-react';
import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { isFromSite } from '~/arrival';
import type { IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import BikeCard from '~/components/BikeCard';
import {
  describeUnknown,
  type Facets,
  type Filters,
  type Order,
  RANGE_KEYS,
  type RangeKey,
  rangeOf,
  readFilters,
  select,
} from '~/explore/filters';
import { loadCatalog } from '~/explore/load';
import { rankByWeights, sortBy, type Weights } from '~/explore/ranking';
import { leadingFigure } from '~/explore/view';
import { markButtons } from '~/garage';
import type { Recommendation } from '~/search/recommend';
import ActiveFilters from './ActiveFilters';
import BikeTable from './BikeTable';
import FilterPanel from './FilterPanel';
import FilterSheet from './FilterSheet';
import NoMatches from './NoMatches';
import Reasons from './Reasons';
import { useSavedHeight, useView } from './useView';
import './explorer.css';

const BEST = 12;
/** Sin filtros ni lista, primero van las motos que más se matriculan. */
export const POPULAR: Weights = { ventas: 100 };
const VIEWS = [
  { name: 'Fotos', isTable: false, Icon: LayoutGrid },
  { name: 'Tabla', isTable: true, Icon: Table2 },
];

/** Datos con una aclaración, y cómo se reconocen en una búsqueda escrita. */
const EXPLAINED: [RangeKey, RegExp][] = [
  ['precio', /precio|barata|cara$/i],
  ['autonomia', /autonomía/i],
];

/** Frases de la respuesta que repiten las primeras motos o el recuento, que ya se ven. */
const REPEATED = /^(La que mejor encaja|Después,)/;
const COUNTED = /^[\d.]+ motos? cumplen? (los requisitos|todo lo que pides)\./;

/** Ancho a partir del cual los filtros caben al lado de la lista. */
const WIDE = '(min-width: 64rem)';
const watchWidth = (onChange: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

interface Props {
  baseUrl: string;
  indexUrl: string;
  /** Primeras motos y recuentos, calculados al compilar para que se vean sin esperar. */
  initial: { bikes: IndexedBike[]; total: number; facets: Facets };
  /** Filtros de la lista, escritos como en la dirección. */
  presetQuery?: string;
  weights?: Weights | undefined;
}

type Found = Recommendation & { query: string };

export default function Explorer({
  baseUrl,
  indexUrl,
  initial,
  presetQuery = '',
  weights = POPULAR,
}: Props) {
  const preset = useMemo(
    () => readFilters(new URLSearchParams(presetQuery)),
    [presetQuery],
  );
  // Los controles usan estilos en línea, que la política de seguridad bloquea en el HTML. Por eso los
  // filtros se dibujan en el navegador, y solo donde se ven.
  const isWide = useSyncExternalStore(
    watchWidth,
    () => matchMedia(WIDE).matches,
    () => false,
  );
  const top = useRef<HTMLDivElement>(null);
  const { view, applied, shown, isOpen, go, toggle, showMore } = useView(
    preset,
    top,
  );
  const { query, filters, order, isTable } = view;
  const [catalog, setCatalog] = useState<IndexedBike[]>();
  const [found, setFound] = useState<Found>();
  const [failed, setFailed] = useState<'catalog' | 'search'>();

  const load = () => {
    setFailed(undefined);
    loadCatalog(indexUrl).then(setCatalog, () => setFailed('catalog'));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: el catálogo se pide una vez.
  useEffect(load, []);

  // Antes de pintar, para que la cabecera no se vea aparecer ni desaparecer.
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-searching', Boolean(query));
    // El buscador de la cabecera enseña la búsqueda, para poder retocarla.
    const field = document.querySelector<HTMLInputElement>('#buscar');
    // Así no se borra lo que ya se esté escribiendo.
    if (field) field.defaultValue = query;
  }, [query]);

  useEffect(() => {
    if (!query) return;
    let isCurrent = true;
    // El buscador solo se descarga cuando se escribe una búsqueda, y a la vez que el catálogo.
    import('~/search/answer').then(
      ({ answer }) => {
        if (!catalog || !isCurrent) return;
        const result = answer(query, catalog);
        if (result.kind === 'comparison')
          location.replace(
            `${baseUrl}comparar/?q=${encodeURIComponent(query)}${isFromSite(baseUrl) ? '' : '&origen=enlace'}`,
          );
        else setFound({ ...result, query });
      },
      // Si falla antes de que llegue el catálogo, se vuelve a pedir con él.
      () => catalog && isCurrent && setFailed('search'),
    );
    return () => {
      isCurrent = false;
    };
  }, [catalog, query, baseUrl]);

  const answered = found?.query === query ? found : undefined;
  // Cuando no coinciden, el recuento de arriba incluye motos que solo se acercan a lo que se pide.
  const isExact = answered?.total === answered?.candidates.length;
  const pool = useMemo(
    () => (query ? answered?.candidates.map(({ bike }) => bike) : catalog),
    [query, answered, catalog],
  );
  const selection = useMemo(
    () => pool && select(pool, applied),
    [pool, applied],
  );
  const bikes = useMemo(() => {
    if (!selection) return undefined;
    if (order !== 'mejores') return sortBy(selection.bikes, order);
    return query ? selection.bikes : rankByWeights(selection.bikes, weights);
  }, [selection, order, query, weights]);

  // Sin ninguna moto, la respuesta explica por qué en el sitio de la lista.
  const [title = '', ...details] =
    answered && !answered.candidates.length
      ? answered.summary.join(' ').split(/(?<=\.) /)
      : [];
  const reason = title
    ? { title: title.slice(0, -1), details: details.join(' ') }
    : undefined;
  // Con filtros o con otro orden, parte de la respuesta deja de ser cierta.
  const outdated = [
    ...(bikes?.length === pool?.length ? [] : (answered?.ofWhole ?? [])),
    ...(order === 'mejores' ? [] : (answered?.ofOrder ?? [])),
  ];

  // Hasta que llega el catálogo se enseña lo que se calculó al compilar, si es lo que se pide.
  const isInitial = !query && filters === preset && order === 'mejores';
  const list = bikes ?? (isInitial ? initial.bikes : undefined);
  const total = bikes?.length ?? (isInitial ? initial.total : undefined);
  const facets = selection?.facets ?? initial.facets;
  const missing = selection?.unknown ? describeUnknown(selection) : undefined;
  const notes = new Map(
    answered?.candidates.map((candidate) => [candidate.bike, candidate]),
  );
  const first = leadingFigure(order, query ? {} : weights, applied, preset);

  // biome-ignore lint/correctness/useExhaustiveDependencies: hay botones nuevos con cada lista.
  useEffect(() => markButtons(), [list, shown, isTable]);

  const hasFailed = Boolean(failed && !list);
  const isReady = Boolean(list) || hasFailed;
  useEffect(() => {
    if (isReady) document.documentElement.removeAttribute('data-pending');
  }, [isReady]);
  useSavedHeight(bikes);

  const filter = (next: Filters) => go({ filters: next });

  const card = (bike: IndexedBike, index: number, isRanked: boolean) => (
    <BikeCard
      key={bike.id}
      bike={bike}
      baseUrl={baseUrl}
      isEager={index < 2}
      place={isRanked ? index + 1 : undefined}
      first={first}
    >
      {answered && (
        <Reasons
          bike={bike}
          facts={notes.get(bike)?.facts ?? []}
          misses={notes.get(bike)?.misses ?? []}
          criteria={answered.criteria}
          first={first}
        />
      )}
    </BikeCard>
  );

  let results: ReactNode;
  if (hasFailed)
    results = (
      <div className="empty" role="alert">
        <h2>
          No se ha podido cargar el{' '}
          {failed === 'catalog' ? 'catálogo' : 'buscador'}
        </h2>
        <p>Comprueba la conexión y vuelve a intentarlo.</p>
        <button
          type="button"
          className="btn"
          // El navegador puede recordar el fallo del buscador hasta que se recarga la página.
          onClick={failed === 'catalog' ? load : () => location.reload()}
        >
          Reintentar
        </button>
      </div>
    );
  else if (!list)
    // La respuesta a una búsqueda ocupa más o menos, y los huecos se moverían al llegar.
    results = !query && (
      <ol className="cards" aria-hidden="true">
        {Array.from({ length: BEST }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: son huecos iguales.
          <li key={index} className="card">
            <span className="tile tone-drawing" />
          </li>
        ))}
      </ol>
    );
  else if (!list.length)
    results = (
      <NoMatches
        pool={pool ?? []}
        filters={applied}
        missing={missing}
        reason={reason}
        onFilter={filter}
        onClear={() => go({ filters: {}, query: '' })}
      />
    );
  else if (isTable)
    results = (
      <BikeTable
        bikes={list.slice(0, shown)}
        baseUrl={baseUrl}
        order={order}
        onSort={(next) => go({ order: next })}
      />
    );
  else if (order === 'mejores' && list.length > BEST)
    results = (
      <>
        <h2>
          {query
            ? 'Las 12 que mejor encajan'
            : weights === POPULAR
              ? 'Las 12 más matriculadas'
              : 'Las 12 mejores'}
        </h2>
        <ol className="cards best">
          {list.slice(0, BEST).map((bike, index) => card(bike, index, true))}
        </ol>
        <h2>El resto de la lista</h2>
        <ol className="cards" start={BEST + 1}>
          {list
            .slice(BEST, shown)
            .map((bike, index) => card(bike, index + BEST, false))}
        </ol>
      </>
    );
  else
    results = (
      <ol className="cards">
        {list
          .slice(0, shown)
          .map((bike, index) => card(bike, index, order === 'mejores'))}
      </ol>
    );

  return (
    <div
      className="explorer wrap"
      ref={top}
      data-live={Boolean(catalog) || undefined}
    >
      <aside aria-label="Filtros">
        <a className="skip" href="#motos">
          Saltar a las motos
        </a>
        {/* Con una búsqueda, las opciones y sus recuentos dependen de la respuesta. */}
        {isWide && (!query || answered) && (
          <FilterPanel filters={filters} facets={facets} onChange={filter} />
        )}
      </aside>
      <div className="found" id="motos" tabIndex={-1}>
        <div className="toolbar">
          {/* Con el panel de filtros abierto, solo se anuncia lo que lleva escrito `aria-live`. */}
          <p role="status" aria-live="polite" tabIndex={-1}>
            {total === undefined ? (
              !hasFailed && 'Buscando…'
            ) : (
              <>
                <b>{formatNumber(total)}</b> {total === 1 ? 'moto' : 'motos'}
                {reason && <span className="sr-only">. {reason.title}.</span>}
              </>
            )}
          </p>
          <FilterSheet
            isOpen={isOpen}
            onToggle={toggle}
            filters={filters}
            facets={facets}
            total={total}
            missing={missing}
            onChange={filter}
          />
          <label className="order">
            <span>Ordenar por</span>
            <select
              value={order}
              onChange={({ target }) => go({ order: target.value as Order })}
            >
              <option value="mejores">
                {query
                  ? 'Mejor encaje'
                  : weights === POPULAR
                    ? 'Más matriculadas'
                    : 'Las mejores'}
              </option>
              {RANGE_KEYS.map((key) => (
                <option key={key} value={key}>
                  {rangeOf(key).order}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="views">
            <legend className="sr-only">Vista</legend>
            {VIEWS.map(({ name, isTable: value, Icon }) => (
              <label key={name}>
                <input
                  type="radio"
                  name="view"
                  checked={isTable === value}
                  onChange={() => go({ isTable: value })}
                />
                <span>
                  <Icon size={18} aria-hidden="true" /> <b>{name}</b>
                </span>
              </label>
            ))}
          </fieldset>
        </div>
        {/* La nota se mantiene mientras se filtra, para que la lista no cambie de altura. */}
        {total !== 0 &&
          !hasFailed &&
          weights === POPULAR &&
          !query &&
          order === 'mejores' && (
            <p className="ranking">
              Las motos recientes cuentan más y primero va una generación de
              cada modelo.
            </p>
          )}
        <ActiveFilters
          query={query}
          filters={filters}
          preset={preset}
          owner={weights === POPULAR ? 'la marca' : 'la lista'}
          onFilter={filter}
          onClearQuery={() => go({ query: '' })}
        />
        {query && !hasFailed && !reason && (
          <div className="summary">
            {/* Este texto reserva el sitio de la respuesta, para que la lista no se mueva cuando llegue. */}
            {!answered && <p>Buscando las motos que mejor encajan…</p>}
            {answered?.summary
              .filter(
                (one) =>
                  !REPEATED.test(one) &&
                  !(isExact && COUNTED.test(one)) &&
                  !outdated.includes(one),
              )
              .map((one) => (
                <p key={one}>{one}</p>
              ))}
          </div>
        )}
        {!hasFailed &&
          EXPLAINED.map(
            ([key, pattern]) =>
              (applied[key] ||
                order === key ||
                answered?.criteria.some((one) => pattern.test(one))) && (
                <p key={key} className="unknown">
                  <b>{rangeOf(key).label}.</b> {rangeOf(key).note}
                </p>
              ),
          )}
        <div className="results" data-stale={filters !== applied || undefined}>
          {results}
        </div>
        {/* El aviso se conoce al llegar el catálogo. Encima de la lista, la empujaría hacia abajo. */}
        {missing && list && list.length > 0 && (
          <p className="unknown">{missing}</p>
        )}
        {list && total !== undefined && total > BEST && (
          <div className="more">
            <p>
              Se muestran {formatNumber(Math.min(shown, list.length))} de{' '}
              {formatNumber(total)}
            </p>
            {failed === 'catalog' && total > list.length ? (
              <>
                <p role="alert">
                  No se ha podido cargar el resto. Comprueba la conexión.
                </p>
                <button type="button" className="btn" onClick={load}>
                  Reintentar
                </button>
              </>
            ) : (
              // Antes de que llegue el catálogo no hay más motos que enseñar.
              bikes &&
              total > shown && (
                <button type="button" className="btn" onClick={showMore}>
                  Ver más motos
                </button>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
