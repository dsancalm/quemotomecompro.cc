import type { Bike } from './schema';
import { readCatalog } from './store';

export const catalog = readCatalog();

// Por su origen: la misma foto puede estar guardada con dos nombres.
const photoUses = Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl);

/** La misma foto sirve para varias fichas: puede no ser de la generación que acompaña. */
export const isSharedPhoto = ({ photo }: Bike) =>
  photo !== undefined && (photoUses.get(photo.sourceUrl)?.length ?? 0) > 1;
