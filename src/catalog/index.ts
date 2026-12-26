import type { Bike } from './schema';
import { readCatalog } from './store';

export const catalog = readCatalog();

const photoUses = Map.groupBy(catalog, ({ photo }) => photo?.file);

/** La misma foto sirve para varias fichas: puede no ser de la generación que acompaña. */
export const isSharedPhoto = ({ photo }: Bike) =>
  photo !== undefined && (photoUses.get(photo.file)?.length ?? 0) > 1;
