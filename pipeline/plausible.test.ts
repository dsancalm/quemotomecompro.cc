import { describe, expect, it } from 'vitest';
import type { Observation } from './observations.ts';
import { dropNetPrices, dropRowTypos, plausible } from './plausible.ts';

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

  it('quita la distancia entre ejes que ni una Monkey tiene', () => {
    const wheelbaseOf = (wheelbaseMm: number) =>
      dropRowTypos(row({ displacementCc: 599, wheelbaseMm })).wheelbaseMm;
    expect(wheelbaseOf(500)).toBeUndefined();
    expect(wheelbaseOf(900)).toBe(900);
  });

  it('no publica un precio de Kawasaki de cuando unos iban sin impuestos', () => {
    const priceOf = (extra: Partial<Observation>) =>
      dropRowTypos(
        row({ brand: 'KAWASAKI', year: 2014, priceEur: 7122, ...extra }),
      ).priceEur;
    expect(priceOf({})).toBeUndefined();
    expect(priceOf({ year: 2017 })).toBe(7122);
    expect(priceOf({ brand: 'YAMAHA' })).toBe(7122);
  });

  // La Voge DS625X costaba 8799 € y figura en 2026 a 5990, sin el IVA ni el BPM.
  it.each([
    ['VOGE', 2026, 2025],
    ['SYM', 2025, 2013],
    ['PEUGEOT MOTOCYCLES', 2018, 2013],
  ])(
    'no publica el precio de una %s de %d, que no se sabe si lleva impuestos',
    (brand, year, reliable) => {
      const priceOf = (y: number) =>
        dropRowTypos(row({ brand, year: y, priceEur: 5990 })).priceEur;
      expect(priceOf(year)).toBeUndefined();
      expect(priceOf(reliable)).toBe(5990);
    },
  );

  // La R 1150 R de 2004 figura a 1784 €, y ese año decidía el precio de la moto.
  it('quita el precio que no puede ser el de una moto de esa cilindrada', () => {
    const priceOf = (priceEur: number) =>
      dropRowTypos(row({ displacementCc: 1130, priceEur })).priceEur;
    expect(priceOf(1784)).toBeUndefined();
    expect(priceOf(12596)).toBe(12596);
  });

  it('no publica como kW los 15 CV de una 125 con límite A1', () => {
    const clean = dropRowTypos(row({ displacementCc: 125, powerKw: 15 }));
    expect(clean).not.toHaveProperty('powerKw');
  });
});

describe('dropNetPrices', () => {
  const pricesOf = (...prices: [number, number, number?][]) =>
    dropNetPrices(
      prices.map(([year, priceEur, displacementCc = 278]) =>
        row({ year, priceEur, displacementCc }),
      ),
    ).map(({ priceEur }) => priceEur);

  it('quita el precio de un año que es el de otro anterior sin el IVA', () => {
    expect(pricesOf([2025, 5093], [2026, 4209])).toEqual([5093, undefined]);
  });

  it('conserva una rebaja, aunque se parezca al IVA', () => {
    // La KTM 390 Adventure bajó de verdad de 7900 a 6599 €.
    expect(pricesOf([2022, 7900], [2024, 6599])).toEqual([7900, 6599]);
  });

  it('conserva un precio al que años después sigue otro un 21 % más alto', () => {
    expect(pricesOf([2020, 5000], [2024, 6050])).toEqual([5000, 6050]);
  });

  it('no compara una moto con otra de distinta cilindrada', () => {
    expect(pricesOf([2025, 5093, 278], [2026, 4209, 125])).toEqual([
      5093, 4209,
    ]);
  });
});

describe('plausible', () => {
  it('no da por buena la potencia limitada con la que se homologa una enduro', () => {
    const specs = { displacementCc: 450, powerKw: 20 };
    expect(plausible(specs, false, 'enduro')).toEqual({ displacementCc: 450 });
    expect(plausible(specs, false, 'custom')).toEqual(specs);
  });

  it('conserva la de una trail de calle, que da pocos kW por centímetro', () => {
    const specs = { displacementCc: 644, powerKw: 29 };
    expect(plausible(specs, false, 'enduro')).toEqual(specs);
  });

  it('quita el peso de una enduro con el conductor encima', () => {
    const specs = { displacementCc: 125, weightKg: 190 };
    expect(plausible(specs, false, 'enduro')).toEqual({ displacementCc: 125 });
    expect(plausible(specs, false, 'scooter')).toEqual(specs);
    const big = { displacementCc: 449, weightKg: 205 };
    expect(plausible(big, false, 'enduro')).not.toHaveProperty('weightKg');
    // Una 450 de rally pesa realmente 170 kg.
    const rally = { displacementCc: 449, weightKg: 170 };
    expect(plausible(rally, false, 'enduro')).toEqual(rally);
  });

  it('quita la velocidad que no cuadra con la potencia', () => {
    const speedOf = (
      topSpeedKmh: number,
      powerKw: number,
      category: 'custom' | 'sport',
    ) => plausible({ topSpeedKmh, powerKw }, false, category).topSpeedKmh;
    expect(speedOf(180, 33, 'custom')).toBeUndefined();
    // Una deportiva carenada sí alcanza esa velocidad, porque ofrece menos resistencia al aire.
    expect(speedOf(180, 33, 'sport')).toBe(180);
    expect(speedOf(160, 33, 'custom')).toBe(160);
    // Versión limitada para otro carnet.
    expect(speedOf(80, 21, 'sport')).toBeUndefined();
    // Con 49 cc, el dato erróneo es la potencia y no los 45 km/h.
    const moped = { displacementCc: 49, powerKw: 12, topSpeedKmh: 45 };
    expect(plausible(moped)).toEqual({ displacementCc: 49, topSpeedKmh: 45 });
    // Los 45 km/h son el límite legal y no dependen de la potencia.
    const legal = { displacementCc: 49, powerKw: 3.3, topSpeedKmh: 45 };
    expect(plausible(legal)).toEqual(legal);
  });

  it('no calcula un consumo de ciclomotor para una moto grande', () => {
    const specs = { displacementCc: 599, co2GKm: 44 };
    expect(plausible(specs)).toEqual({ displacementCc: 599 });
    expect(plausible({ displacementCc: 125, co2GKm: 44 })).toHaveProperty(
      'consumptionL100Km',
      1.9,
    );
  });

  it.each([
    ['un peso en seco que no deja sitio al combustible', 'dryWeightKg', 208],
    ['un depósito de ciclomotor en una moto grande', 'tankL', 3],
    ['un par con la coma mal puesta', 'torqueNm', 1000],
    ['un par en kgf·m', 'torqueNm', 9.5],
  ])('descarta %s', (_, name, value) => {
    const specs = {
      displacementCc: 998,
      weightKg: 210,
      dryWeightKg: 190,
      tankL: 17,
      torqueNm: 110,
    };
    expect(plausible(specs)).toEqual(specs);
    expect(plausible({ ...specs, [name]: value })).not.toHaveProperty(name);
  });

  // La Ducati 748 figuraba con 203 kg en orden de marcha y 202 en seco, cuando la gasolina del
  // depósito pesa más que esa diferencia.
  it('descarta el peso en seco igual al lleno aunque no conste el depósito', () => {
    const specs = { displacementCc: 748, weightKg: 203 };
    expect(plausible({ ...specs, dryWeightKg: 202 })).toEqual(specs);
    const light = { ...specs, dryWeightKg: 190 };
    expect(plausible(light)).toEqual(light);
  });
});
