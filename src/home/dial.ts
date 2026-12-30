import type { IndexedBike } from '~/catalog/schema';
import { type Filters, select, writeFilters } from '~/explore/filters';
import { rankByWeights } from '~/explore/ranking';

/** Potencia en la que empieza cada tramo, en CV. El de 45 a 48 acaba en el tope del carnet A2. */
const CUTS = [0, 12, 20, 30, 45, 49, 65, 80, 100, 120, 150, 180];
const SINCE = 2005;

export interface Stop {
  label: string;
  bike: IndexedBike;
  count: number;
  search: string;
}

/** La moto más matriculada de cada tramo de potencia, para el mando de la portada. */
export function dialStops(bikes: IndexedBike[]): Stop[] {
  const used = new Set<string>();
  return CUTS.map((from, index) => {
    const next = CUTS[index + 1];
    const to = next && next - 1;
    const filters: Filters = { potencia: [from || undefined, to] };
    const found = select(bikes, filters).bikes;
    const recent = found.filter(
      ({ yearTo, photo, category }) =>
        yearTo >= SINCE && photo?.cutout && category && !used.has(photo.file),
    );
    const bike = rankByWeights(recent, { ventas: 100 })[0] as IndexedBike;
    if (bike.photo) used.add(bike.photo.file);
    return {
      label:
        to === undefined
          ? `${from} CV o más`
          : from
            ? `De ${from} a ${to} CV`
            : `Hasta ${to} CV`,
      bike,
      count: found.length,
      search: `?${writeFilters(filters)}`,
    };
  });
}
