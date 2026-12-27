import type { IndexedBike } from '~/catalog/schema';
import { answer } from '~/search/answer';
import { withoutAsides } from '~/search/asides';
import { clarify } from '~/search/clarify';
import { interpret } from '~/search/interpret';
import { isModelWord, isOfBrands } from '~/search/names';
import { rephrase } from '~/search/rephrase';
import { normalize } from '~/search/text';
import { fixTypos } from '~/search/typos';

const SAMPLE = 'z900';
const HALF = 2500;

/**
 * La primera búsqueda prepara las reglas y los nombres, lo que bloquea un móvil lento
 * durante casi un segundo. La preparación se adelanta por partes y, entre una y otra,
 * se atienden las pulsaciones.
 */
export async function warmUp(bikes: IndexedBike[], isNeeded: () => boolean) {
  const steps = [
    () => normalize(SAMPLE),
    () => withoutAsides(SAMPLE),
    () => clarify(SAMPLE),
    () => rephrase(SAMPLE, []),
    () => interpret(SAMPLE, []),
    () => answer(SAMPLE, []),
    () => bikes.slice(0, HALF).forEach(isOfBrands([])),
    () => bikes.slice(HALF).forEach(isOfBrands([])),
    () => fixTypos('', [], bikes),
    () => isModelWord('', bikes),
    () => rephrase(SAMPLE, bikes),
    () => interpret(SAMPLE, bikes),
    () => answer(SAMPLE, bikes),
  ];
  for (const step of steps) {
    await new Promise((resolve) => setTimeout(resolve));
    if (!isNeeded()) return;
    step();
  }
}
