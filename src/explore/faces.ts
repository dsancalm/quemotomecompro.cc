import { indexed } from '~/catalog';
import { toneOf } from '~/catalog/drawings';
import type { IndexedBike } from '~/catalog/schema';
import { DUELS } from '~/home/picks';
import { select } from './filters';
import { LISTS, type List } from './lists';
import { isShowable } from './podium';
import { rankByWeights } from './ranking';

const NAMED = 4;
/** Los tonos de color son números, y los neutros, nombres. */
const isColored = (bike: IndexedBike) => /^\d+$/.test(toneOf(bike));
/** En la portada, las comparativas ya enseñan estas motos debajo de las listas. */
const used = new Set(
  indexed.flatMap(({ id, photo }) =>
    DUELS.flat().includes(id) ? (photo?.file ?? []) : [],
  ),
);

/**
 * Primeras motos de cada lista y la que la representa, que no representa ya a otra: de las que se
 * nombran, la que tenga color y una foto limpia y, si no la hay, la mejor situada con foto recortada.
 */
const faces = new Map(
  LISTS.map((list) => {
    const { bikes } = select(indexed, list.filters);
    const ranked = rankByWeights(bikes, list.weights);
    const free = ranked.filter(
      ({ photo }) => photo?.cutout && !used.has(photo.file),
    );
    const bike = (free.find(
      (one) => ranked.indexOf(one) < NAMED && isShowable(one) && isColored(one),
    ) ??
      free[0] ??
      ranked[0]) as IndexedBike;
    if (bike.photo) used.add(bike.photo.file);
    return [
      list.slug,
      { bike, best: ranked.slice(0, NAMED), total: bikes.length },
    ];
  }),
);

export const faceOf = ({ slug }: List) =>
  faces.get(slug) as { bike: IndexedBike; best: IndexedBike[]; total: number };
