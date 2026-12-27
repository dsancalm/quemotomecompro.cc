import { describe, expect, it } from 'vitest';
import { recommend } from './testSearch';

/** Cada fragmento pide algo distinto. Juntos deben pedir lo mismo que por separado. */
const PIECES = [
  'naked',
  'de 500 cc',
  'hasta 6000 euros',
  'menos de 100 cv',
  'que no pese mas de 200 kg',
  'que gaste menos de 5 litros',
  'para ir a trabajar',
  'mido 1,60',
  'de 2015 a 2020',
  'sin cadena',
  // Si se rechaza un tipo y a continuación se indica una cilindrada, solo se rechazan las motos de
  // esa cilindrada.
  'que no sea honda',
  'de dos cilindros',
  'con el a2',
  'autonomia de 300 km',
];

const pairs = PIECES.flatMap((first) =>
  PIECES.filter((second) => second !== first).map((second) => [first, second]),
);

describe('combinar condiciones', () => {
  it.each([', ', ' ', ' y '])(
    'con «%s» en medio, ninguna se pierde ni cambia de sentido',
    (joint) => {
      const alone = new Map(
        PIECES.map((piece) => [piece, recommend(piece).criteria]),
      );
      const changed = pairs.flatMap(([first = '', second = '']) => {
        const query = `${first}${joint}${second}`;
        const expected = [
          ...(alone.get(first) ?? []),
          ...(alone.get(second) ?? []),
        ].sort();
        const criteria = [...recommend(query).criteria].sort();
        return criteria.join() === expected.join() ? [] : [{ query, criteria }];
      });
      expect(changed).toEqual([]);
    },
  );
});
