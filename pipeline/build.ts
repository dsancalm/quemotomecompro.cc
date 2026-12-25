/**
 * Genera `catalog/bikes/` a partir de lo descargado. Las motos publicadas que ya
 * no salen se conservan, salvo con --allow-removals.
 *
 *   node pipeline/build.ts [--allow-removals]
 */
import { readCatalog } from '../src/catalog/store.ts';
import { toBikes } from './bikes.ts';
import { keepPublished, writeCatalog } from './catalog.ts';
import { modelKey } from './names/models.ts';
import { readArticles, readObservations } from './observations.ts';
import { readPhotos } from './photos.ts';
import { readSeats, withSeat } from './seats.ts';

const photos = readPhotos();
const seats = readSeats();
const found = toBikes(
  { dgt: readObservations('dgt'), rdw: readObservations('rdw') },
  readArticles(),
);
const bikes = keepPublished(found, readCatalog(), {
  allowRemovals: process.argv.includes('--allow-removals'),
});

writeCatalog(
  bikes.map((bike) => {
    const photo = photos[modelKey(bike.brand, bike.model)];
    return withSeat(photo ? { ...bike, photo } : bike, seats);
  }),
  'catalog/bikes',
);
console.log(`${bikes.length} motos`);
