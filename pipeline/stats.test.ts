import { describe, expect, it } from 'vitest';
import { weightedMedian, weightedTop } from './stats.ts';

describe('weightedMedian', () => {
  it('pesa por unidades: una errata suelta no mueve el dato', () => {
    expect(
      weightedMedian([
        [1246, 1],
        [125, 900],
        [124, 300],
      ]),
    ).toBe(125);
  });

  it('sin valores no inventa ninguno', () => {
    expect(weightedMedian([])).toBeUndefined();
  });
});

describe('weightedTop', () => {
  it('da la potencia libre aunque se vendan más unidades limitadas a 35 kW', () => {
    expect(
      weightedTop([
        [35, 1300],
        [54, 500],
      ]),
    ).toBe(54);
  });

  it('descarta un máximo que casi nadie tiene', () => {
    expect(
      weightedTop([
        [54, 500],
        [540, 2],
      ]),
    ).toBe(54);
  });

  it('descarta una errata aunque pese, porque ninguna versión triplica a otra', () => {
    expect(
      weightedTop([
        [82, 80],
        [350, 20],
      ]),
    ).toBe(82);
  });

  it('si ningún valor se repite lo suficiente recurre a la mediana', () => {
    const values = Array.from({ length: 20 }, (_, i): [number, number] => [
      50 + i,
      1,
    ]);
    expect(weightedTop(values)).toBe(59);
  });
});
