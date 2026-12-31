import { expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { CV_PER_KW } from '~/catalog/specs';
import {
  isInside,
  LICENCE_LIMITS,
  MAX_CV,
  MAX_KG,
  nearest,
  spread,
  step,
  toDots,
  zoneAround,
  zoneBetween,
} from './points';

const make = (
  id: string,
  weightKg: number | undefined,
  cv: number | undefined,
  registrations = 1,
) =>
  ({
    id,
    brand: 'Honda',
    model: id,
    yearFrom: 2020,
    yearTo: 2021,
    fuel: 'gasoline',
    specs: { weightKg, powerKw: cv && cv / CV_PER_KW },
    registrations,
  }) as IndexedBike;

it('una moto sin peso o sin potencia no tiene punto, porque su lugar sería inventado', () => {
  const dots = toDots([make('a', 200, 100), make('b', 200, undefined)]);
  expect(dots.map(({ bike }) => bike.id)).toEqual(['a']);
});

// Varias motos comparten cifras y solo se ve una. Debe ser la que es más probable que se busque.
it('entre motos con las mismas cifras se elige la más matriculada', () => {
  const dots = toDots([make('rara', 200, 100, 5), make('común', 200, 100, 90)]);
  const { x = 0, y = 0 } = dots[0] ?? {};
  expect(nearest(dots, x, y, 800, 400)?.bike.id).toBe('común');
});

it('las flechas llevan a la moto de ese lado, y no a otra más cercana de otro', () => {
  const dots = toDots([
    make('centro', 200, 100),
    make('debajo', 202, 95),
    make('derecha', 230, 101),
  ]);
  const from = dots.find(({ bike }) => bike.id === 'centro');
  if (!from) throw new Error('Falta la moto');
  expect(step(dots, from, [1, 0], 800, 400)?.bike.id).toBe('derecha');
  expect(step(dots, from, [0, 1], 800, 400)?.bike.id).toBe('debajo');
  expect(step(dots, from, [-1, 0], 800, 400)).toBeUndefined();
});

it('una zona hasta el borde no deja fuera a las motos que pesan más', () => {
  const zone = zoneBetween({ x: 1.2, y: 0 }, { x: 300 / MAX_KG, y: 0.5 });
  expect(zone).toEqual({
    peso: [300, undefined],
    potencia: [MAX_CV / 2, undefined],
  });
  const [heavy] = toDots([make('trike', 560, 200)]);
  expect(heavy && isInside(heavy, zone)).toBe(true);
});

it('la zona de las parecidas contiene a la moto de la que parte', () => {
  const [dot] = toDots([make('a', 100, 11)]);
  if (!dot) throw new Error('Falta la moto');
  expect(zoneAround(dot)).toEqual({ peso: [90, 111], potencia: [9, 13] });
  expect(isInside(dot, zoneAround(dot))).toBe(true);
});

// Con 35 kW, el límite por peso deja de contar a partir de 175 kg.
it('la línea de cada carnet cambia de tramo donde se cruzan sus dos límites', () => {
  for (const { cv, kg, perKg } of LICENCE_LIMITS)
    expect(kg * perKg * CV_PER_KW).toBeCloseTo(cv);
});

// En la ficha, la línea de la moto tachaba los nombres de sus parecidas.
it('los nombres de las parecidas no se pisan ni pisan una línea', () => {
  const rows = spread([98, 100, 101, 103], [[100, 100]], 20, 400);
  const gaps = rows.slice(1).map((row, index) => row - (rows[index] as number));
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(20);
  expect(
    Math.min(...rows.map((row) => Math.abs(row - 100))),
  ).toBeGreaterThanOrEqual(10);
  // Dos por encima y dos por debajo es lo que menos los aleja de su punto.
  expect(rows.filter((row) => row < 100)).toHaveLength(2);
});

it('los nombres no se salen por arriba ni por abajo', () => {
  expect(spread([0, 1], [], 20, 400)).toEqual([10, 30]);
  const low = spread([399, 400], [], 20, 400);
  expect(low.at(-1)).toBeLessThanOrEqual(390);
});
