/** Ancho de una letra de la pintura del suelo, que mide 100 de alto. */
const LETTER = 50;
/** Una palabra corta no crece hasta llenar la plaza. */
const MIN_LETTERS = 4;

/** Encuadre de un texto pintado: cuanto más largo, más pequeño sale. */
export function paintBox(text: string) {
  const width = Math.max(MIN_LETTERS, text.length) * LETTER;
  return { viewBox: `0 0 ${width} 78`, middle: width / 2 };
}
