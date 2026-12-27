import { describe, expect, it } from 'vitest';
import type { Specs } from '~/catalog/schema';
import { licenceFor } from './licence';

const licence = (specs: Specs, fuel: 'gasoline' | 'electric' = 'gasoline') =>
  licenceFor({
    id: 'x',
    brand: 'X',
    model: 'X',
    yearFrom: 2020,
    yearTo: 2020,
    fuel,
    specs,
  });

describe('licenceFor', () => {
  it('AM: ciclomotores de hasta 50 cc y 45 km/h', () => {
    expect(licence({ displacementCc: 49, topSpeedKmh: 45 })).toBe('AM');
    expect(licence({ topSpeedKmh: 45 }, 'electric')).toBe('AM');
  });

  it('A1: hasta 125 cc, 11 kW y 0,1 kW/kg', () => {
    const bike = { displacementCc: 125, powerKw: 11, weightKg: 140 };
    expect(licence(bike)).toBe('A1');
    expect(licence({ ...bike, displacementCc: 150 })).toBe('A2');
    expect(licence({ ...bike, weightKg: 100 })).toBe('A2');
    expect(licence({ powerKw: 11, weightKg: 140 }, 'electric')).toBe('A1');
  });

  it('A2: hasta 35 kW y 0,2 kW/kg', () => {
    const bike = { displacementCc: 471, powerKw: 35, weightKg: 189 };
    expect(licence(bike)).toBe('A2');
    expect(licence({ ...bike, powerKw: 36 })).toBe('A');
    expect(licence({ ...bike, weightKg: 150 })).toBe('A');
  });

  it('no lo deduce si falta el dato que decide', () => {
    expect(licence({ displacementCc: 125 })).toBeUndefined();
    expect(licence({ displacementCc: 125, powerKw: 11 })).toBeUndefined();
    expect(licence({ powerKw: 10, weightKg: 140 })).toBeUndefined();
  });

  it('con el peso en seco solo afirma lo que seguiría siendo cierto en marcha', () => {
    const bike = { displacementCc: 471, powerKw: 32 };
    expect(licence({ ...bike, dryWeightKg: 170 })).toBe('A2');
    expect(licence({ ...bike, dryWeightKg: 149 })).toBeUndefined();
  });

  it('no da por A1 un 50 del que no consta la velocidad', () => {
    expect(
      licence({ displacementCc: 50, powerKw: 2, weightKg: 90 }),
    ).toBeUndefined();
  });
});
