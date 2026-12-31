import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
  type ChoiceKey,
  choiceOf,
  describeLimits,
  type Facets,
  type Filters,
  isRange,
  type RangeKey,
  rangeOf,
} from '~/explore/filters';
import ChoiceFilter from './ChoiceFilter';
import RangeFilter from './RangeFilter';
import SeatReach from './SeatReach';

type Key = ChoiceKey | RangeKey;

/** Filtros que casi todos usan, en el orden en que se suelen decidir. */
const MAIN: Key[] = ['tipo', 'carnet', 'potencia', 'asiento', 'precio', 'anos'];
const OTHERS: Key[] = [
  'marca',
  'cilindrada',
  'peso',
  'consumo',
  'autonomia',
  'velocidad',
  'energia',
  'cilindros',
  'disposicion',
  'transmision',
  'foto',
];
/** Salen desplegados los primeros, y también los que ya tienen algo elegido al abrir el panel. */
const OPEN = 4;

const isEmpty = ({ ranges, choices }: Facets, key: Key) =>
  !Object.values(isRange(key) ? ranges[key] : choices[key]).some(Boolean);

/** Lo elegido en un filtro, para leerlo sin desplegarlo: «65 a 130 CV» o «Naked, Trail». */
function describe(filters: Filters, key: Key): string | undefined {
  if (isRange(key)) {
    const limits = filters[key];
    return limits && describeLimits(key, limits).replace(/^de /, '');
  }
  const names = filters[key]?.map(choiceOf(key).name);
  return names && names.length > 2
    ? `${names.length} opciones`
    : names?.join(', ');
}

export interface PanelProps {
  filters: Filters;
  facets: Facets;
  /** Foto de cada tipo de moto. */
  faces?: Record<string, string> | undefined;
  /** La página es de una marca, y ese filtro no se puede cambiar. */
  brand?: boolean | undefined;
  onChange: (filters: Filters) => void;
}

export default function FilterPanel({
  filters,
  facets,
  faces,
  brand,
  onChange,
}: PanelProps) {
  // En un móvil es lento dibujar los 17 a la vez. Los plegados esperan a que se abran.
  const [open] = useState(
    () =>
      new Set([
        ...MAIN.slice(0, OPEN),
        ...[...MAIN, ...OTHERS].filter((key) => filters[key]),
      ]),
  );
  const [drawn, setDrawn] = useState(open);
  const change = (key: Key, value: Filters[typeof key]) => {
    const { [key]: _, ...others } = filters;
    onChange(value ? { ...others, [key]: value } : others);
  };
  // En las eléctricas no consta la potencia ni el carnet. El grupo que se vacía al filtrar se queda,
  // para que los demás no se muevan.
  const [first] = useState(facets);
  const isShown = (key: Key) =>
    !(brand && key === 'marca') &&
    (filters[key] || !isEmpty(first, key) || !isEmpty(facets, key));
  const group = (key: Key) => {
    const chosen = describe(filters, key);
    return (
      <details key={key} className="group" open={open.has(key)}>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: ya es un control de `details`. */}
        <summary onClick={() => setDrawn(new Set(drawn).add(key))}>
          {(isRange(key) ? rangeOf(key) : choiceOf(key)).label}
          {chosen && (
            <span>
              <span className="sr-only">, </span>
              {chosen}
            </span>
          )}
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        {drawn.has(key) &&
          (isRange(key) ? (
            <>
              <RangeFilter
                name={key}
                limits={filters[key]}
                bars={facets.ranges[key]}
                onChange={(limits) => change(key, limits)}
              />
              {key === 'asiento' && (
                <SeatReach
                  limits={filters.asiento}
                  onChange={(limits) => change(key, limits)}
                />
              )}
            </>
          ) : (
            <ChoiceFilter
              name={key}
              chosen={filters[key]}
              counts={facets.choices[key]}
              faces={key === 'tipo' ? faces : undefined}
              onChange={(values) => change(key, values)}
            />
          ))}
      </details>
    );
  };
  const others = OTHERS.filter(isShown);
  return (
    <>
      {MAIN.filter(isShown).map(group)}
      <details
        className="rest"
        open={OTHERS.some((key) => open.has(key) && isShown(key))}
      >
        <summary>
          Más filtros ({others.length})
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        {others.map(group)}
      </details>
    </>
  );
}
