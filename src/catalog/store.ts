import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Bike, bikeSchema, type IndexedBike } from './schema.ts';

/** Marca y década acotan cada fichero muy por debajo del límite de GitHub. */
export function chunkPath(bike: Bike): string {
  const brand = bike.brand
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const decade = Math.floor(bike.yearFrom / 10) * 10;
  return `${brand}/${decade}.json`;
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

export function toIndexed({ sources, photo, ...bike }: Bike): IndexedBike {
  return photo ? { ...bike, photo: photo.file } : bike;
}
