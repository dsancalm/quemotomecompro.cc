import sharp from 'sharp';
import type { Bike, Photo } from '../src/catalog/schema.ts';
import { readRecord, writeRecord } from './files.ts';
import { get } from './http.ts';
import { squash } from './names/brands.ts';
import { modelKey } from './names/models.ts';
import { LAST_YEAR } from './observations.ts';
import { type CommonsImage, searchImages } from './sources/commons.ts';

/**
 * Foto de cada moto según la clave de `modelKey` o el `id` de una generación. Es `null` si se buscó
 * y no hay ninguna.
 */
type Photos = Record<string, Photo | null>;

const PHOTOS_FILE = 'catalog/photos.json';

export const readPhotos = (): Photos => readRecord(PHOTOS_FILE);
export const writePhotos = (photos: Photos) => writeRecord(PHOTOS_FILE, photos);

/**
 * Devuelve la foto de su generación o, si no la hay, la del modelo, que puede ser de otra
 * generación.
 */
export const photoOf = (bike: Bike, photos: Photos) =>
  photos[bike.id] ?? photos[modelKey(bike.brand, bike.model)];

/** Detalles, carreras y maquetas, que no muestran la moto de serie. */
const PARTIAL =
  /engine|cutaway|motor(?!cycle|rad|bike|show)|detail|cockpit|dash|instrument|tacho|speedo|logo|badge|emblem|tank|exhaust|wheel|brake|headl|\brear\b|\bback\b|seat|\brac(e|ing)\b|rider|crash|police|paper craft|model kit|\bmini\b/i;

/**
 * Algunos títulos incluyen la matrícula, como «(VA22 PWL)», y el enlace a la foto la publicaría.
 */
const PLATE =
  /\(([A-Z]{1,2}\d{1,3}[ _]?[A-Z]{3}|\d{4}[ _]?[BCDFGHJ-NP-TV-Z]{3})\)/;

interface Model {
  brand: string;
  name: string;
  yearFrom: number;
  yearTo: number;
  /** Los demás modelos de la marca. */
  siblings: string[];
  /** Se acepta solo si el título la fecha en esos años. */
  datedOnly?: boolean;
}

const wordsOf = (text: string) => text.split(/[^\p{L}\p{N}-]+/u);

const yearsIn = (text: string) =>
  (text.match(/(?<!\d)(19|20)\d\d(?!\d)/g) ?? []).map(Number);

/** «25 May 2026», «2026-05-25» y «05-25-2026» indican el día de la foto y no el año del modelo. */
const CAPTURE_DATE =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\p{L}*[ ,.]+(19|20)\d\d\b|\b(19|20)\d\d[-.]\d\d[-.]\d\d\b|\b\d\d?[-.]\d\d?[-.](19|20)\d\d\b/giu;

/** En los salones se presentan las motos del año siguiente. */
const SHOW = /\b(EICMA|Salon|Mondial|Intermot|TMS|Motor ?Show)\b/i;

/** Devuelve la mejor foto de ese modelo, sin confundirlo con otro que comparta parte del nombre. */
export function choosePhoto(
  images: CommonsImage[],
  { brand, name, yearFrom, yearTo, siblings, datedOnly }: Model,
): CommonsImage | undefined {
  const own = squash(name);
  const longer = siblings
    .map(squash)
    .filter((sibling) => sibling !== own && sibling.includes(own));
  // «QJMotor» no indica una foto del motor, ni «XV1900» una moto de 1900.
  const ownWords = new Set(wordsOf(`${brand} ${name}`).map(squash));
  const context = (title: string) =>
    wordsOf(title)
      .filter((word) => !ownWords.has(squash(word)))
      .join(' ');
  const isDated = ({ title }: CommonsImage) =>
    yearsIn(context(title.replace(CAPTURE_DATE, ' ')))
      .map((year) => (SHOW.test(title) ? Math.min(year + 1, LAST_YEAR) : year))
      .some((year) => year >= yearFrom && year <= yearTo);
  const rank = (image: CommonsImage) =>
    (isDated(image) ? 0 : 2) + (squash(image.title).includes(own) ? 0 : 1);
  return images
    .filter((image) => {
      const { title } = image;
      const rest = context(title);
      return (
        (!datedOnly || isDated(image)) &&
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
  const file = `${key.toLowerCase().replaceAll('/', '-')}.webp`;
  await sharp(original)
    .resize({ width: WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toFile(`${dir}/${file}`);
  const { author, license, sourceUrl } = image;
  return { file, author, license, sourceUrl };
}

/**
 * Un modelo recién lanzado puede no tener foto todavía, por lo que se vuelve a buscar en la próxima
 * actualización.
 */
const isLaunch = (yearFrom: number) => yearFrom >= LAST_YEAR - 1;

/**
 * Busca y guarda en `dir` una foto libre de cada modelo que aún no se ha buscado y, si
 * ha tenido varias generaciones, una fechada en los años de cada una.
 */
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
    if (!bike) continue;
    const { brand, model: name } = bike;
    const siblings = (byBrand.get(brand) ?? []).map(({ model }) => model);
    let images: CommonsImage[] | undefined;
    const find = async (key: string, bikes: Bike[], datedOnly: boolean) => {
      if (key in photos) return;
      const yearFrom = Math.min(...bikes.map(({ yearFrom }) => yearFrom));
      const yearTo = Math.max(...bikes.map(({ yearTo }) => yearTo));
      images ??= await searchImages(`${brand} ${name}`);
      const image = choosePhoto(images, {
        brand,
        name,
        yearFrom,
        yearTo,
        siblings,
        datedOnly,
      });
      if (!image && isLaunch(yearFrom)) return;
      const saved = Object.values(photos).find(
        (photo) => image && photo?.sourceUrl === image.sourceUrl,
      );
      photos[key] = saved ?? (image ? await download(key, image, dir) : null);
      save(photos);
    };
    try {
      await find(key, generations, false);
      if (generations.length === 1 || !photos[key]) continue;
      for (const generation of generations)
        await find(generation.id, [generation], true);
    } catch (error) {
      // Se deja sin anotar para volver a intentarlo en la próxima actualización.
      console.warn(`Sin foto de ${key}: ${(error as Error).message}`);
    }
  }
}
