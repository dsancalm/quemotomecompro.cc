import { describe, expect, it } from 'vitest';
import type { Bike } from '~/catalog/schema';
import { distributionsOf, standingsOf } from './standing';

const peers = Array.from(
  { length: 100 },
  (_, index) => ({ specs: { weightKg: 151 + index } }) as Bike,
);
const standingOf = (weightKg: number, among = peers) =>
  standingsOf({ specs: { weightKg } }, distributionsOf(among), 'naked')[0];

describe('standingsOf', () => {
  it('dice a cuántas gana, por el lado que más dice, y entre cuántas', () => {
    const partial = [...peers, { specs: {} } as Bike];
    expect(standingOf(171, partial)?.text).toBe(
      'Más ligera que el 79 % de las 100 naked con este dato',
    );
    expect(standingOf(231)?.text).toMatch(/^Más pesada que el 80 %/);
  });

  it('cerca del medio no presume de nada, y la primera no gana a todas', () => {
    expect(standingOf(200)?.text).toMatch(/^En la media/);
    const many = Array.from({ length: 300 }, () => peers).flat();
    expect(standingOf(150, many)?.text).toMatch(/^Más ligera que el 99 %/);
  });

  it('señala la barra en la que cae la moto', () => {
    expect(standingOf(151)?.own).toBe(0);
    expect(standingOf(250)?.own).toBe(39);
  });

  it('una moto descomunal no aplasta el dibujo de las demás', () => {
    const withGiant = [...peers, { specs: { weightKg: 700 } } as Bike];
    expect(standingOf(200, withGiant)?.own).toBe(standingOf(200)?.own);
  });

  it('con pocas motos de su tipo da la cifra sin compararla', () => {
    expect(standingOf(200, peers.slice(0, 10))).toEqual({
      key: 'weightKg',
      text: '',
      bars: [],
      own: 0,
    });
    expect(standingsOf({ specs: { powerKw: 50 } }, undefined)).toHaveLength(1);
  });
});
