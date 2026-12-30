import { indexed } from '~/catalog';
import type { IndexedBike } from '~/catalog/schema';
import { select } from './filters';
import { LISTS, type List } from './lists';
import { rankByWeights } from './ranking';

const used = new Set<string>();

/**
 * Moto que representa a cada lista: la mejor situada que tenga foto recortada y no represente ya a
 * otra.
 */
const faces = new Map(
  LISTS.map((list) => {
    const { bikes } = select(indexed, list.filters);
    const ranked = rankByWeights(bikes, list.weights);
    const bike = (ranked.find(
      ({ photo }) => photo?.cutout && !used.has(photo.file),
    ) ?? ranked[0]) as IndexedBike;
    if (bike.photo) used.add(bike.photo.file);
    return [list.slug, { bike, total: bikes.length }];
  }),
);

export const faceOf = ({ slug }: List) =>
  faces.get(slug) as { bike: IndexedBike; total: number };
