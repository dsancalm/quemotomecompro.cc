import { indexed } from '~/catalog';
import type { IndexedBike } from '~/catalog/schema';
import { DUELS } from '~/home/picks';
import { select } from './filters';
import { LISTS, type List } from './lists';
import { rankByWeights } from './ranking';

const NAMED = 4;
/** En la portada, las comparativas ya enseñan estas motos debajo de las listas. */
const used = new Set(
  indexed.flatMap(({ id, photo }) =>
    DUELS.flat().includes(id) ? (photo?.file ?? []) : [],
  ),
);

/**
 * Primeras motos de cada lista y la que la representa: la mejor situada que tenga foto recortada y no
 * represente ya a otra.
 */
const faces = new Map(
  LISTS.map((list) => {
    const { bikes } = select(indexed, list.filters);
    const ranked = rankByWeights(bikes, list.weights);
    const bike = (ranked.find(
      ({ photo }) => photo?.cutout && !used.has(photo.file),
    ) ?? ranked[0]) as IndexedBike;
    if (bike.photo) used.add(bike.photo.file);
    return [
      list.slug,
      { bike, best: ranked.slice(0, NAMED), total: bikes.length },
    ];
  }),
);

export const faceOf = ({ slug }: List) =>
  faces.get(slug) as { bike: IndexedBike; best: IndexedBike[]; total: number };
