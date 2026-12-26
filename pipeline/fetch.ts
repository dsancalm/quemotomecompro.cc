/**
 * Actualiza `catalog/observations/` con lo publicado desde la última vez.
 *
 *   node pipeline/fetch.ts [año que se vuelve a pedir...]
 */
import { OBSERVATIONS_DIR, saveArticles } from './observations.ts';
import { updateRegistries } from './registries.ts';
import { fetchArticles } from './sources/wikipedia.ts';

const sources = [
  () =>
    updateRegistries({
      dir: OBSERVATIONS_DIR,
      currentYear: new Date().getFullYear(),
      force: process.argv.slice(2).map(Number),
    }),
  async () => saveArticles(await fetchArticles()),
];
for (const update of sources)
  try {
    await update();
  } catch (error) {
    // Se guarda lo que den las demás, y el fallo se nota al final.
    console.error(error);
    process.exitCode = 1;
  }
