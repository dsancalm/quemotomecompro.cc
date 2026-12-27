import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../testing.ts';
import { fetchYear } from './rdw.ts';

afterEach(() => void vi.unstubAllGlobals());

const row = {
  kenteken: 'AA01',
  merk: 'HONDA',
  handelsbenaming: 'CB650RA',
  datum_eerste_toelating: '20220409',
  cilinderinhoud: '649',
  aantal_cilinders: '4',
  massa_rijklaar: '203',
  wielbasis: '145',
  catalogusprijs: '9895',
};

describe('fetchYear', () => {
  it('une potencia y consumo por matrícula y no devuelve la matrícula', async () => {
    mockFetch({
      'm9d7-ebf2': () => Response.json([row]),
      '8ys7-d773': () =>
        Response.json([
          {
            kenteken: 'AA01',
            brandstof_omschrijving: 'Benzine',
            nettomaximumvermogen: '70.00',
            brandstofverbruik_gecombineerd: '4.90',
          },
        ]),
    });
    expect(await fetchYear(2022)).toEqual([
      {
        brand: 'HONDA',
        model: 'CB650RA',
        year: 2022,
        displacementCc: 649,
        cylinders: 4,
        powerKw: 70,
        weightKg: 203,
        wheelbaseMm: 1450,
        topSpeedKmh: 0,
        priceEur: 9895,
        consumptionL100Km: 4.9,
      },
    ]);
  });

  it('no toma por máxima la potencia continua de una eléctrica', async () => {
    mockFetch({
      'm9d7-ebf2': () => Response.json([row]),
      '8ys7-d773': () =>
        Response.json([
          {
            kenteken: 'AA01',
            brandstof_omschrijving: 'Elektriciteit',
            nominaal_continu_maximumvermogen: '11.00',
            actieradius: '130',
          },
        ]),
    });
    expect(await fetchYear(2022)).toMatchObject([
      { electric: true, powerKw: 0, rangeKm: 130 },
    ]);
  });

  it('un híbrido, que tiene dos filas, no es una eléctrica', async () => {
    const fuels = [
      { brandstof_omschrijving: 'Benzine', nettomaximumvermogen: '43' },
      { brandstof_omschrijving: 'Elektriciteit', nettomaximumvermogen: '7' },
    ].map((fuel) => ({ ...fuel, kenteken: 'AA01' }));
    for (const order of [fuels, fuels.toReversed()]) {
      mockFetch({
        'm9d7-ebf2': () => Response.json([row]),
        '8ys7-d773': () => Response.json(order),
      });
      const [bike] = await fetchYear(2024);
      expect(bike).toMatchObject({ powerKw: 43 });
      expect(bike).not.toHaveProperty('electric');
    }
  });

  it('conserva una moto sin datos de motor', async () => {
    mockFetch({
      'm9d7-ebf2': () => Response.json([row, { ...row, kenteken: 'AA02' }]),
      '8ys7-d773': () =>
        Response.json([{ kenteken: 'AA02', nettomaximumvermogen: '70' }]),
    });
    expect(await fetchYear(2022)).toMatchObject([
      { powerKw: 0 },
      { powerKw: 70 },
    ]);
  });

  it('falla si la tabla de motores llega vacía, en vez de guardar el año sin potencias', async () => {
    mockFetch({
      'm9d7-ebf2': () => Response.json([row]),
      '8ys7-d773': () => Response.json([]),
    });
    await expect(fetchYear(2022)).rejects.toThrow('no da datos de motor');
  });

  it('falla si el año no cabe en una página, en vez de perder motos en silencio', async () => {
    mockFetch({
      'm9d7-ebf2': () =>
        Response.json(Array.from({ length: 50_000 }, () => row)),
    });
    await expect(fetchYear(2022)).rejects.toThrow('2022 no cabe');
  });
});
