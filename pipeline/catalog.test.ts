import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bike } from '../src/catalog/schema.ts';
import { readCatalog } from '../src/catalog/store.ts';
import { keepData, keepPublished, writeCatalog } from './catalog.ts';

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

  // Sin esta comprobación, unir dos generaciones dejaba la portada sin su moto y detenía la
  // actualización.
  it('al unir dos generaciones queda la dirección que la web cita a mano', () => {
    const [early, late] = [
      { ...recent, yearTo: 2016 },
      { ...recent, id: 'honda-b-2017', yearFrom: 2017 },
    ];
    expect(
      keepPublished([recent], [early, late], { pinned: [late.id] }),
    ).toEqual([{ ...recent, id: late.id }]);
  });

  it('una dirección citada cuyo primer año se mueve no le quita la suya a la generación vecina', () => {
    const [early, late] = [
      { ...recent, yearTo: 2017 },
      { ...recent, id: 'honda-b-2017', yearFrom: 2017 },
    ];
    const moved = { ...late, id: 'honda-b-2018', yearFrom: 2018 };
    expect(
      keepPublished([early, moved], [early, late], { pinned: [late.id] }),
    ).toEqual([early, { ...moved, id: late.id }]);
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

  it('avisa de la dirección que se pierde al unir dos generaciones', () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    const late = { ...recent, id: 'honda-b-2017', yearFrom: 2017 };
    keepPublished([recent], [recent, late]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(late.id));
    warn.mockRestore();
  });

  it('una dirección no pasa al motor de otra aunque los datos cambien su id', () => {
    const small = { ...recent, specs: { displacementCc: 1746 } };
    const big = {
      ...recent,
      id: 'honda-b-2015-1868cc',
      specs: { displacementCc: 1868 },
    };
    const swapped = [
      { ...big, id: small.id },
      { ...small, id: 'honda-b-2015-1746cc' },
    ];
    const kept = keepPublished(swapped, [small, big]);
    expect(kept.find(({ id }) => id === small.id)?.specs.displacementCc).toBe(
      1746,
    );
  });
});

describe('keepData', () => {
  const source = (name: string) => ({
    name,
    url: `https://example.org/${name}`,
    license: 'CC-BY-4.0',
  });
  const now = {
    ...recent,
    specs: { weightKg: 190 },
    sources: [source('dgt')],
  };

  it('conserva el dato que una fuente deja de dar, con su cita', () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    const before = {
      ...now,
      specs: { weightKg: 200, seatHeightMm: 800 },
      sources: [source('dgt'), source('wikipedia')],
    };
    expect(keepData(now, before)).toMatchObject({
      specs: { weightKg: 190, seatHeightMm: 800 },
      sources: [source('dgt'), source('wikipedia')],
    });
    warn.mockRestore();
  });

  it('no repone un dato que contradice a los nuevos', () => {
    const before = { ...now, specs: { weightKg: 220, dryWeightKg: 200 } };
    expect(keepData(now, before)).toBe(now);
  });

  it('no arrastra citas si no falta ningún dato', () => {
    expect(keepData(now, { ...now, sources: [source('vieja')] })).toBe(now);
    expect(keepData(now, undefined)).toBe(now);
  });
});
