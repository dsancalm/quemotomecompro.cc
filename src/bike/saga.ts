import type { Bike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import { type FigureSpec, figureOf, shownOf } from './figures';

const COMPARED: FigureSpec[] = [
  'powerKw',
  'weightKg',
  'displacementCc',
  'seatHeightMm',
];
/** Entre dos generaciones seguidas, la cilindrada cambia menos que entre dos versiones distintas. */
const MAX_GROWTH = 1.35;
/** Años que la vieja puede seguir a la venta junto a la nueva. Con más, son dos versiones. */
const MAX_SHARED = 2;

/** Las que empiezan el mismo año, son de otra cilindrada o se vendieron a la vez son versiones, y no se comparan. */
const isSuccessor = (bike: Bike, previous: Bike) => {
  const [own, old] = [bike.specs.displacementCc, previous.specs.displacementCc];
  return (
    bike.yearFrom > previous.yearFrom &&
    previous.yearTo - bike.yearFrom <= MAX_SHARED &&
    own &&
    old &&
    Math.max(own / old, old / own) <= MAX_GROWTH
  );
};

/**
 * Cifras que cambiaron alguna vez, con la diferencia de cada generación respecto a la anterior.
 * Si entre ellas hay versiones que no se suceden, las cifras van sin diferencias.
 */
export function sagaOf(versions: Bike[]) {
  const isMixed = versions.some((bike, index) => {
    const previous = versions[index - 1];
    return (
      previous?.specs.displacementCc &&
      bike.specs.displacementCc &&
      !isSuccessor(bike, previous)
    );
  });
  const generations = versions.map((bike, index) => {
    const previous = versions[index - 1];
    return {
      bike,
      previous:
        !isMixed && previous && isSuccessor(bike, previous)
          ? previous
          : undefined,
    };
  });
  const changeOf = (
    key: FigureSpec,
    { bike, previous }: (typeof generations)[number],
  ) => {
    const own = shownOf(key, bike);
    const old = previous && shownOf(key, previous);
    return own && old ? own - old : 0;
  };
  const keys = COMPARED.filter((key) =>
    isMixed
      ? new Set(versions.flatMap((bike) => shownOf(key, bike) ?? [])).size > 1
      : generations.some((one) => changeOf(key, one)),
  );
  return {
    isMixed,
    keys,
    rows: generations.map((one) => ({
      bike: one.bike,
      cells: keys.map((key) => {
        const change = changeOf(key, one);
        const sign = change > 0 ? '+' : '−';
        return {
          value: figureOf(key, one.bike)?.value,
          change: change ? `${sign}${formatNumber(Math.abs(change))}` : '',
        };
      }),
    })),
  };
}
