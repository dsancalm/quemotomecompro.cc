import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  aggregate,
  fromTsv,
  readArticles,
  saveArticles,
  toTsv,
} from './observations.ts';
import type { Article } from './sources/wikipedia.ts';

const vehicle = { brand: 'YAMAHA', model: 'MTN690', year: 2021 };

describe('aggregate', () => {
  it('resume las motos iguales y omite lo que ninguna declara', () => {
    expect(
      aggregate([
        {
          ...vehicle,
          displacementCc: 689,
          powerKw: 35,
          weightKg: 184,
          priceEur: 0,
        },
        { ...vehicle, displacementCc: 689, powerKw: 54, weightKg: 184 },
        { ...vehicle, displacementCc: 689, powerKw: 54, weightKg: 0 },
      ]),
    ).toEqual([
      { ...vehicle, units: 3, displacementCc: 689, powerKw: 54, weightKg: 184 },
    ]);
  });

  it('no mezcla cilindradas ni eléctricas bajo la misma denominación', () => {
    const rows = aggregate([
      { ...vehicle, displacementCc: 125 },
      { ...vehicle, displacementCc: 300 },
      { ...vehicle, electric: true },
    ]);
    expect(rows.map(({ units }) => units)).toEqual([1, 1, 1]);
  });

  it('no guarda un bastidor escrito en la casilla del modelo, ni una fila sin marca', () => {
    const rows = aggregate([
      { ...vehicle, model: 'VTMZZ000000001234' },
      { ...vehicle, model: 'VTMZZ00000000123' },
      { ...vehicle, model: 'ZZM600S000123' },
      { ...vehicle, model: 'FLA00000' },
      { ...vehicle, model: 'LZZ00N00J000' },
      { ...vehicle, brand: '' },
      { ...vehicle, model: 'R 1200 GS ADVENTURE' },
    ]);
    expect(rows.map(({ model }) => model)).toEqual(['R 1200 GS ADVENTURE']);
  });
});

describe('TSV', () => {
  it('un tabulador en el nombre no descoloca las columnas', () => {
    const rows = aggregate([{ ...vehicle, model: 'MT\t07' }]);
    expect(fromTsv(toTsv(rows))).toEqual([
      { ...vehicle, model: 'MT 07', units: 1 },
    ]);
  });

  it('se lee igual que se escribió, con los huecos como datos desconocidos', () => {
    const rows = [
      { ...vehicle, units: 2, displacementCc: 689, consumptionL100Km: 4.2 },
      { ...vehicle, model: 'NEO', units: 1, electric: true as const },
    ];
    expect(fromTsv(toTsv(rows))).toEqual(rows);
  });

  it('no depende del orden de llegada, para que el diff solo muestre cambios', () => {
    const a = { ...vehicle, units: 1 };
    const b = { ...vehicle, model: 'XSR', units: 1 };
    expect(toTsv([a, b])).toBe(toTsv([b, a]));
  });
});

describe('saveArticles', () => {
  it('no sustituye Wikipedia por una descarga a la que le falta una edición', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'articles-')), 'a.json');
    const article: Article = {
      language: 'en',
      title: 'X',
      names: [],
      specs: {},
    };
    const spanish: Article = { ...article, language: 'es' };
    // En el total no se aprecia, por lo que la edición pequeña se mide aparte.
    const english = Array.from({ length: 50 }, () => article);
    saveArticles([...english, spanish], path);
    expect(() => saveArticles(english, path)).toThrow('(es) trae 0');
    expect(readArticles(path)).toHaveLength(51);
    // Tampoco se acepta una edición a la que le falta más de una de cada diez.
    const most = (length: number) => [...english.slice(0, length), spanish];
    expect(() => saveArticles(most(44), path)).toThrow('(en) trae 44');
    expect(() => saveArticles(most(45), path)).not.toThrow();
  });
});
