import { LayoutGrid, SlidersHorizontal, Table2, X } from 'lucide-react';
import {
  type ReactNode,
  startTransition,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import BikeCard from '~/components/BikeCard';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '~/components/ui/sheet';
import {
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
import { leadingFigure, readView, type View, writeView } from '~/explore/view';
import { markButtons } from '~/garage';
import type { Recommendation } from '~/search/recommend';
import ActiveFilters, { listActive } from './ActiveFilters';
import BikeTable from './BikeTable';
import FilterPanel from './FilterPanel';
import Reasons from './Reasons';
import './explorer.css';

export const BEST = 12;
const PAGE = 48;
/** Sin filtros ni lista, primero van las motos que más se matriculan. */
export const POPULAR: Weights = { ventas: 100 };
const NONE: Filters = {};
const VIEWS = [
  { name: 'Fotos', isTable: false, Icon: LayoutGrid },
  { name: 'Tabla', isTable: true, Icon: Table2 },
];

/** Datos con una aclaración, y cómo se reconocen en una búsqueda escrita. */
const EXPLAINED: [RangeKey, RegExp][] = [
  ['precio', /precio|barata|cara$/i],
  ['autonomia', /autonomía/i],
];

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
  const [view, setView] = useState<View>(() => readView('', preset));
  // Filtros que ya cumple la lista. Rehacerla es lento, y primero se pinta el control pulsado.
  const [applied, setApplied] = useState(view.filters);
  const [shown, setShown] = useState(PAGE);
  const [catalog, setCatalog] = useState<IndexedBike[]>();
  const [found, setFound] = useState<Found>();
  const [failed, setFailed] = useState<'catalog' | 'search'>();
  // Búsqueda que había en la dirección al abrir el panel de filtros. Sin ella, está cerrado.
  const [opened, setOpened] = useState<string>();
  const top = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLParagraphElement>(null);
  const { query, filters, order, isTable } = view;

  const load = () => {
    setFailed(undefined);
    loadCatalog(indexUrl).then(setCatalog, () => setFailed('catalog'));
  };

  // La dirección manda: al abrir la página, al volver atrás y al avanzar.
  const read = () => {
    const next = readView(location.search, preset);
    setView(next);
    // Sin esperar, para que el navegador pueda volver a la altura que tenía la lista.
    setApplied(next.filters);
    setShown(history.state?.shown ?? PAGE);
  };
  const travel = useEffectEvent(() => {
    if (opened === undefined) return read();
    // Con el panel abierto, Atrás lo cierra y conserva los filtros elegidos.
    setOpened(undefined);
    if (written === opened) return;
    push(written);
    // El navegador vuelve a la altura que tenía la lista anterior.
    requestAnimationFrame(showStart);
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: solo depende de la página.
  useLayoutEffect(() => {
    read();
    load();
    addEventListener('popstate', travel);
    return () => removeEventListener('popstate', travel);
  }, []);

  // El buscador de la cabecera enseña la búsqueda, para poder retocarla.
  useEffect(() => {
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
            `${baseUrl}comparar/?q=${encodeURIComponent(query)}`,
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

  // Hasta que llega el catálogo se enseña lo que se calculó al compilar, si es lo que se pide.
  const isInitial = !query && filters === preset && order === 'mejores';
  const list = bikes ?? (isInitial ? initial.bikes : undefined);
  const total = bikes?.length ?? (isInitial ? initial.total : undefined);
  const facets = selection?.facets ?? initial.facets;
  const notes = new Map(
    answered?.candidates.map((candidate) => [candidate.bike, candidate]),
  );
  const first = leadingFigure(order, query ? {} : weights, applied, preset);
  const active = listActive(filters);

  // biome-ignore lint/correctness/useExhaustiveDependencies: hay botones nuevos con cada lista.
  useEffect(() => markButtons(), [list, shown, isTable]);

  const hasFailed = Boolean(failed && !list);
  const isReady = Boolean(list) || hasFailed;
  useEffect(() => {
    if (!isReady) return;
    document.documentElement.removeAttribute('data-pending');
    // El navegador recupera el desplazamiento antes de que haya motos.
    if (history.state?.scrollY && bikes) scrollTo(0, history.state.scrollY);
  }, [isReady, bikes]);
  useEffect(() => {
    const save = () =>
      history.replaceState({ ...history.state, shown, scrollY }, '');
    addEventListener('pagehide', save);
    return () => removeEventListener('pagehide', save);
  }, [shown]);

  const written = writeView(view, preset);
  /** Si la lista empieza más arriba, sus primeras motos no se verían. */
  const showStart = () => {
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0)
      top.current?.scrollIntoView();
  };
  const push = (search: string) =>
    history.pushState(null, '', location.pathname + search);
  const leave = () =>
    history.replaceState({ ...history.state, shown, scrollY }, '');
  const go = (change: Partial<View>) => {
    const next = { ...view, ...change };
    const search = writeView(next, preset);
    if (opened === undefined) {
      leave();
      push(search);
    } else history.replaceState(null, '', location.pathname + search);
    setView(next);
    const apply = () => setApplied(next.filters);
    if (next.query === query) startTransition(apply);
    else apply();
    setShown(PAGE);
    showStart();
    // El botón pulsado ya no existe o va a desaparecer con la lista vacía, y sin esto el teclado
    // volvería al principio.
    if (opened === undefined)
      requestAnimationFrame(() => {
        const { activeElement } = document;
        if (activeElement === document.body || activeElement?.closest('.empty'))
          count.current?.focus({ preventScroll: true });
      });
  };
  const filter = (next: Filters) => go({ filters: next });
  // El panel ocupa un paso del historial, para que Atrás lo cierre. Al cerrarlo de otra forma, ese
  // paso se queda si se ha filtrado, y Atrás lo deshace. Si no, se retira.
  const toggle = (isOpen: boolean) => {
    if (isOpen) {
      leave();
      push(written);
    } else if (written === opened) history.back();
    setOpened(isOpen ? written : undefined);
  };
  const showMore = () => {
    // Se guarda al momento, porque Atrás y Adelante no avisan antes de cambiar de dirección.
    history.replaceState({ shown: shown + PAGE }, '');
    setShown(shown + PAGE);
    // El botón se aleja o desaparece. El foco pasa a la primera moto nueva.
    requestAnimationFrame(() =>
      top.current
        ?.querySelectorAll<HTMLElement>('.results h3 a, .results tbody th a')
        [shown]?.focus(),
    );
  };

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
    results = (
      <ol className="cards" aria-hidden="true">
        {Array.from({ length: BEST }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: son huecos iguales.
          <li key={index} className="card">
            <span className="tile tone-drawing" />
          </li>
        ))}
      </ol>
    );
  else if (!list.length) {
    const asked = listActive(applied);
    results = (
      <div className="empty">
        <h2>Ninguna moto cumple todo</h2>
        <p>
          {asked.length
            ? 'Prueba a quitar uno de los filtros:'
            : 'Prueba a escribirlo de otra forma o usa los filtros.'}
        </p>
        <ul>
          {pool &&
            asked
              .map((one) => ({
                ...one,
                count: select(pool, one.without).bikes.length,
              }))
              .filter(({ count }) => count)
              .map(({ key, text, without, count }) => (
                <li key={key + text}>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => filter(without)}
                  >
                    Quitar «{text}» <small>({formatNumber(count)})</small>
                  </button>
                </li>
              ))}
        </ul>
        <button
          type="button"
          className="link"
          onClick={() => go({ filters: NONE, query: '' })}
        >
          Quitarlo todo y ver el catálogo entero
        </button>
      </div>
    );
  } else if (isTable)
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
          <p role="status" aria-live="polite" tabIndex={-1} ref={count}>
            {total === undefined ? (
              !hasFailed && 'Buscando…'
            ) : (
              <>
                <b>{formatNumber(total)}</b> {total === 1 ? 'moto' : 'motos'}
              </>
            )}
          </p>
          <Sheet open={opened !== undefined} onOpenChange={toggle}>
            <SheetTrigger className="btn btn-quiet open-filters">
              <SlidersHorizontal size={18} aria-hidden="true" /> Filtros
              {active.length > 0 && <b className="count">{active.length}</b>}
            </SheetTrigger>
            <SheetContent
              side="left"
              className="filter-sheet data-[side=left]:w-[min(100vw,25rem)] data-[side=left]:sm:max-w-none"
            >
              <header>
                <SheetTitle>Filtros</SheetTitle>
                <SheetClose aria-label="Cerrar los filtros">
                  <X size={22} aria-hidden="true" />
                </SheetClose>
              </header>
              <div className="groups">
                <FilterPanel
                  filters={filters}
                  facets={facets}
                  onChange={filter}
                />
              </div>
              <footer>
                {active.length > 0 && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => filter(NONE)}
                  >
                    Quitar todos
                  </button>
                )}
                <SheetClose className="btn">
                  Ver {formatNumber(total ?? 0)}{' '}
                  {total === 1 ? 'moto' : 'motos'}
                </SheetClose>
              </footer>
            </SheetContent>
          </Sheet>
          <label className="order">
            <span>Ordenar por</span>
            <select
              value={order}
              onChange={({ target }) => go({ order: target.value as Order })}
            >
              <option value="mejores">
                {query
                  ? 'Las que mejor encajan'
                  : weights === POPULAR
                    ? 'Las más matriculadas'
                    : 'Las mejores'}
              </option>
              {RANGE_KEYS.map((key) => (
                <option key={key} value={key}>
                  {rangeOf(key).label}
                  {key === 'anos'
                    ? ', de más nueva a más antigua'
                    : rangeOf(key).isDescending
                      ? ', de más a menos'
                      : ', de menos a más'}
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
        {/* También mientras se filtra, para que la lista no salte después. */}
        {total !== 0 &&
          !hasFailed &&
          weights === POPULAR &&
          !query &&
          order === 'mejores' && (
            <p className="ranking">
              Las recientes cuentan más y primero va una generación de cada
              modelo.
            </p>
          )}
        <ActiveFilters
          query={query}
          active={active}
          onFilter={filter}
          onClearQuery={() => go({ query: '' })}
        />
        {query && !hasFailed && (
          <div className="summary">
            {/* Guarda el sitio de la respuesta, para que la lista no salte al llegar. */}
            {!answered && <p>Buscando las que mejor encajan…</p>}
            {answered?.summary.map((one) => (
              <p
                key={one}
                // Las primeras motos ya se ven justo debajo.
                className={
                  /^(La que mejor encaja|Después,)/.test(one)
                    ? 'sr-only'
                    : undefined
                }
              >
                {one}
              </p>
            ))}
          </div>
        )}
        {selection && selection.unknown > 0 && list && list.length > 0 && (
          <p className="unknown">
            Otras {formatNumber(selection.unknown)} podrían encajar, pero les
            falta alguno de los datos que se piden.
          </p>
        )}
        {list &&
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
        <div className="results">{results}</div>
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
