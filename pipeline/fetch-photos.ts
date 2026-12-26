/**
 * Busca en Wikimedia Commons una foto libre de cada modelo que aún no se ha
 * buscado y la guarda en `public/photos/`. Las demás no se vuelven a pedir.
 *
 *   node pipeline/fetch-photos.ts
 */
import { mkdirSync } from 'node:fs';
import { readCatalog } from '../src/catalog/store.ts';
import { findPhotos, readPhotos, writePhotos } from './photos.ts';

const DIR = 'public/photos';

mkdirSync(DIR, { recursive: true });
const photos = readPhotos();
await findPhotos(readCatalog(), photos, DIR, writePhotos);
const found = Object.values(photos).filter(Boolean).length;
console.log(`${found} de ${Object.keys(photos).length} modelos con foto`);
