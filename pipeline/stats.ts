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
/** Proporción máxima entre la potencia original y los 35 kW de una moto limitada. */
const MAX_RATIO = 3;
/** Límite del carnet A2 y límite de la moto de la que puede derivar. */
const LIMITS_KW = [35, 70];

/**
 * Devuelve la potencia sin limitar, porque muchas motos coinciden con una versión para
 * el carnet A2. Si no existe esa versión, un máximo se debe a caballos anotados como kW.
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
    LIMITS_KW.some((limit) => median <= limit + 0.5 && median >= limit - 2) ||
    (median < 35 && top >= median * 1.5);
  return isLimited ? top : median;
}
