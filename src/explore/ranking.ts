import { fullName } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { demandFor } from '~/search/bikes';
import { type Order, type RangeKey, rangeOf } from './filters';

/**
 * Peso de cada dato en la puntuación. En un valor negativo se premia lo contrario de lo habitual,
 * como un asiento alto.
 */
export type Weights = Partial<Record<RangeKey | 'ventas', number>>;

const figureFor = (key: RangeKey | 'ventas', bike: IndexedBike) =>
  key === 'ventas' ? demandFor(bike) : rangeOf(key).of(bike);

/** Parte de las motos a las que supera cada valor, de 0 a 1. */
function sharesOf(values: (number | undefined)[]) {
  const sorted = values
    .filter((value) => value !== undefined)
    .sort((a, b) => a - b);
  const places = new Map<number, number>();
  sorted.forEach((value, place) => {
    if (!places.has(value)) places.set(value, place);
  });
  const last = Math.max(1, sorted.length - 1);
  return (value: number) => (places.get(value) ?? 0) / last;
}

/**
 * Matriculaciones en relación con las de la moto más vendida, de 0 a 1. Si se puntuara por puestos,
 * una moto con 30.000 unidades quedaría casi igual que otra con 2.000. La raíz evita que solo cuenten
 * las primeras.
 */
function salesOf(values: (number | undefined)[]) {
  const top = Math.max(1, ...values.map((value) => value ?? 0));
  return (value: number) => Math.sqrt(value / top);
}

/** Una moto por modelo al principio y, detrás, las demás generaciones en el mismo orden. */
function spreadModels(bikes: IndexedBike[]) {
  const seen = new Set<string>();
  const first: IndexedBike[] = [];
  const rest: IndexedBike[] = [];
  for (const bike of bikes) {
    const name = fullName(bike);
    (seen.has(name) ? rest : first).push(bike);
    seen.add(name);
  }
  return [...first, ...rest];
}

/**
 * Ordena por la puntuación media de cada moto frente a las demás de la lista. Las que no tienen
 * alguno de los datos van detrás, porque su puntuación sería una suposición.
 */
export function rankByWeights(bikes: IndexedBike[], weights: Weights) {
  const parts = (
    Object.entries(weights) as [RangeKey | 'ventas', number][]
  ).map(([key, weight]) => {
    const shareOf = (key === 'ventas' ? salesOf : sharesOf)(
      bikes.map((bike) => figureFor(key, bike)),
    );
    const isHigh =
      (key === 'ventas' || Boolean(rangeOf(key).isDescending)) === weight > 0;
    return (bike: IndexedBike) => {
      const value = figureFor(key, bike);
      if (value === undefined) return undefined;
      const share = shareOf(value);
      return Math.abs(weight) * (isHigh ? share : 1 - share);
    };
  });
  const scored = bikes.map((bike) => {
    const points = parts.map((part) => part(bike));
    return {
      bike,
      gaps: points.filter((point) => point === undefined).length,
      score: points.reduce<number>((sum, point = 0) => sum + point, 0),
    };
  });
  const ranked = scored.sort((a, b) => a.gaps - b.gaps || b.score - a.score);
  const [complete = [], incomplete = []] = [true, false].map((isComplete) =>
    ranked.filter(({ gaps }) => !gaps === isComplete).map(({ bike }) => bike),
  );
  return [...spreadModels(complete), ...spreadModels(incomplete)];
}

/** Ordena por un dato. Las motos que no lo tienen van al final. */
export function sortBy(bikes: IndexedBike[], order: Exclude<Order, 'mejores'>) {
  const { of, isDescending } = rangeOf(order);
  const place = (bike: IndexedBike) => {
    const value = of(bike);
    if (value === undefined) return Infinity;
    return isDescending ? -value : value;
  };
  return bikes
    .map((bike) => ({ bike, place: place(bike), demand: demandFor(bike) }))
    .sort((a, b) =>
      a.place === b.place ? b.demand - a.demand : a.place - b.place,
    )
    .map(({ bike }) => bike);
}
