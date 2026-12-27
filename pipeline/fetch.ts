/**
 * Actualiza `catalog/observations/` con los datos publicados desde la última ejecución.
 *
 *   node pipeline/fetch.ts
 */
import { OBSERVATIONS_DIR, saveArticles } from './observations.ts';
import { updateRegistries } from './registries.ts';
import { fetchArticles } from './sources/wikipedia.ts';

const sources = [
  () =>
    updateRegistries({
      dir: OBSERVATIONS_DIR,
      currentYear: new Date().getFullYear(),
    }),
  async () => saveArticles(await fetchArticles()),
];
for (const update of sources)
  try {
    await update();
  } catch (error) {
    // Se guardan los datos de las demás fuentes y el fallo se comunica al final.
    console.error(error);
    process.exitCode = 1;
  }
