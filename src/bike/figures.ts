import type { Bike } from '~/catalog/schema';
import { CV_PER_KW, formatNumber, type NumericSpec } from '~/catalog/specs';

/** Para las tarjetas: nombre corto y unidad aparte, que va en pequeño. */
const FIGURES = {
  displacementCc: ['Cilindrada', 'cc'],
  powerKw: ['Potencia', 'CV'],
  weightKg: ['Peso', 'kg'],
  consumptionL100Km: ['Consumo', 'l/100'],
  seatHeightMm: ['Asiento', 'mm'],
  topSpeedKmh: ['Velocidad', 'km/h'],
  rangeKm: ['Autonomía', 'km'],
  priceEur: ['Nueva', '€'],
} satisfies Partial<Record<NumericSpec, [label: string, unit: string]>>;

export type FigureSpec = keyof typeof FIGURES;
/** En orden de importancia. El precio, que pocas tienen, solo si se pide. */
const CARD_SPECS = (Object.keys(FIGURES) as FigureSpec[]).filter(
  (key) => key !== 'priceEur',
);

interface Figure {
  label: string;
  value: string;
  unit: string;
}

export function figureOf(
  key: FigureSpec,
  { specs }: Pick<Bike, 'specs'>,
): Figure | undefined {
  const value = specs[key];
  if (value === undefined) return undefined;
  const [label, unit] = FIGURES[key];
  const shown = key === 'powerKw' ? Math.round(value * CV_PER_KW) : value;
  return { label, value: formatNumber(shown), unit };
}

/** Las que tiene la moto. */
export const figuresOf = (bike: Pick<Bike, 'specs'>, keys: FigureSpec[]) =>
  keys.flatMap((key) => figureOf(key, bike) ?? []);

/** Las cuatro que caben en una tarjeta. */
export const cardFigures = (bike: Pick<Bike, 'specs'>, first?: FigureSpec) =>
  figuresOf(
    bike,
    first ? [first, ...CARD_SPECS.filter((key) => key !== first)] : CARD_SPECS,
  ).slice(0, 4);
