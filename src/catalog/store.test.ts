import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Bike, bikeSchema } from './schema';
import { chunkPath, readCatalog, toIndexed } from './store';

const bike: Bike = {
  id: 'husqvarna-svartpilen-401-2018',
  brand: 'Husqvarna',
  model: 'Svartpilen 401',
  yearFrom: 2018,
  yearTo: 2023,
  fuel: 'gasoline',
  specs: { displacementCc: 373 },
  sources: [
    { name: 'Fuente', url: 'https://example.org/', license: 'CC0-1.0' },
  ],
};
const photo = {
  file: 'svartpilen.webp',
  author: 'Autora',
  license: 'CC-BY-SA-4.0',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:X.jpg',
};

function catalogDir(chunks: Record<string, unknown>) {
  const dir = mkdtempSync(join(tmpdir(), 'catalog-'));
  for (const [path, content] of Object.entries(chunks)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), JSON.stringify(content));
  }
  return dir;
}

describe('chunkPath', () => {
  it('reparte por marca y década con nombres válidos en cualquier sistema', () => {
    expect(chunkPath(bike)).toBe('husqvarna/2010.json');
    expect(
      chunkPath({ ...bike, brand: 'Škoda & Hijos (ES)', yearFrom: 1989 }),
    ).toBe('skoda-hijos-es/1980.json');
  });
});

describe('readCatalog', () => {
  it('une todos los trozos', () => {
    const older = { ...bike, id: 'husqvarna-te-610-1998', yearFrom: 1998 };
    const dir = catalogDir({
      'husqvarna/2010.json': [bike],
      'husqvarna/1990.json': [older],
    });
    expect(readCatalog(dir)).toEqual([older, bike]);
  });

  it('rechaza una moto en el trozo equivocado, que se duplicaría al actualizar', () => {
    const dir = catalogDir({ 'husqvarna/2000.json': [bike] });
    expect(() => readCatalog(dir)).toThrow('husqvarna/2010.json');
  });

  it('rechaza un trozo suelto fuera de la carpeta de su marca', () => {
    const dir = catalogDir({ 'husqvarna.json': [bike] });
    expect(() => readCatalog(dir)).toThrow('husqvarna/2010.json');
  });

  it('rechaza ids repetidos, que compartirían página', () => {
    const dir = catalogDir({ 'husqvarna/2010.json': [bike, bike] });
    expect(() => readCatalog(dir)).toThrow('Id repetido');
  });

  it.each([
    [
      'una foto que no se puede adaptar',
      { photo: { ...photo, license: 'CC-BY-NC-4.0' } },
    ],
    ['una moto sin fuente', { sources: [] }],
    [
      'datos que no se pueden reutilizar',
      {
        sources: [
          {
            name: 'Fuente',
            url: 'https://example.org/',
            license: 'Todos los derechos reservados',
          },
        ],
      },
    ],
    ['una moto anterior a 1990', { yearFrom: 1980, yearTo: 1989 }],
    ['años invertidos', { yearFrom: 2020, yearTo: 2019 }],
    [
      'un enlace que ejecuta código',
      { photo: { ...photo, sourceUrl: 'javascript:alert(1)' } },
    ],
    ['una altura de asiento en centímetros', { specs: { seatHeightMm: 82 } }],
    ['una eléctrica con cilindrada', { fuel: 'electric' }],
    [
      'una eléctrica con cilindros',
      { fuel: 'electric', specs: { cylinders: 4 } },
    ],
    [
      'más peso en seco que lleno',
      { specs: { weightKg: 200, dryWeightKg: 250 } },
    ],
    ['un monocilíndrico en V', { specs: { cylinders: 1, engineLayout: 'v' } }],
    ['una batalla en centímetros', { specs: { wheelbaseMm: 141 } }],
  ])('rechaza %s', (_, change) => {
    const valid = { ...bike, photo };
    expect(bikeSchema.safeParse(valid).success).toBe(true);
    expect(bikeSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });

  it('acepta una eléctrica, que no tiene cilindrada', () => {
    const electric = { ...bike, fuel: 'electric', specs: { rangeKm: 172 } };
    expect(bikeSchema.safeParse(electric).success).toBe(true);
  });

  it('el catálogo publicado es válido y cada trozo cabe en GitHub', () => {
    const bikes = readCatalog();
    expect(bikes.length).toBeGreaterThan(0);
    for (const path of new Set(bikes.map(chunkPath)))
      expect(statSync(join('catalog/bikes', path)).size).toBeLessThan(5e6);
    for (const { photo } of bikes)
      if (photo)
        expect(existsSync(join('public/photos', photo.file))).toBe(true);
  });
});

describe('toIndexed', () => {
  it('quita lo que la búsqueda no usa para que el navegador descargue menos', () => {
    const indexed = toIndexed({ ...bike, photo });
    expect(indexed).not.toHaveProperty('sources');
    expect(indexed.photo).toEqual({
      file: 'svartpilen.webp',
      author: 'Autora',
      license: 'CC-BY-SA-4.0',
    });
    expect(toIndexed(bike)).not.toHaveProperty('photo');
  });

  it('marca la foto que sirve a varias fichas, para avisar junto a ella', () => {
    expect(toIndexed({ ...bike, photo }, true).photo?.isShared).toBe(true);
  });
});
