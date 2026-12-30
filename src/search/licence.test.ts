import { describe, expect, it } from 'vitest';
import type { Specs } from '~/catalog/schema';
import { describeLicence, licenceFor } from './licence';

const licence = (
  specs: Specs,
  fuel: 'gasoline' | 'electric' = 'gasoline',
  of: typeof describeLicence = licenceFor,
) =>
  of({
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

  // Con el AM no se puede llevar un 50 que pase de 45 km/h.
  it('un 50 que supera los 45 km/h ya necesita el A1', () => {
    const bike = { displacementCc: 49, powerKw: 3, weightKg: 90 };
    expect(licence({ ...bike, topSpeedKmh: 46 })).toBe('A1');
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

  // Con más de 70 kW, la versión limitada no se puede llevar con el A2.
  it('solo se puede limitar para el A2 la que no pasa de 70 kW', () => {
    const bike = { displacementCc: 700, weightKg: 190 };
    const told = (powerKw: number) =>
      licence({ ...bike, powerKw }, 'gasoline', describeLicence);
    expect(told(70)).toBe('A o A2 limitada');
    expect(told(71)).toBe('A');
  });

  // La KTM 390 Duke de 2013 se vende para el A2 y con los datos redondeados sale 0,213 kW/kg.
  it('no la descarta para el A2 si supera el límite por el redondeo', () => {
    expect(
      licence({ displacementCc: 373, powerKw: 32, weightKg: 150 }),
    ).toBeUndefined();
  });

  it('no calcula el carnet de las que pueden ser triciclos', () => {
    const specs = { displacementCc: 530, powerKw: 32.5, weightKg: 280 };
    const bike = { brand: 'X', model: 'X', yearFrom: 2022, yearTo: 2026 };
    const of = (id: string) =>
      licenceFor({ ...bike, id, fuel: 'gasoline', specs });
    expect(of('piaggio-mp3-530-2022')).toBeUndefined();
    expect(of('kymco-cv3-2025')).toBeUndefined();
    // Las de cuatro ruedas tampoco son motocicletas.
    expect(of('quadro-quadro4-2016')).toBeUndefined();
    expect(of('quadro-qv4-2018')).toBeUndefined();
    expect(of('yamaha-tmax-530-2022')).toBe('A2');
  });

  // Se homologan como motocicletas. Sin carnet, no saldrían al filtrar por el A1 o el del coche.
  it('las Tricity pequeñas tienen carnet, aunque lleven tres ruedas', () => {
    const bike = { brand: 'Yamaha', model: 'x', yearFrom: 2014, yearTo: 2026 };
    const specs = { displacementCc: 125, powerKw: 9, weightKg: 164 };
    const of = (id: string) =>
      licenceFor({ ...bike, id, fuel: 'gasoline', specs });
    expect(of('yamaha-tricity-125-2014')).toBe('A1');
    expect(of('yamaha-tricity-300-2020')).toBeUndefined();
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
