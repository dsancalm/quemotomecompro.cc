import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { understoodWords } from './understood';

// Si se resaltara todo, no se sabría qué parte de la frase no se ha tenido en cuenta.
it.each([
  ['naked para Ciudad que gaste poco', 'naked Ciudad gaste poco'],
  ['naked zxqwv', 'naked'],
  ['honda cbr600rr', 'honda cbr600rr'],
  ['una trail, mido 1,65', 'trail, 1,65'],
  ['asdf qwer', ''],
])('de «%s» se entiende «%s»', async (query, understood) => {
  const words = query.split(' ');
  const counts = await understoodWords(words, indexed);
  expect(words.filter((_, index) => counts[index]).join(' ')).toBe(understood);
});
