import { figureOf } from '~/bike/figures';
import type { IndexedBike } from '~/catalog/schema';
import {
  describeLimits,
  type Limits,
  select,
  writeFilters,
} from '~/explore/filters';
import { rankByWeights } from '~/explore/ranking';
import { DIAL_FACES } from './picks';

/** Potencia en la que empieza cada tramo, en CV. El de 45 a 48 acaba en el tope del carnet A2. */
const CUTS = [0, 12, 20, 30, 45, 49, 65, 80, 100, 120, 150, 180];
const SINCE = 2005;

interface Stop {
  label: string;
  bike: IndexedBike;
  /** Potencia en la que empieza el tramo y potencia de la moto, en CV. */
  from: number;
  power: number;
  count: number;
  search: string;
}

/**
 * Tramos del mando de la portada, cada uno con su moto. Si tras una actualización la moto elegida ya
 * no es de su tramo, se utiliza la más matriculada.
 */
export function dialStops(bikes: IndexedBike[]): Stop[] {
  const used = new Set<string>();
  return CUTS.map((from, index) => {
    const next = CUTS[index + 1];
    const to = next && next - 1;
    const potencia: Limits = [from || undefined, to];
    const found = select(bikes, { potencia }).bikes;
    const recent = found.filter(
      ({ yearTo, photo, category }) =>
        yearTo >= SINCE && photo?.cutout && category && !used.has(photo.file),
    );
    const bike = (found.find(({ id }) => id === DIAL_FACES[index]) ??
      rankByWeights(recent, { ventas: 100 })[0]) as IndexedBike;
    if (bike.photo) used.add(bike.photo.file);
    return {
      label: describeLimits('potencia', potencia),
      bike,
      from,
      power: Number(figureOf('powerKw', bike)?.value),
      count: found.length,
      search: `?${writeFilters({ potencia })}`,
    };
  });
}
