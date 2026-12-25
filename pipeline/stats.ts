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

/**
 * El valor de la versión sin limitar: muchas motos conviven con una limitada a
 * 35 kW para el carnet A2. Un máximo que casi nadie tiene suele ser una errata.
 */
export function weightedTop(values: Weighted[]): number | undefined {
  const shares = new Map<number, number>();
  for (const [value, weight] of values)
    shares.set(value, (shares.get(value) ?? 0) + weight);
  const minimum = total(values) * MIN_SHARE;
  const maximum = (weightedMedian(values) ?? 0) * MAX_RATIO;
  const common = [...shares].filter(
    ([value, weight]) => weight >= minimum && value <= maximum,
  );
  return common.length
    ? Math.max(...common.map(([value]) => value))
    : weightedMedian(values);
}
