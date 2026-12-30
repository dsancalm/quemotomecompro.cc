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
  it('dice a qué porcentaje supera, por arriba o por abajo, y entre cuántas motos', () => {
    const partial = [...peers, { specs: {} } as Bike];
    expect(standingOf(171, partial)?.text).toBe(
      'Más ligera que el 79 % de las 100 naked con este dato',
    );
    expect(standingOf(231)?.text).toMatch(/^Más pesada que el 80 %/);
  });

  it('cerca del medio dice que está en la media, y la primera no supera a todas', () => {
    expect(standingOf(203)?.text).toMatch(/^En la media/);
    const many = Array.from({ length: 300 }, () => peers).flat();
    expect(standingOf(150, many)?.text).toMatch(/^Más ligera que el 99 %/);
  });

  it('señala la barra en la que cae la moto', () => {
    expect(standingOf(151)?.own).toBe(0);
    expect(standingOf(250)?.own).toBe(19);
    // La barra más alta ocupa toda la altura y ninguna la supera.
    expect(Math.max(...(standingOf(151)?.bars ?? []))).toBe(1);
  });

  it('una moto con una cifra extrema no comprime el dibujo de las demás', () => {
    const withGiant = [...peers, { specs: { weightKg: 700 } } as Bike];
    expect(standingOf(200, withGiant)?.own).toBe(standingOf(200)?.own);
  });

  // Sin la escala no se sabría si la barra de la derecha eran 200 kg o 700.
  it('dice de qué cifra a qué cifra va el dibujo, y si queda alguna fuera', () => {
    const few = standingOf(200, peers.slice(0, 50));
    expect(few).toMatchObject({ low: 151, high: 200 });
    expect(few).toMatchObject({ hasLower: false, hasHigher: false });
    const withGiant = [...peers, { specs: { weightKg: 700 } } as Bike];
    expect(standingOf(200, withGiant)).toMatchObject({
      high: 250,
      hasHigher: true,
    });
  });

  it('con pocas motos de su tipo no la compara', () => {
    expect(standingOf(200, peers.slice(0, 19))).toBeUndefined();
    expect(standingsOf({ specs: { powerKw: 50 } }, undefined)).toEqual([]);
  });
});
