import type { IndexedBike } from '~/catalog/schema';
import { interpret } from '~/search/interpret';
import { joinExactName } from '~/search/names';
import { normalize } from '~/search/text';

/** Lo que se busca, resumido en un texto que cambia si cambia la interpretación. */
function meaningOf(text: string, catalog: IndexedBike[]) {
  const { criteria, brands, excludedBrands, name } = interpret(
    joinExactName(normalize(text), catalog),
    catalog,
  );
  return [
    name,
    ...brands,
    '-',
    ...excludedBrands,
    ...criteria.map(({ label }) => label),
  ].join('|');
}

/**
 * Palabras de la búsqueda que influyen en la respuesta: si se quita una de ellas, se entiende otra cosa.
 * Cada palabra espera su turno, para no bloquear la página en un móvil lento.
 */
export async function understoodWords(
  words: string[],
  catalog: IndexedBike[],
): Promise<boolean[]> {
  const whole = meaningOf(words.join(' '), catalog);
  const counts: boolean[] = [];
  for (const index of words.keys()) {
    await new Promise((resolve) => setTimeout(resolve));
    counts.push(
      meaningOf(words.toSpliced(index, 1).join(' '), catalog) !== whole,
    );
  }
  return counts;
}
