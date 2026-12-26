type Weighted = [value: number, weight: number];

const total = (values: Weighted[]) =>
  values.reduce((sum, [, weight]) => sum + weight, 0);

export function weightedMedian(values: Weighted[]): number | undefined {
  const half = total(values) / 2;
  let seen = 0;
  return values
    .toSorted(([a], [b]) => a - b)
    .find(([, weight]) => {
      seen += weight;
      return seen >= half;
    })?.[0];
}

const MIN_SHARE = 0.1;
/** De los 35 kW de una limitada a la potencia original no hay más de esta proporción. */
const MAX_RATIO = 3;
/** Límite del carnet A2, el de la moto de la que puede derivarse y los 106 CV de las versiones francesas hasta 2016. */
const LIMITS_KW = [
  [33, 35.5],
  [68, 70.5],
  [77.5, 78.5],
] as const;

/**
 * La potencia sin limitar: muchas motos conviven con una versión para el carnet
 * A2. Sin esa señal, un máximo son caballos anotados como kW.
 */
export function unlimitedPower(values: Weighted[]): number | undefined {
  const median = weightedMedian(values);
  if (!median) return undefined;
  const shares = new Map<number, number>();
  for (const [value, weight] of values)
    shares.set(value, (shares.get(value) ?? 0) + weight);
  const minimum = total(values) * MIN_SHARE;
  const top = Math.max(
    median,
    ...[...shares]
      .filter(([kw, weight]) => weight >= minimum && kw <= median * MAX_RATIO)
      .map(([kw]) => kw),
  );
  const isLimited =
    LIMITS_KW.some(([from, to]) => median >= from && median <= to) ||
    (median < 35 && top >= median * 1.5);
  return isLimited ? top : median;
}
