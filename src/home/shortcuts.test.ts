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

  // La portada indica que son las más matriculadas, por lo que debe ser cierto.
  it('en cada tipo van los modelos más matriculados, sumando sus generaciones', () => {
    for (const { type, bikes } of typeShortcuts(indexed)) {
      const totals = new Map<string, number>();
      for (const { category, brand, model, registrations = 0 } of indexed)
        if (category === type) {
          const name = `${brand} ${model}`;
          totals.set(name, (totals.get(name) ?? 0) + registrations);
        }
      const most = [...totals].sort(([, a], [, b]) => b - a).slice(0, 4);
      expect(
        bikes.map((bike) => [
          `${bike.brand} ${bike.model}`,
          bike.registrations,
        ]),
        type,
      ).toEqual(most);
    }
  });

  it('cada lista va ordenada por la cifra que enseña', () => {
    for (const { title, figure, bikes } of listShortcuts(indexed)) {
      const sign = figure === 'powerKw' ? -1 : 1;
      const figures = bikes.map(({ specs }) => sign * Number(specs[figure]));
      expect(figures, title).toEqual(figures.toSorted((a, b) => a - b));
    }
  });

  // Las frases están escritas a mano y el buscador podría dejar de entender alguna.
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
