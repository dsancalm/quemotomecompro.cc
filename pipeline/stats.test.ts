import { describe, expect, it } from 'vitest';
import { unlimitedPower, weightedMedian } from './stats.ts';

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

describe('unlimitedPower', () => {
  it.each([
    [
      'aunque se vendan más limitadas a 35 kW',
      [
        [35, 1300],
        [54, 500],
      ],
      54,
    ],
    [
      'aunque se venda más la de 70, que se puede limitar',
      [
        [70, 900],
        [92.2, 500],
      ],
      92.2,
    ],
    [
      'aunque se venda más la francesa de 106 CV',
      [
        [78, 900],
        [99.3, 300],
      ],
      99.3,
    ],
    [
      'aunque la mayoría sea la limitada a 25',
      [
        [25, 900],
        [50, 300],
      ],
      50,
    ],
  ] as [string, [number, number][], number][])(
    'da la potencia libre %s',
    (_, values, expected) => {
      expect(unlimitedPower(values)).toBe(expected);
    },
  );

  it.each([
    [
      'un máximo que casi nadie tiene',
      [
        [35, 500],
        [54, 5],
      ],
      35,
    ],
    [
      'los caballos anotados como kW',
      [
        [83, 700],
        [113, 200],
      ],
      83,
    ],
    [
      'una moto de 76 kW: ese no es ningún límite',
      [
        [76, 700],
        [85, 200],
      ],
      76,
    ],
    [
      'caballos en una de 125',
      [
        [9, 700],
        [12.2, 200],
      ],
      9,
    ],
    [
      'un valor que ninguna versión alcanza',
      [
        [34, 80],
        [350, 20],
      ],
      34,
    ],
  ] as [string, [number, number][], number][])(
    'no se fía de %s',
    (_, values, expected) => {
      expect(unlimitedPower(values)).toBe(expected);
    },
  );
});
