import type { IndexedBike } from '~/catalog/schema';
import {
  type ChoiceKey,
  choiceOf,
  type Filters,
  type Limits,
  type RangeKey,
  rangeOf,
  select,
  writeFilters,
} from '~/explore/filters';

/** Valor por debajo del cual queda esa parte de los datos, de 0 a 1. */
export function quantile(values: number[], share: number): number | undefined {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

const known = (bikes: IndexedBike[], key: RangeKey) =>
  bikes.flatMap((bike) => rangeOf(key).of(bike) ?? []);

/** Con menos motos, las cifras no son representativas. */
const MIN_COUNT = 20;

interface Point {
  year: number;
  value: number;
  /** Motos con el dato entre las que se calcula. */
  count: number;
}

/**
 * Cifra central de las motos a la venta cada año. Se dejan fuera las de 125 cc o menos, porque la
 * proporción de scooters pequeños en los registros cambia según la época.
 */
export function medianByYear(bikes: IndexedBike[], key: RangeKey): Point[] {
  const big = bikes.filter(({ specs }) => (specs.displacementCc ?? 0) > 125);
  const from = Math.min(...big.map(({ yearFrom }) => yearFrom));
  const to = Math.max(...big.map(({ yearTo }) => yearTo));
  const points = Array.from(
    { length: to - from + 1 },
    (_, index) => from + index,
  )
    .map((year) => {
      const values = known(
        big.filter(
          ({ yearFrom, yearTo }) => yearFrom <= year && yearTo >= year,
        ),
        key,
      );
      return { year, value: quantile(values, 0.5), count: values.length };
    })
    .filter((point): point is Point => point.count >= MIN_COUNT);
  // En enero solo constan las primeras matriculaciones, que son de las motos más vendidas.
  const [previous, last] = points.slice(-2);
  return previous && last && last.count < previous.count / 2
    ? points.slice(0, -1)
    : points;
}

/** Tope del carnet A2, en CV. */
const A2_POWER = 48;

/**
 * Motos del A2, en porcentaje, y potencia central de las demás en dos años. Sirve para explicar que
 * la potencia de la moto del medio no suba: no se devuelve nada si no han crecido las dos cifras.
 */
export function splitByA2(bikes: IndexedBike[], from: number, to: number) {
  const all = medianByYear(bikes, 'potencia');
  const strong = medianByYear(
    bikes.filter((bike) => (rangeOf('potencia').of(bike) ?? 0) > A2_POWER),
    'potencia',
  );
  const [before, now] = [from, to].map((year) => {
    const others = strong.find((point) => point.year === year);
    const count = all.find((point) => point.year === year)?.count;
    return (
      others &&
      count && {
        small: Math.round((1 - others.count / count) * 100),
        others: others.value,
      }
    );
  });
  return before && now && now.small > before.small && now.others > before.others
    ? { before, now }
    : undefined;
}

export interface Spread {
  value: string;
  name: string;
  low: number;
  middle: number;
  high: number;
  count: number;
  /** Filtros del catálogo que muestran esas mismas motos, ordenadas por el dato. */
  search: string;
}

/**
 * Entre qué valores está el 80 % central de cada tipo de moto o de cada carnet, de menor a mayor.
 */
export function spreadBy(
  bikes: IndexedBike[],
  group: ChoiceKey,
  key: RangeKey,
  filters: Filters = {},
): Spread[] {
  const { of, name } = choiceOf(group);
  return [...Map.groupBy(select(bikes, filters).bikes, of)]
    .flatMap(([value, own]) => {
      const values = known(own, key);
      if (!value || values.length < MIN_COUNT) return [];
      return {
        value,
        name: name(value),
        low: quantile(values, 0.1) as number,
        middle: quantile(values, 0.5) as number,
        high: quantile(values, 0.9) as number,
        count: values.length,
        search: `?${writeFilters({ ...filters, [group]: [value] })}&orden=${key}`,
      };
    })
    .sort((a, b) => a.middle - b.middle);
}

export interface Cell {
  count: number;
  /** Intensidad del color, de 0 a 5. */
  level: number;
  /** Filtros del catálogo que muestran esas mismas motos. */
  search: string;
}

/**
 * Motos que hay en cada cruce de dos datos. Se cuentan con los mismos filtros que abre cada casilla,
 * para que el número coincida.
 */
export function crossCount(
  bikes: IndexedBike[],
  row: { key: RangeKey; cuts: number[] },
  column: { key: RangeKey; cuts: number[] },
): Cell[][] {
  const bandsOf = ({ cuts }: typeof row) =>
    [undefined, ...cuts].map(
      (from, index): Limits => [
        from,
        cuts[index] === undefined ? undefined : (cuts[index] as number) - 1,
      ],
    );
  const cells = bandsOf(row).map((rowBand) =>
    bandsOf(column).map((columnBand) => {
      const filters: Filters = {
        [row.key]: rowBand,
        [column.key]: columnBand,
      };
      return {
        count: select(bikes, filters).bikes.length,
        search: `?${writeFilters(filters)}`,
      };
    }),
  );
  const highest = Math.max(...cells.flat().map(({ count }) => count));
  return cells.map((line) =>
    line.map((cell) => ({
      ...cell,
      level: Math.ceil(Math.sqrt(cell.count / highest) * 5),
    })),
  );
}

/** Marcas con más motos matriculadas en los registros. */
export const topBrands = (bikes: IndexedBike[], length: number) =>
  [...Map.groupBy(bikes, ({ brand }) => brand)]
    .map(([brand, own]) => ({
      brand,
      total: own.reduce((sum, { registrations = 0 }) => sum + registrations, 0),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, length);
