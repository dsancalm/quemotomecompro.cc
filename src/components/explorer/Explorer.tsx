import { ChartScatter, LayoutGrid, Table2 } from 'lucide-react';
import {
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { isFromSite } from '~/arrival';
import {
  describeStature,
  readStature,
  saveStature,
  toldStature,
} from '~/bike/stature';
import type { IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import BikeCard, { withOwnPhoto } from '~/components/BikeCard';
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
import { isShowable, markOf } from '~/explore/podium';
import { rankByWeights, sortBy, type Weights } from '~/explore/ranking';
import { fixBrand, type Look, leadingFigure } from '~/explore/view';
import { describeOrder, nameFound, wishedFigure } from '~/explore/wishes';
import { markButtons } from '~/garage';
import type { Recommendation } from '~/search/recommend';
import { reachableSeat } from '~/search/rider';
import ActiveFilters from './ActiveFilters';
import Asked from './Asked';
import BikeTable from './BikeTable';
import FilterSheet from './FilterSheet';
import NoMatches from './NoMatches';
import { orNotice } from './orNotice';
import Reasons from './Reasons';
import { useStature } from './SeatReach';
import { useSavedHeight, useView } from './useView';
import './explorer.css';

const BEST = 12;
/** Sin filtros ni lista, primero van las motos que más se matriculan. */
export const POPULAR: Weights = { ventas: 100 };
const VIEWS: { name: string; look: Look; Icon: typeof LayoutGrid }[] = [
  { name: 'Fotos', look: 'fotos', Icon: LayoutGrid },
  { name: 'Tabla', look: 'tabla', Icon: Table2 },
  { name: 'Mapa', look: 'mapa', Icon: ChartScatter },
];
// Los controles y el mapa se descargan aparte, para no retrasar las motos.
// El programa del mapa se espera aquí, porque dentro de `BikeMap` su fallo no se vería.
const BikeMap = lazy(() =>
  Promise.all([import('~/components/BikeMap'), import('~/map/map')])
    .then(([map]) => map)
    .catch(orNotice),
);
const FilterPanel = lazy(() => import('./FilterPanel').catch(orNotice));

/** Datos con una aclaración, y cómo se reconocen en una búsqueda escrita. */
const EXPLAINED: [RangeKey, RegExp][] = [
  ['precio', /precio|barata|cara$/i],
  ['autonomia', /autonomía/i],
];

/** Frases de la respuesta que repiten las primeras motos o el recuento, que ya se ven. */
const REPEATED = /^(La que mejor encaja|Después,)/;
const COUNTED = /^[\d.]+ motos? cumplen? (los requisitos|todo lo que pides)\./;

/** La primera sale a lo grande si su foto lo merece o si es la única. */
const isAnswer = ([first, second]: IndexedBike[]) =>
  Boolean(
    first &&
      (isShowable(first) ||
        (!second && first.photo?.cutout && withOwnPhoto(first).photo)),
  );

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
  /** Titular de la página. Al buscar, lo sustituye la frase escrita. */
  title?: string | undefined;
  /** Foto de cada tipo de moto, para elegirlo sin leer. */
  faces?: Record<string, string> | undefined;
  /** Motos que la página ya enseña antes de la lista. Al filtrar u ordenar vuelven a su sitio. */
  skip?: number | undefined;
  /** La lista no se ve al abrir la página, y sus fotos esperan. */
  isBelow?: boolean;
}

type Found = Recommendation & { query: string };

export default function Explorer({
  baseUrl,
  indexUrl,
  initial,
  presetQuery = '',
  weights = POPULAR,
  title,
  faces,
  skip = 0,
  isBelow = false,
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
  const { query, filters, order, look } = view;
  const stature = useStature();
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
  useEffect(() => {
    const told = answered && toldStature(answered.query, answered.criteria);
    // Un enlace compartido lleva la estatura de otra persona, y no sustituye a la que ya se guardó.
    if (told && (isFromSite(baseUrl) || !readStature())) saveStature(told);
  }, [answered, baseUrl]);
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
  const [why = '', ...details] =
    answered && !answered.candidates.length
      ? answered.summary.join(' ').split(/(?<=\.) /)
      : [];
  const reason = why
    ? { title: why.slice(0, -1), details: details.join(' ') }
    : undefined;
  // Con filtros o con otro orden, parte de la respuesta deja de ser cierta.
  const outdated = [
    ...(bikes?.length === pool?.length ? [] : (answered?.ofWhole ?? [])),
    ...(order === 'mejores' ? [] : (answered?.ofOrder ?? [])),
  ];

  // Hasta que llega el catálogo se enseña lo que se calculó al compilar, si es lo que se pide.
  const isInitial = !query && filters === preset && order === 'mejores';
  const list = bikes ?? (isInitial ? initial.bikes : undefined);
  const start = isInitial && look === 'fotos' ? skip : 0;
  const total = bikes?.length ?? (isInitial ? initial.total : undefined);
  const facets = selection?.facets ?? initial.facets;
  const missing = selection?.unknown ? describeUnknown(selection) : undefined;
  const notes = new Map(
    answered?.candidates.map((candidate) => [candidate.bike, candidate]),
  );
  const criteria = answered?.criteria ?? [];
  const first = leadingFigure(order, query ? {} : weights, applied, preset);
  const inOrder =
    answered?.total && order === 'mejores' && describeOrder(criteria);

  // biome-ignore lint/correctness/useExhaustiveDependencies: hay botones nuevos con cada lista.
  useEffect(() => markButtons(), [list, shown, look]);

  // El mapa necesita todas las motos, y no le bastan las que ya van en la página.
  const hasFailed = Boolean(failed && (look === 'mapa' ? !catalog : !list));
  const isReady = Boolean(list) || hasFailed;
  useEffect(() => {
    if (isReady) document.documentElement.removeAttribute('data-pending');
  }, [isReady]);
  useSavedHeight(bikes);

  const filter = (next: Filters) => go({ filters: fixBrand(next, preset) });
  const { marca, ...unbranded } = filters;
  const removable = preset.marca ? unbranded : filters;

  // La lista de las más vendidas no se ordena por una cifra de la ficha.
  const hasMark = !first && !query && weights !== POPULAR;

  const card = (bike: IndexedBike, index: number, isRanked: boolean) => (
    <BikeCard
      key={bike.id}
      bike={bike}
      baseUrl={baseUrl}
      isEager={!isBelow && index < 4}
      place={isRanked ? index + 1 : undefined}
      first={first ?? wishedFigure(criteria, bike)}
      mark={hasMark ? markOf(bike, weights) : undefined}
      stature={stature}
    >
      {answered && (
        <Reasons
          bike={bike}
          facts={notes.get(bike)?.facts ?? []}
          misses={notes.get(bike)?.misses ?? []}
          criteria={answered.criteria}
          first={first ?? wishedFigure(criteria, bike)}
        />
      )}
    </BikeCard>
  );

  const panel = {
    filters,
    facets,
    faces,
    brand: Boolean(preset.marca),
    onChange: filter,
  };
  const onlyA2 = facets.choices.carnet.A2 ?? 0;
  let offer: { text: string; filters: Filters } | undefined;
  if (stature && !query && !filters.asiento)
    offer = {
      text: `Solo a las que llegas con ${describeStature(stature)}`,
      filters: { asiento: [undefined, reachableSeat(stature)] },
    };
  // Con el A2 también se llevan las de 125, que son muchas más y no hace falta sacárselo para ellas.
  else if (
    answered?.criteria.some((one) => one.startsWith('Carnet A2')) &&
    !filters.carnet &&
    onlyA2 &&
    onlyA2 < (total ?? 0)
  )
    offer = {
      text: `Solo las que piden el A2 (${formatNumber(onlyA2)})`,
      filters: { carnet: ['A2'] },
    };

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
        filters={preset.marca ? unbranded : applied}
        missing={missing}
        reason={reason}
        onFilter={filter}
        onAsk={(next) => go({ query: next })}
        onClear={() => go({ filters: fixBrand({}, preset), query: '' })}
      />
    );
  else if (look === 'mapa')
    results = catalog && (
      <Suspense>
        <BikeMap
          baseUrl={baseUrl}
          bikes={catalog}
          lit={list.length < catalog.length ? list : undefined}
          onZone={(zone) => filter({ ...filters, ...zone })}
        />
      </Suspense>
    );
  else if (look === 'tabla')
    results = (
      <BikeTable
        bikes={list.slice(0, shown)}
        baseUrl={baseUrl}
        order={order}
        onSort={(next) => go({ order: next })}
      />
    );
  else
    results = (
      <>
        <h2 className="sr-only">
          {order !== 'mejores'
            ? rangeOf(order).order
            : query
              ? 'Las que mejor encajan'
              : weights === POPULAR
                ? 'Las más matriculadas'
                : 'Las mejores'}
        </h2>
        <ol
          className={
            query && order === 'mejores' && isAnswer(list)
              ? 'cards answer'
              : 'cards'
          }
          start={start + 1}
        >
          {list
            .slice(start, shown)
            .map((bike, index) =>
              card(
                bike,
                index + start,
                order === 'mejores' && (start > 0 || index < BEST),
              ),
            )}
        </ol>
      </>
    );

  return (
    <div
      className="explorer wrap"
      ref={top}
      data-live={Boolean(catalog) || undefined}
    >
      {query ? (
        <Asked
          query={query}
          baseUrl={baseUrl}
          isPage={Boolean(title)}
          catalog={catalog}
          answered={reason ? undefined : answered}
          said={[
            ...(answered?.summary.filter(
              (one) =>
                !REPEATED.test(one) &&
                !(isExact && COUNTED.test(one)) &&
                !outdated.includes(one),
            ) ?? []),
            ...(inOrder ? [inOrder] : []),
          ]}
          isWaiting={!answered && !hasFailed}
          onClear={() => go({ query: '' })}
        />
      ) : (
        title && <h1>{title}</h1>
      )}
      {skip > 0 && (
        <h2>{start ? `Del ${start + 1} en adelante` : 'La lista entera'}</h2>
      )}
      <aside aria-label="Filtros">
        <a className="skip" href="#motos">
          Saltar a las motos
        </a>
        {/* Con una búsqueda, las opciones y sus recuentos dependen de la respuesta. */}
        {isWide && !reason && (!query || answered) && (
          <Suspense>
            <FilterPanel {...panel} />
          </Suspense>
        )}
      </aside>
      <div className="found" id="motos" tabIndex={-1}>
        <div className={reason ? 'toolbar sr-only' : 'toolbar'}>
          {/* Con el panel de filtros abierto, solo se anuncia lo que lleva escrito `aria-live`. */}
          <p role="status" aria-live="polite" tabIndex={-1}>
            {total === undefined ? (
              !hasFailed && 'Buscando…'
            ) : (
              <>
                <b>{formatNumber(total)}</b>{' '}
                {total === 1 ? 'moto' : nameFound(isExact ? criteria : [])}
                {/* Ninguna cumple todo lo que se pide, y sin decirlo parecería que sí. */}
                {answered?.total === 0 &&
                  total > 0 &&
                  (total === 1 ? ' parecida' : ' parecidas')}
                {reason && <span className="sr-only">. {reason.title}.</span>}
              </>
            )}
          </p>
          {!reason && (
            <>
              <ActiveFilters
                filters={removable}
                preset={preset.marca ? {} : preset}
                onFilter={filter}
              >
                {offer && (
                  <button
                    type="button"
                    className="offer"
                    onClick={() => filter({ ...filters, ...offer.filters })}
                  >
                    {offer.text}
                  </button>
                )}
              </ActiveFilters>
              <FilterSheet
                isReady={!isWide && Boolean(list) && Boolean(catalog)}
                isOpen={isOpen}
                onToggle={toggle}
                total={total}
                missing={missing}
                {...panel}
              />
              {look !== 'mapa' && (
                <label className="order">
                  <span>Ordenar por</span>
                  <select
                    value={order}
                    onChange={({ target }) =>
                      go({ order: target.value as Order })
                    }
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
              )}
              <fieldset className="views">
                <legend className="sr-only">Vista</legend>
                {VIEWS.map(({ name, look: value, Icon }) => (
                  <label key={name}>
                    <input
                      type="radio"
                      name="view"
                      checked={look === value}
                      onChange={() => go({ look: value })}
                    />
                    <span>
                      <Icon size={18} aria-hidden="true" /> <b>{name}</b>
                    </span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </div>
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
        {list &&
          list.length > 0 &&
          look === 'fotos' &&
          weights === POPULAR &&
          !query &&
          order === 'mejores' && (
            <p className="unknown">
              Las motos recientes cuentan más y primero va una generación de
              cada modelo.
            </p>
          )}
        {look !== 'mapa' && list && total !== undefined && total > BEST && (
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
                <button
                  type="button"
                  className="btn"
                  onClick={() => showMore(start)}
                >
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
