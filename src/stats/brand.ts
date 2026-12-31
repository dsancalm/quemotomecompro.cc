import { figureOf } from '~/bike/figures';
import type { IndexedBike } from '~/catalog/schema';
import { DATA_YEAR } from '~/search/bikes';
import { totalOf } from './stats';

/** Antes de este año no se conocen todas las motos, y parecería que cada marca empezó entonces. */
export const FIRST_YEAR = 1990;
/** Con menos años, una marca nueva tendría dos barras enormes. */
const MIN_SPAN = 12;

/** Primer año de la línea de tiempo. La de una marca nueva no empieza con décadas vacías. */
export const startOf = (bikes: IndexedBike[]) =>
  Math.min(
    DATA_YEAR - MIN_SPAN + 1,
    Math.max(FIRST_YEAR, Math.min(...bikes.map(({ yearFrom }) => yearFrom))),
  );

/**
 * Modelos que la marca tenía a la venta cada año. En enero solo constan las primeras matriculaciones,
 * y el último año no cuenta si parece que la marca se ha quedado sin motos.
 */
export function modelsByYear(bikes: IndexedBike[]) {
  const start = startOf(bikes);
  const years = Array.from({ length: DATA_YEAR - start + 1 }, (_, index) => {
    const year = start + index;
    const sold = bikes.filter(
      ({ yearFrom, yearTo }) => yearFrom <= year && yearTo >= year,
    );
    return { year, count: new Set(sold.map(({ model }) => model)).size };
  });
  const [previous, last] = years.slice(-2);
  return previous && last && last.count < previous.count / 2
    ? years.slice(0, -1)
    : years;
}

interface Generation {
  bike: IndexedBike;
  /** Lugar en la línea de tiempo, de 0 a 100. Cada año ocupa el mismo ancho. */
  start: number;
  length: number;
  /** Años que se ven. */
  years: number;
  /** «150 CV», si se conoce. */
  power: string | undefined;
  /** Potencia dividida entre la mayor que ha tenido el modelo, de 0 a 1. */
  rise: number | undefined;
  /** Es la última y se vendía en uno de los dos últimos años de datos. */
  isCurrent: boolean;
}

export interface Saga {
  model: string;
  total: number;
  generations: Generation[];
}

const firstYear = ({ generations }: Saga) => generations[0]?.bike.yearFrom ?? 0;

/**
 * Generaciones de los modelos que más veces ha renovado la marca y, si empatan, de los más
 * matriculados. Primero va el modelo más antiguo.
 */
export function sagasOf(bikes: IndexedBike[], length: number): Saga[] {
  const origin = startOf(bikes);
  const span = DATA_YEAR - origin + 1;
  const startIn = ({ yearFrom }: IndexedBike) => Math.max(origin, yearFrom);
  const recent = bikes.filter(({ yearTo }) => yearTo >= FIRST_YEAR);
  return [...Map.groupBy(recent, ({ model }) => model)]
    .map(([model, own]) => {
      const most = Math.max(...own.map(({ specs }) => specs.powerKw ?? 0));
      return {
        model,
        total: totalOf(own),
        generations: own
          .toSorted((a, b) => a.yearFrom - b.yearFrom || a.yearTo - b.yearTo)
          // De las que empiezan a la vez solo se dibuja la que más dura, que taparía a las demás.
          .filter((bike, index, all) => {
            const next = all[index + 1];
            return !next || startIn(next) > startIn(bike);
          })
          .map((bike, index, all) => {
            const from = startIn(bike);
            // Dos generaciones pueden coincidir unos años, y la nueva taparía el final de la anterior.
            const next = all[index + 1]?.yearFrom;
            const to = Math.min(bike.yearTo, (next ?? Infinity) - 1);
            const years = to - from + 1;
            const power = figureOf('powerKw', bike);
            return {
              bike,
              start: ((from - origin) / span) * 100,
              length: (years / span) * 100,
              years,
              power: power && `${power.value} ${power.unit}`,
              rise: bike.specs.powerKw && bike.specs.powerKw / most,
              isCurrent: index === all.length - 1 && to >= DATA_YEAR - 1,
            };
          }),
      };
    })
    .sort(
      (a, b) =>
        b.generations.length - a.generations.length || b.total - a.total,
    )
    .slice(0, length)
    .sort((a, b) => firstYear(a) - firstYear(b));
}
