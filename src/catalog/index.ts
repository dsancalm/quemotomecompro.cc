import photos from '../../catalog/photos.json';
import cutouts from './cutouts.json';
import { fullName } from './names';
import type { Bike, Cutout, IndexedBike } from './schema';
import { readCatalog, toIndexed } from './store';

export const catalog = readCatalog();

// Las fotos se comparan por su origen, porque la misma puede estar guardada con dos nombres.
const photoUses = Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl);

/** Generaciones de cada modelo. */
export const models = Map.groupBy(catalog, fullName);

/**
 * Indica si la foto se usa en varias fichas o es la del modelo y no la de esta generación. En ambos
 * casos puede ser de otra.
 */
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

/** Es `null` si el recorte no era correcto y la foto se muestra con su fondo. */
const cutoutOf = ({ photo }: Bike) =>
  photo && ((cutouts as Record<string, unknown>)[photo.file] as Cutout | null);

export const indexBike = (bike: Bike): IndexedBike =>
  toIndexed(bike, isSharedPhoto(bike), cutoutOf(bike));

/** Catálogo con el formato que utiliza el buscador. */
export const indexed = catalog.map(indexBike);
