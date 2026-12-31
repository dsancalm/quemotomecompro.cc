import { expect, it } from 'vitest';
import { atScale } from '~/bike/scale';
import { indexed } from '~/catalog';
import { readFilters, select } from '~/explore/filters';
import { dialStops } from './dial';

const stops = dialStops(indexed);

it('cada parada tiene una moto distinta, con foto sin fondo y de su tramo', () => {
  expect(new Set(stops.map(({ bike }) => bike.photo?.file)).size).toBe(
    stops.length,
  );
  for (const { bike, count, search } of stops) {
    expect(bike.photo?.cutout).toBeTruthy();
    const { bikes } = select(indexed, readFilters(new URLSearchParams(search)));
    expect(bikes).toContain(bike);
    expect(bikes).toHaveLength(count);
  }
});

it('todas las motos tienen medida, y dos seguidas no comparten color', () => {
  expect(atScale(stops.map(({ bike }) => bike))).not.toContain(undefined);
  for (const [index, { bike }] of stops.entries()) {
    expect(bike.photo?.cutout?.[6]).not.toBe(
      stops[index + 1]?.bike.photo?.cutout?.[6],
    );
  }
});

it('las paradas cubren todas las potencias sin repetir ninguna moto', () => {
  const withPower = indexed.filter(({ specs }) => specs.powerKw);
  expect(stops.reduce((sum, { count }) => sum + count, 0)).toBe(
    withPower.length,
  );
  expect(stops[0]?.label).toMatch(/^hasta/);
  expect(stops.at(-1)?.label).toMatch(/^desde/);
});
