import photos from '../../catalog/photos.json';
import cutouts from './cutouts.json';
import { brandSlug, fullName, photoTitle } from './names';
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

/**
 * Aviso que acompaña a una foto que no es de esta generación o que no se sabe si lo es. El fichero
 * lleva el nombre de la moto para la que se buscó la foto, y muchos títulos empiezan por el año del
 * modelo.
 */
export function photoNotice(bike: Bike): string | undefined {
  const { id, photo, yearFrom, yearTo } = bike;
  if (!photo || !isSharedPhoto(bike)) return undefined;
  const squash = (text: string) => brandSlug(text).replaceAll('-', '');
  const suffix = squash(photo.file).replace(squash(fullName(bike)), '');
  if (!/^((19|20)\d\d(\d+cc)?)?webp$/.test(suffix))
    return 'Foto de otra versión';
  const title = photoTitle(photo.sourceUrl);
  const modelYear = Number(title.match(/^(19|20)\d\d(?= )/)?.[0]);
  if (modelYear)
    return modelYear >= yearFrom && modelYear <= yearTo
      ? undefined
      : `Foto del modelo de ${modelYear}`;
  // En los salones se presenta la moto del año siguiente.
  const years = title.match(/(?<!\d)(19|20)\d\d(?!\d)/g)?.map(Number) ?? [];
  if (years.length && Math.max(...years) < yearFrom - 1)
    return 'Foto de otra generación';
  return (photos as Record<string, unknown>)[id]
    ? undefined
    : 'Foto orientativa: puede ser de otra generación';
}

/** Es `null` si el recorte no era correcto y la foto se muestra con su fondo. */
const cutoutOf = ({ photo }: Bike) =>
  photo && ((cutouts as Record<string, unknown>)[photo.file] as Cutout | null);

export const indexBike = (bike: Bike): IndexedBike =>
  toIndexed(bike, isSharedPhoto(bike), cutoutOf(bike));

/** Catálogo con el formato que utiliza el buscador. */
export const indexed = catalog.map(indexBike);
