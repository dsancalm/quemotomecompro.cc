import type { Bike } from '~/catalog/schema';
import {
  CV_PER_KW,
  formatNumber,
  type NumericSpec,
  withRange,
} from '~/catalog/specs';

/** Cifras de las tarjetas, con un nombre corto y la unidad aparte, que se muestra en pequeño. */
const FIGURES = {
  displacementCc: ['Cilindrada', 'cc'],
  powerKw: ['Potencia', 'CV'],
  weightKg: ['Peso', 'kg'],
  consumptionL100Km: ['Consumo', 'l/100'],
  seatHeightMm: ['Asiento', 'mm'],
  topSpeedKmh: ['Velocidad', 'km/h'],
  rangeKm: ['Autonomía', 'km'],
  priceEur: ['Precio de nueva', '€'],
} satisfies Partial<Record<NumericSpec, [label: string, unit: string]>>;

export type FigureSpec = keyof typeof FIGURES;
/**
 * Cifras por orden de importancia. El precio solo se muestra si se pide, porque pocas motos lo
 * tienen.
 */
const CARD_SPECS = (Object.keys(FIGURES) as FigureSpec[]).filter(
  (key) => key !== 'priceEur',
);

export interface Figure {
  label: string;
  value: string;
  unit: string;
}

/** La cifra tal como se enseña: la potencia se guarda en kW y se lee en CV. */
export function shownOf(key: FigureSpec, { specs }: Pick<Bike, 'specs'>) {
  const value = specs[key];
  return key === 'powerKw' && value ? Math.round(value * CV_PER_KW) : value;
}

export function figureOf(
  key: FigureSpec,
  bike: Pick<Bike, 'specs'>,
): Figure | undefined {
  const value = shownOf(key, bike);
  if (value === undefined) return undefined;
  const [label, unit] = FIGURES[key];
  return { label, value: formatNumber(value), unit };
}

/** Cifras que tiene la moto. */
export const figuresOf = (bike: Pick<Bike, 'specs'>, keys: FigureSpec[]) =>
  keys.flatMap((key) => figureOf(key, bike) ?? []);

/** Las cuatro cifras que caben en una tarjeta. */
export const cardFigures = (bike: Pick<Bike, 'specs'>, first?: FigureSpec) =>
  figuresOf(
    first === 'rangeKm' ? { specs: withRange(bike.specs) } : bike,
    first ? [first, ...CARD_SPECS.filter((key) => key !== first)] : CARD_SPECS,
  ).slice(0, 4);

/** Kilos que mueve cada caballo. Cuantos menos, más empuja la moto. */
export function loadOf(bike: Pick<Bike, 'specs'>): Figure | undefined {
  const [weight, power] = [shownOf('weightKg', bike), shownOf('powerKw', bike)];
  if (!weight || !power) return undefined;
  return {
    label: 'Por caballo',
    value: formatNumber(weight / power),
    unit: 'kg',
  };
}
