import { describe, expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { listShortcuts, typeShortcuts } from './shortcuts';

describe('atajos de la portada', () => {
  it('cada tipo enseña solo motos de ese tipo', () => {
    for (const { type, bikes, total } of typeShortcuts(indexed)) {
      expect(total).toBeGreaterThan(0);
      expect(bikes.every(({ category }) => category === type)).toBe(true);
    }
  });

  // El buscador puede dejar de entender una de las frases, que van escritas a mano.
  it('todas las de una lista tienen la cifra que se enseña', () => {
    for (const { title, figure, bikes } of listShortcuts(indexed)) {
      expect(bikes.length, title).toBeGreaterThan(0);
      expect(
        bikes.filter(({ specs }) => specs[figure] === undefined),
        title,
      ).toEqual([]);
    }
  });
});
