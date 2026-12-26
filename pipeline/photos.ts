import sharp from 'sharp';
import type { Bike } from '../src/catalog/schema.ts';
import { readRecord, writeRecord } from './files.ts';
import { get } from './http.ts';
import { squash } from './names/brands.ts';
import { modelKey } from './names/models.ts';
import { LAST_YEAR } from './observations.ts';
import { type CommonsImage, searchImages } from './sources/commons.ts';

type Photo = NonNullable<Bike['photo']>;
/** Por la clave de `modelKey`: su foto, o `null` si se buscó y no hay. */
type Photos = Record<string, Photo | null>;

const PHOTOS_FILE = 'catalog/photos.json';

export const readPhotos = (): Photos => readRecord(PHOTOS_FILE);
export const writePhotos = (photos: Photos) => writeRecord(PHOTOS_FILE, photos);

/** Detalles, carreras y maquetas: no enseñan la moto de serie. */
const PARTIAL =
  /engine|motor(?!cycle|rad|bike|show)|detail|cockpit|dash|instrument|tacho|speedo|logo|badge|emblem|tank|exhaust|wheel|brake|headl|\brear\b|\bback\b|seat|\brac(e|ing)\b|rider|crash|police|paper craft|model kit|\bmini\b/i;

/** «(VA22 PWL)»: algunos títulos llevan la matrícula, y el enlace a la foto la publicaría. */
const PLATE =
  /\(([A-Z]{1,2}\d{1,3}[ _]?[A-Z]{3}|\d{4}[ _]?[BCDFGHJ-NP-TV-Z]{3})\)/;

interface Model {
  brand: string;
  name: string;
  yearFrom: number;
  yearTo: number;
  /** Los demás modelos de la marca. */
  siblings: string[];
}

const wordsOf = (text: string) => text.split(/[^\p{L}\p{N}-]+/u);

const yearsIn = (text: string) =>
  (text.match(/(?<!\d)(19|20)\d\d(?!\d)/g) ?? []).map(Number);

/** La mejor foto de ese modelo, y no la de un hermano o un antepasado con parte del nombre. */
export function choosePhoto(
  images: CommonsImage[],
  { brand, name, yearFrom, yearTo, siblings }: Model,
): CommonsImage | undefined {
  const own = squash(name);
  const longer = siblings
    .map(squash)
    .filter((sibling) => sibling !== own && sibling.includes(own));
  // «QJMotor» no es una foto del motor ni «XV1900» una de 1900.
  const ownWords = new Set(wordsOf(`${brand} ${name}`).map(squash));
  const context = (title: string) =>
    wordsOf(title)
      .filter((word) => !ownWords.has(squash(word)))
      .join(' ');
  const rank = ({ title }: CommonsImage) => {
    const years = yearsIn(context(title));
    const dated = years.some((year) => year >= yearFrom && year <= yearTo);
    return (dated ? 0 : 2) + (squash(title).includes(own) ? 0 : 1);
  };
  return images
    .filter(({ title }) => {
      const rest = context(title);
      return (
        !PARTIAL.test(rest) &&
        !PLATE.test(title) &&
        !longer.some((sibling) => squash(title).includes(sibling)) &&
        yearsIn(rest).every((year) => year >= yearFrom - 1)
      );
    })
    .sort((a, b) => rank(a) - rank(b))[0];
}

const WIDTH = 640;
const QUALITY = 70;

async function download(
  key: string,
  image: CommonsImage,
  dir: string,
): Promise<Photo> {
  const original = await (await get(image.thumbUrl)).arrayBuffer();
  const file = `${key.toLowerCase().replace('/', '-')}.webp`;
  await sharp(original)
    .resize({ width: WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toFile(`${dir}/${file}`);
  const { author, license, sourceUrl } = image;
  return { file, author, license, sourceUrl };
}

/** Un lanzamiento aún puede no tener foto: se vuelve a buscar en la próxima actualización. */
const isLaunch = (yearFrom: number) => yearFrom >= LAST_YEAR - 1;

/** Busca y guarda en `dir` una foto libre de cada modelo que aún no se ha buscado. */
export async function findPhotos(
  bikes: Bike[],
  photos: Photos,
  dir: string,
  save: (photos: Photos) => void,
): Promise<void> {
  const byBrand = Map.groupBy(bikes, ({ brand }) => brand);
  const models = Map.groupBy(
    bikes.toSorted((a, b) => (b.registrations ?? 0) - (a.registrations ?? 0)),
    ({ brand, model }) => modelKey(brand, model),
  );
  for (const [key, generations] of models) {
    const [bike] = generations;
    if (!bike || key in photos) continue;
    const { brand, model: name } = bike;
    const yearFrom = Math.min(...generations.map(({ yearFrom }) => yearFrom));
    try {
      const image = choosePhoto(await searchImages(`${brand} ${name}`), {
        brand,
        name,
        yearFrom,
        yearTo: Math.max(...generations.map(({ yearTo }) => yearTo)),
        siblings: (byBrand.get(brand) ?? []).map(({ model }) => model),
      });
      if (!image && isLaunch(yearFrom)) continue;
      photos[key] = image ? await download(key, image, dir) : null;
      save(photos);
    } catch (error) {
      // Queda sin anotar, para intentarlo en la próxima actualización.
      console.warn(`Sin foto de ${key}: ${(error as Error).message}`);
    }
  }
}
