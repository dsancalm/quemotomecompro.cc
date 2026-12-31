import type { FigureSpec } from '~/bike/figures';
import { MAX_QUERY_LENGTH } from '~/search/text';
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
  look: Look;
}

/** Formas de ver las motos. La primera no se escribe en la dirección. */
const LOOKS = ['fotos', 'tabla', 'mapa'] as const;
export type Look = (typeof LOOKS)[number];

/** En la página de una marca, la marca no es un filtro que se pueda quitar. */
export const fixBrand = (filters: Filters, { marca }: Filters): Filters =>
  marca ? { ...filters, marca } : filters;

/**
 * Sin filtros en la dirección se aplican los de la lista. Con `todo` no se aplica ninguno, porque
 * se han quitado.
 */
export function readView(search: string, preset: Filters = {}): View {
  const params = new URLSearchParams(search);
  const filters = readFilters(params);
  const isUntouched = !params.has('todo') && !Object.keys(filters).length;
  return {
    query: params.get('q')?.trim().slice(0, MAX_QUERY_LENGTH) ?? '',
    filters: isUntouched ? preset : fixBrand(filters, preset),
    order: RANGE_KEYS.find((key) => key === params.get('orden')) ?? 'mejores',
    look: LOOKS.find((look) => look === params.get('vista')) ?? 'fotos',
  };
}

export function writeView(view: View, preset: Filters = {}): string {
  const { marca, ...others } = view.filters;
  // La marca ya está en la ruta de su página.
  const filters = writeFilters(preset.marca ? others : view.filters);
  const parts = [
    view.query && `q=${encodeURIComponent(view.query)}`,
    writeFilters(view.filters) === writeFilters(preset)
      ? ''
      : filters || 'todo',
    view.order !== 'mejores' && `orden=${view.order}`,
    view.look !== 'fotos' && `vista=${view.look}`,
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
  if (heaviest) return figureOf(heaviest[0]);
  // En la lista de las más nuevas, el año sería el mismo en casi todas.
  return weights.anos ? 'powerKw' : undefined;
}
