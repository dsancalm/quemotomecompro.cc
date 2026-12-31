import { expect, it } from 'vitest';
import type { Bike } from '~/catalog/schema';
import { sagaOf } from './saga';

const version = (yearFrom: number, yearTo: number, specs: Bike['specs']) =>
  ({ yearFrom, yearTo, specs }) as Bike;
const changes = (...versions: Bike[]) =>
  sagaOf(versions).rows.map(({ cells }) => cells.map(({ change }) => change));

// La potencia se guarda en kW: restando los kW, la cuenta no saldría con los CV que se ven.
it('dice cuánto cambió cada cifra respecto a la generación anterior', () => {
  expect(
    changes(
      version(2014, 2017, { powerKw: 55, weightKg: 182, displacementCc: 689 }),
      version(2018, 2020, { powerKw: 54, weightKg: 183, displacementCc: 689 }),
    ),
  ).toEqual([
    ['', ''],
    ['−2', '+1'],
  ]);
});

// La Zip se vendió a la vez con 49 y con 176 cc, y «+17 CV» parecería una mejora.
it('de las versiones que no se suceden da las cifras, sin diferencias', () => {
  const small = { powerKw: 3, displacementCc: 49 };
  const large = { powerKw: 15, displacementCc: 176 };
  for (const [versions, name] of [
    [
      [version(1997, 2000, small), version(2001, 2006, large)],
      'otra cilindrada',
    ],
    [
      [
        version(1997, 2001, small),
        version(1997, 2000, { ...small, powerKw: 2 }),
      ],
      'a la vez',
    ],
    [
      [
        version(1997, 2006, small),
        version(2001, 2006, { ...small, powerKw: 2 }),
      ],
      'años juntas',
    ],
  ] as const) {
    const saga = sagaOf([...versions]);
    expect(saga.isMixed, name).toBe(true);
    expect(saga.keys, name).toContain('powerKw');
    expect(
      changes(...versions)
        .flat()
        .join(''),
      name,
    ).toBe('');
  }
});
