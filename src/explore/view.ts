import type { FigureSpec } from '~/bike/figures';
import {
  type Filters,
  type Order,
  RANGE_KEYS,
  type RangeKey,
  readFilters,
  writeFilters,
} from './filters';
import type { Weights } from './ranking';

/** Lo que se está viendo del catálogo. Se guarda entero en la dirección, para poder compartirlo. */
export interface View {
  query: string;
  filters: Filters;
  order: Order;
  isTable: boolean;
}

/**
 * Sin filtros en la dirección se aplican los de la lista. Con `todo` no se aplica ninguno, porque
 * se han quitado.
 */
export function readView(search: string, preset: Filters = {}): View {
  const params = new URLSearchParams(search);
  const filters = readFilters(params);
  const isUntouched = !params.has('todo') && !Object.keys(filters).length;
  return {
    query: params.get('q')?.trim() ?? '',
    filters: isUntouched ? preset : filters,
    order: RANGE_KEYS.find((key) => key === params.get('orden')) ?? 'mejores',
    isTable: params.get('vista') === 'tabla',
  };
}

export function writeView(view: View, preset: Filters = {}): string {
  const filters = writeFilters(view.filters);
  const parts = [
    view.query && `q=${encodeURIComponent(view.query)}`,
    filters === writeFilters(preset) ? '' : filters || 'todo',
    view.order !== 'mejores' && `orden=${view.order}`,
    view.isTable && 'vista=tabla',
  ].filter(Boolean);
  return parts.length ? `?${parts.join('&')}` : '';
}

/** Cifra de las fichas que corresponde a cada filtro. */
export const FIGURES = {
  potencia: 'powerKw',
  cilindrada: 'displacementCc',
  peso: 'weightKg',
  asiento: 'seatHeightMm',
  consumo: 'consumptionL100Km',
  precio: 'priceEur',
  velocidad: 'topSpeedKmh',
  autonomia: 'rangeKm',
} satisfies Partial<Record<RangeKey, FigureSpec>>;

const figureOf = (key: string): FigureSpec | undefined =>
  (FIGURES as Record<string, FigureSpec>)[key];

/** Cifra por la que se ordena o se filtra la lista, que cada tarjeta muestra la primera. */
export function leadingFigure(
  order: Order,
  weights: Weights,
  filters: Filters = {},
  preset: Filters = {},
): FigureSpec | undefined {
  if (order !== 'mejores') return figureOf(order);
  // Los filtros propios de la lista no cuentan, porque ya tiene su cifra. Si hay varios se elige el
  // último, porque los primeros se ven siempre en la tarjeta.
  const asked = RANGE_KEYS.findLast(
    (key) =>
      figureOf(key) &&
      filters[key] &&
      String(filters[key]) !== String(preset[key]),
  );
  if (asked) return figureOf(asked);
  const [heaviest] = Object.entries(weights)
    .filter(([key]) => figureOf(key))
    .sort(([, a], [, b]) => Math.abs(b) - Math.abs(a));
  return heaviest && figureOf(heaviest[0]);
}
