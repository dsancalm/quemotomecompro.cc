import photos from '../../catalog/photos.json';
import cutouts from './cutouts.json';
import { fullName } from './names';
import type { Bike, Cutout, IndexedBike } from './schema';
import { readCatalog, toIndexed } from './store';

export const catalog = readCatalog();

// Por su origen: la misma foto puede estar guardada con dos nombres.
const photoUses = Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl);

/** Las generaciones de cada modelo. */
export const models = Map.groupBy(catalog, fullName);

/** Sirve para varias fichas, o es la del modelo y no la de esta generación: puede ser de otra. */
export const isSharedPhoto = (bike: Bike) => {
  const { id, photo } = bike;
  if (!photo) return false;
  const siblings = models.get(fullName(bike))?.length ?? 0;
  const isOwn = Boolean((photos as Record<string, unknown>)[id]);
  return (
    (photoUses.get(photo.sourceUrl)?.length ?? 0) > 1 ||
    (siblings > 1 && !isOwn)
  );
};

/** `null` si el recorte salía mal y se enseña con su fondo. */
const cutoutOf = ({ photo }: Bike) =>
  photo && ((cutouts as Record<string, unknown>)[photo.file] as Cutout | null);

export const indexBike = (bike: Bike): IndexedBike =>
  toIndexed(bike, isSharedPhoto(bike), cutoutOf(bike));

/** El catálogo como lo ve el buscador. */
export const indexed = catalog.map(indexBike);
