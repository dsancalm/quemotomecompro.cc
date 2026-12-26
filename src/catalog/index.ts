import cutouts from './cutouts.json';
import type { Bike, Cutout, IndexedBike } from './schema';
import { readCatalog, toIndexed } from './store';

export const catalog = readCatalog();

// Por su origen: la misma foto puede estar guardada con dos nombres.
const photoUses = Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl);

/** La misma foto sirve para varias fichas: puede no ser de la generación que acompaña. */
export const isSharedPhoto = ({ photo }: Bike) =>
  photo !== undefined && (photoUses.get(photo.sourceUrl)?.length ?? 0) > 1;

/** `null` si el recorte salía mal y se enseña con su fondo. */
const cutoutOf = ({ photo }: Bike) =>
  photo && (cutouts as Record<string, number[] | null>)[photo.file];

export const indexBike = (bike: Bike): IndexedBike =>
  toIndexed(bike, isSharedPhoto(bike), cutoutOf(bike) as Cutout | undefined);

/** El catálogo como lo ve el buscador. */
export const indexed = catalog.map(indexBike);
