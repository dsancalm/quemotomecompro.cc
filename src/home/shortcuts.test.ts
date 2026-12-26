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

  // La portada dice que son las más matriculadas: no puede ser mentira.
  it('en cada tipo van delante las más matriculadas', () => {
    for (const { type, bikes } of typeShortcuts(indexed)) {
      const counts = bikes.map(({ registrations = 0 }) => registrations);
      const most = Math.max(
        ...indexed
          .filter(({ category }) => category === type)
          .map(({ registrations = 0 }) => registrations),
      );
      expect(counts[0], type).toBe(most);
      expect(counts, type).toEqual(counts.toSorted((a, b) => b - a));
    }
  });

  it('cada lista va ordenada por la cifra que enseña', () => {
    for (const { title, figure, bikes } of listShortcuts(indexed)) {
      const sign = figure === 'powerKw' ? -1 : 1;
      const figures = bikes.map(({ specs }) => sign * Number(specs[figure]));
      expect(figures, title).toEqual(figures.toSorted((a, b) => a - b));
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
