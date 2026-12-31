import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brandSlug } from './names.ts';
import {
  type Bike,
  bikeSchema,
  type Cutout,
  type IndexedBike,
} from './schema.ts';

/**
 * Los ficheros se dividen por marca y década, lo que mantiene su tamaño muy por debajo del límite
 * de GitHub.
 */
export function chunkPath(bike: Bike): string {
  const decade = Math.floor(bike.yearFrom / 10) * 10;
  return `${brandSlug(bike.brand)}/${decade}.json`;
}

export function readCatalog(dir = 'catalog/bikes'): Bike[] {
  const ids = new Set<string>();
  return globSync('**/*.json', { cwd: dir })
    .sort()
    .flatMap((path) =>
      bikeSchema
        .array()
        .parse(JSON.parse(readFileSync(join(dir, path), 'utf8')))
        .map((bike) => {
          if (chunkPath(bike) !== path)
            throw new Error(`${bike.id} debe estar en ${chunkPath(bike)}`);
          if (ids.has(bike.id)) throw new Error(`Id repetido: ${bike.id}`);
          ids.add(bike.id);
          return bike;
        }),
    );
}

export function toIndexed(
  { sources, photo, ...bike }: Bike,
  isSharedPhoto = false,
  cutout?: Cutout | null,
  large?: number,
  of?: 'version' | 'generation',
): IndexedBike {
  if (!photo) return bike;
  const { sourceUrl, ...credited } = photo;
  return {
    ...bike,
    photo: {
      ...credited,
      ...(isSharedPhoto && { isShared: true }),
      ...(cutout && { cutout }),
      ...(large && { large }),
      ...(of && { of }),
    },
  };
}
