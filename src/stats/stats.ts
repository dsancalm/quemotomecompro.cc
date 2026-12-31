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
import { sortBy } from '~/explore/ranking';

/** Valor por debajo del cual queda esa parte de los datos, de 0 a 1. */
export function quantile(values: number[], share: number): number | undefined {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

const known = (bikes: IndexedBike[], key: RangeKey) =>
  bikes.flatMap((bike) => rangeOf(key).of(bike) ?? []);

/** Récords que se enseñan, por orden de interés. */
export const RECORDS: { key: RangeKey; title: string }[] = [
  { key: 'potencia', title: 'La más potente' },
  { key: 'velocidad', title: 'La más rápida' },
  { key: 'peso', title: 'La más ligera' },
  { key: 'consumo', title: 'La que menos gasta' },
  { key: 'asiento', title: 'El asiento más bajo' },
];

/** Con menos motos, las cifras no son representativas. */
const MIN_COUNT = 20;

interface Point {
  year: number;
  value: number;
  /** Una de cada diez motos queda por debajo, y otra de cada diez, por encima. */
  low: number;
  high: number;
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
    .map((year): Point => {
      const values = known(
        big.filter(
          ({ yearFrom, yearTo }) => yearFrom <= year && yearTo >= year,
        ),
        key,
      );
      return {
        year,
        value: quantile(values, 0.5) as number,
        low: quantile(values, 0.1) as number,
        high: quantile(values, 0.9) as number,
        count: values.length,
      };
    })
    .filter(({ count }) => count >= MIN_COUNT);
  // En enero solo constan las primeras matriculaciones, que son de las motos más vendidas.
  const [previous, last] = points.slice(-2);
  return previous && last && last.count < previous.count / 2
    ? points.slice(0, -1)
    : points;
}

export interface Spread {
  value: string;
  name: string;
  low: number;
  middle: number;
  high: number;
  count: number;
  /** Dónde se juntan sus motos: `STEPS` alturas de 0 a 1, a lo largo de la escala. */
  shape: number[];
  /** Filtros del catálogo que muestran esas mismas motos, ordenadas por el dato. */
  search: string;
}

export const STEPS = 96;

/** Perfil de los valores a lo largo de una escala. El punto más alto de cada grupo mide 1. */
export function shapeOf(values: number[], min: number, max: number): number[] {
  const spread = (max - min) / 40;
  const heights = Array.from({ length: STEPS }, (_, index) => {
    const at = min + (index / (STEPS - 1)) * (max - min);
    return values.reduce(
      (sum, value) => sum + Math.exp(-0.5 * ((value - at) / spread) ** 2),
      0,
    );
  });
  const top = Math.max(...heights);
  return heights.map((height) => height / top);
}

/** Tope de la escala de un dato: solo una de cada doscientas motos queda fuera. */
export const topOf = (bikes: IndexedBike[], key: RangeKey) =>
  quantile(known(bikes, key), 0.995) ?? 0;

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
  const { min } = rangeOf(key);
  const max = topOf(select(bikes, filters).bikes, key);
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
        shape: shapeOf(values, min, max),
        search: `?${writeFilters({ ...filters, [group]: [value] })}&orden=${key}`,
      };
    })
    .sort((a, b) => a.middle - b.middle);
}

interface Cell {
  count: number;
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
  return bandsOf(row).map((rowBand) =>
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
}

/** Marcas por sus matriculaciones, con el modelo del que más se han matriculado. */
export const topBrands = (bikes: IndexedBike[], length = Infinity) =>
  [...Map.groupBy(bikes, ({ brand }) => brand)]
    .map(([brand, own]) => {
      const models = [...Map.groupBy(own, ({ model }) => model)]
        .map(([model, versions]) => ({ model, total: totalOf(versions) }))
        .sort((a, b) => b.total - a.total);
      return { brand, total: totalOf(own), model: models[0]?.model ?? '' };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, length);

/** Matriculaciones de todas ellas. */
export const totalOf = (bikes: IndexedBike[]) =>
  bikes.reduce((sum, { registrations = 0 }) => sum + registrations, 0);

/** Dos motos con hasta esta diferencia de cilindrada se pueden comparar. */
const SIMILAR = 0.2;

/**
 * La moto que tiene un récord, si el dato es de fiar. No lo es cuando a otra le falta ese dato y lo
 * normal en las motos como ella sería superarlo: de muchas marcas solo consta la potencia de sus 125.
 */
export function recordOf(
  bikes: IndexedBike[],
  key: RangeKey,
  everyBike: IndexedBike[],
): IndexedBike | undefined {
  const { of, isDescending } = rangeOf(key);
  const [best] = sortBy(bikes, key);
  const value = best && of(best);
  if (!best || !value) return;
  const isElectric = (bike: IndexedBike) => bike.fuel === 'electric';
  const size = ({ specs }: IndexedBike) => specs.displacementCc;
  const measured = everyBike.filter(of);
  const usual = (bike: IndexedBike) => {
    const cc = size(bike);
    const isAlike = (other: IndexedBike) =>
      !cc || Math.abs((size(other) ?? 0) / cc - 1) <= SIMILAR;
    const isSameType = ({ category }: IndexedBike) =>
      category === bike.category;
    const peers = measured.filter(
      (other) => isElectric(other) === isElectric(bike),
    );
    // Si no hay ninguna de su tipo y tamaño, se compara solo por tamaño y, si tampoco, por tipo.
    const group = [
      peers.filter((other) => isSameType(other) && isAlike(other)),
      peers.filter(isAlike),
      peers.filter(isSameType),
    ].find(({ length }) => length);
    return quantile(known(group ?? peers, key), 0.5) ?? 0;
  };
  const isDoubtful = bikes.some((bike) => {
    if (of(bike)) return false;
    return isDescending ? usual(bike) > value : usual(bike) < value;
  });
  return isDoubtful ? undefined : best;
}
