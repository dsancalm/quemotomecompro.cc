import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Bike } from '../src/catalog/schema.ts';
import { readCatalog } from '../src/catalog/store.ts';
import { keepPublished, writeCatalog } from './catalog.ts';

const bike = (id: string, yearFrom: number): Bike => ({
  id,
  brand: 'Honda',
  model: id,
  yearFrom,
  yearTo: 2020,
  fuel: 'gasoline',
  specs: {},
  sources: [
    { name: 'RDW', url: 'https://opendata.rdw.nl/', license: 'PDM-1.0' },
  ],
});
const old = bike('honda-a-1995', 1995);
const recent = bike('honda-b-2015', 2015);

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'catalog-'));
});

describe('writeCatalog', () => {
  it('escribe trozos que la web puede leer', () => {
    writeCatalog([recent, old], dir);
    expect(readCatalog(dir)).toEqual([old, recent]);
  });

  it('añadir una moto no cambia los trozos de las demás', () => {
    writeCatalog([old], dir);
    const before = readFileSync(join(dir, 'honda/1990.json'), 'utf8');
    writeCatalog([recent, old], dir);
    expect(readFileSync(join(dir, 'honda/1990.json'), 'utf8')).toBe(before);
  });

  it('borra el fichero que se queda sin motos', () => {
    writeCatalog([old, recent], dir);
    writeCatalog([recent], dir);
    expect(readCatalog(dir)).toEqual([recent]);
    expect(existsSync(join(dir, 'honda/1990.json'))).toBe(false);
  });
});

describe('keepPublished', () => {
  it('conserva una moto que ya no sale en ninguna fuente', () => {
    expect(keepPublished([recent], [old, recent])).toEqual([recent, old]);
  });

  it('mantiene la dirección de una moto cuyo primer año cambia', () => {
    const moved = { ...recent, id: 'honda-b-2014', yearFrom: 2014 };
    expect(keepPublished([moved], [recent])).toEqual([
      { ...moved, id: recent.id },
    ]);
  });

  it('una generación nueva no se queda con la dirección de la anterior', () => {
    const next = {
      ...recent,
      id: 'honda-b-2021',
      yearFrom: 2021,
      yearTo: 2026,
    };
    expect(keepPublished([recent, next], [recent])).toEqual([recent, next]);
  });

  it('no cambia la dirección entre dos motores del mismo modelo y año', () => {
    const [small, big] = [300, 500].map((displacementCc) => ({
      ...recent,
      id: `honda-b-2015-${displacementCc}cc`,
      specs: { displacementCc },
    })) as [Bike, Bike];
    const swapped = [
      { ...small, id: 'honda-b-2015' },
      { ...big, id: 'honda-b-2015-2' },
    ];
    const kept = keepPublished(swapped, [big, small]);
    expect(kept.map(({ id, specs }) => [id, specs.displacementCc])).toEqual(
      expect.arrayContaining([
        [small.id, 300],
        [big.id, 500],
      ]),
    );
  });

  it('reconoce la moto aunque cambie la grafía de su modelo', () => {
    const renamed = { ...recent, id: 'otro', model: 'Honda-B 2015' };
    expect(keepPublished([renamed], [recent])[0]?.id).toBe(recent.id);
  });

  it('no deja duplicada una generación que los datos nuevos unen a otra', () => {
    const [early, late] = [
      { ...recent, yearTo: 2016 },
      { ...recent, id: 'honda-b-2017', yearFrom: 2017 },
    ];
    expect(keepPublished([recent], [late, early])).toEqual([recent]);
  });

  it('una regla nueva renombra la moto sin cambiar su dirección', () => {
    const before = { ...recent, id: 'honda-ww125a-2015', model: 'WW125A' };
    const after = { ...recent, id: 'honda-pcx125-2015', model: 'PCX125' };
    expect(keepPublished([after], [before])).toEqual([
      { ...after, id: before.id },
    ]);
  });

  it('al permitir retiradas quita solo lo que ya no sale', () => {
    const moved = { ...recent, id: 'honda-b-2014', yearFrom: 2014 };
    const kept = keepPublished([moved], [old, recent], { allowRemovals: true });
    expect(kept).toEqual([{ ...moved, id: recent.id }]);
  });
});
