import { describe, expect, it } from 'vitest';
import { formatSpec, SPEC_KEYS, specLabel } from './specs';

describe('formatSpec', () => {
  it('muestra los caballos, que es como se habla de potencia en España', () => {
    expect(formatSpec('powerKw', { powerKw: 35 })).toBe('48 CV (35 kW)');
  });

  it('escribe los números con formato español', () => {
    expect(formatSpec('consumptionL100Km', { consumptionL100Km: 4.55 })).toBe(
      '4,6 l/100 km',
    );
  });

  it('traduce los valores cerrados', () => {
    expect(formatSpec('finalDrive', { finalDrive: 'shaft' })).toBe('Cardán');
  });

  it('distingue no tener ABS de no saberlo', () => {
    expect(formatSpec('abs', { abs: false })).toBe('No');
    expect(formatSpec('abs', { abs: true })).toBe('Sí');
    expect(formatSpec('abs', {})).toBeUndefined();
  });

  it('todos los datos tienen un nombre propio', () => {
    expect(new Set(SPEC_KEYS.map(specLabel)).size).toBe(SPEC_KEYS.length);
  });
});
