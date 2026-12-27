/**
 * Genera `catalog/bikes/` a partir de los datos descargados. Las motos y los datos
 * ya publicados que dejan de aparecer se conservan, salvo con --allow-removals.
 *
 *   node pipeline/build.ts [--allow-removals]
 */
import { readCatalog } from '../src/catalog/store.ts';
import { PINNED } from '../src/home/picks.ts';
import { toBikes } from './bikes.ts';
import { keepData, keepPublished, writeCatalog } from './catalog.ts';
import { withoutErrata } from './errata.ts';
import { readArticles, readObservations } from './observations.ts';
import { photoOf, readPhotos } from './photos.ts';
import { readSeats, withSeat } from './seats.ts';

const allowRemovals = process.argv.includes('--allow-removals');
const published = readCatalog();
const before = new Map(
  allowRemovals ? [] : published.map((bike) => [bike.id, withoutErrata(bike)]),
);
const photos = readPhotos();
const seats = readSeats();
const found = toBikes(
  { dgt: readObservations('dgt'), rdw: readObservations('rdw') },
  readArticles(),
);
const bikes = keepPublished(found, published, {
  allowRemovals,
  pinned: PINNED,
});

writeCatalog(
  bikes.map((bike) => {
    const photo = photoOf(bike, photos);
    const complete = withSeat(withoutErrata(bike), seats);
    return keepData(
      photo ? { ...complete, photo } : complete,
      before.get(bike.id),
    );
  }),
  'catalog/bikes',
);
console.log(`${bikes.length} motos`);
