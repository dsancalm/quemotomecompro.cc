/**
 * Genera `catalog/bikes/` a partir de lo descargado. Las motos y los datos
 * publicados que ya no salen se conservan, salvo con --allow-removals.
 *
 *   node pipeline/build.ts [--allow-removals]
 */
import { readCatalog } from '../src/catalog/store.ts';
import { toBikes } from './bikes.ts';
import { keepData, keepPublished, writeCatalog } from './catalog.ts';
import { withoutErrata } from './errata.ts';
import { modelKey } from './names/models.ts';
import { readArticles, readObservations } from './observations.ts';
import { readPhotos } from './photos.ts';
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
const bikes = keepPublished(found, published, { allowRemovals });

writeCatalog(
  bikes.map((bike) => {
    const photo = photos[modelKey(bike.brand, bike.model)];
    const complete = withSeat(withoutErrata(bike), seats);
    return keepData(
      photo ? { ...complete, photo } : complete,
      before.get(bike.id),
    );
  }),
  'catalog/bikes',
);
console.log(`${bikes.length} motos`);
