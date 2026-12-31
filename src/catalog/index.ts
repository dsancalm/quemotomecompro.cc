import photos from '../../catalog/photos.json';
import cutouts from './cutouts.json';
import large from './large.json';
import { brandSlug, fullName, photoTitle } from './names';
import type { Bike, Cutout, IndexedBike, Photo } from './schema';
import { readCatalog, toIndexed } from './store';

export const catalog = readCatalog();

// Las fotos se comparan por su origen, porque la misma puede estar guardada con dos nombres.
const photoUses = Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl);

/** Generaciones de cada modelo. */
export const models = Map.groupBy(catalog, fullName);

const squash = (text: string) => brandSlug(text).replaceAll('-', '');

/** El fichero lleva el nombre de la moto que se ve, que puede no ser la de la ficha. */
const isOtherVersion = (bike: Bike, { file }: Photo) =>
  !/^((19|20)\d\d(\d+cc)?)?webp$/.test(
    squash(file).replace(squash(fullName(bike)), ''),
  );

/**
 * Indica si la foto se usa en varias fichas o es la del modelo y no la de esta generación. En ambos
 * casos puede ser de otra.
 */
export const isSharedPhoto = (bike: Bike) => {
  const { id, photo } = bike;
  if (!photo) return false;
  if (isOtherVersion(bike, photo)) return true;
  const siblings = models.get(fullName(bike))?.length ?? 0;
  const isOwn = Boolean((photos as Record<string, unknown>)[id]);
  return (
    (photoUses.get(photo.sourceUrl)?.length ?? 0) > 1 ||
    (siblings > 1 && !isOwn)
  );
};

/**
 * Aviso que acompaña a una foto que no es de esta generación o que no se sabe si lo es. Muchos
 * títulos empiezan por el año del modelo.
 */
export function photoNotice(bike: Bike): string | undefined {
  const { id, photo, yearFrom, yearTo } = bike;
  if (!photo || !isSharedPhoto(bike)) return undefined;
  if (isOtherVersion(bike, photo)) return 'Foto de otra versión';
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

/**
 * De qué es la foto, si se sabe que no es de esta moto. El modelo de un año se vende ya desde el
 * anterior, por lo que un año de diferencia no la hace de otra generación.
 */
export function photoOrigin(bike: Bike): 'version' | 'generation' | undefined {
  const notice = photoNotice(bike);
  if (notice === 'Foto de otra versión') return 'version';
  const year = Number(notice?.match(/\d{4}/)?.[0]);
  return notice === 'Foto de otra generación' ||
    year < bike.yearFrom - 1 ||
    year > bike.yearTo + 1
    ? 'generation'
    : undefined;
}

/** Es `null` si el recorte no era correcto y la foto se muestra con su fondo. */
const cutoutOf = ({ photo }: Bike) =>
  photo && ((cutouts as Record<string, unknown>)[photo.file] as Cutout | null);

export const indexBike = (bike: Bike): IndexedBike =>
  toIndexed(
    bike,
    isSharedPhoto(bike),
    cutoutOf(bike),
    (large as Record<string, number>)[bike.photo?.file ?? ''],
    photoOrigin(bike),
  );

/** Catálogo con el formato que utiliza el buscador. */
export const indexed = catalog.map(indexBike);
