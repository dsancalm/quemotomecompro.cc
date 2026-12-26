/**
 * Actualiza `catalog/observations/` con lo publicado desde la última vez.
 *
 *   node pipeline/fetch.ts [año que se vuelve a pedir...]
 */
import { OBSERVATIONS_DIR, saveArticles } from './observations.ts';
import { updateRegistries } from './registries.ts';
import { fetchArticles } from './sources/wikipedia.ts';

await updateRegistries({
  dir: OBSERVATIONS_DIR,
  currentYear: new Date().getFullYear(),
  force: process.argv.slice(2).map(Number),
});

saveArticles(await fetchArticles());
