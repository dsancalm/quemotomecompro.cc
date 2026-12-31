import { expect, test } from 'vitest';
import { heftOf } from './heft';

test('la cifra engorda con la potencia y no se sale del rango de la letra', () => {
  const powers = [3, 8, 15, 48, 106, 214, 300].map(heftOf);
  expect(powers).toEqual(powers.toSorted((a, b) => a - b));
  expect(powers.at(0)).toBe(0);
  expect(powers.at(-1)).toBe(1);
  // De un escúter a una A2 hay más diferencia al conducir que de 150 a 184 CV, y se tiene que notar.
  expect(heftOf(48) - heftOf(15)).toBeGreaterThan(heftOf(184) - heftOf(150));
});
