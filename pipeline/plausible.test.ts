import { describe, expect, it } from 'vitest';
import type { Observation } from './observations.ts';
import { dropRowTypos, plausible } from './plausible.ts';

const row = (extra: Partial<Observation>): Observation => ({
  brand: 'KYMCO',
  model: 'AGILITY',
  year: 2017,
  units: 100,
  ...extra,
});

describe('dropRowTypos', () => {
  it.each([
    ['con el conductor', { displacementCc: 125, weightKg: 206 }],
    ['que es la cilindrada', { displacementCc: 386, weightKg: 386 }],
    ['sin las baterías', { electric: true, weightKg: 111 }],
  ] as const)('quita el peso %s', (_, measures) => {
    expect(dropRowTypos(row(measures))).not.toHaveProperty('weightKg');
  });

  it('conserva el peso normal', () => {
    const measures = { displacementCc: 125, weightKg: 131 };
    expect(dropRowTypos(row(measures))).toMatchObject(measures);
  });

  it('quita distancias entre ejes imposibles', () => {
    for (const wheelbaseMm of [1070, 2420])
      expect(
        dropRowTypos(row({ displacementCc: 1500, wheelbaseMm })),
      ).not.toHaveProperty('wheelbaseMm');
  });

  it('no publica como kW los 15 CV de una 125 con límite A1', () => {
    const clean = dropRowTypos(row({ displacementCc: 125, powerKw: 15 }));
    expect(clean).not.toHaveProperty('powerKw');
  });
});

describe('plausible', () => {
  it('no da por buena la potencia limitada con la que se homologa una enduro', () => {
    const specs = { displacementCc: 450, powerKw: 10 };
    expect(plausible(specs, false, 'enduro')).toEqual({ displacementCc: 450 });
    expect(plausible(specs, false, 'custom')).toEqual(specs);
  });
});
