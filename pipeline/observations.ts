import { existsSync, globSync, readFileSync } from 'node:fs';
import { writeText } from './files.ts';
import type { Article } from './sources/wikipedia.ts';
import { unlimitedPower, weightedMedian } from './stats.ts';

const MEASURES = [
  'cylinders',
  'powerKw',
  'weightKg',
  'wheelbaseMm',
  'topSpeedKmh',
  'co2GKm',
  'consumptionL100Km',
  'rangeKm',
  'priceEur',
] as const;
type Measures = Partial<Record<(typeof MEASURES)[number], number>>;

/** Una moto matriculada, sin matrícula, bastidor ni domicilio. */
export interface Vehicle extends Measures {
  brand: string;
  model: string;
  year: number;
  displacementCc?: number;
  electric?: true;
}

/** Datos que un registro oficial recoge de un modelo en un año. */
export interface Observation extends Vehicle {
  units: number;
}

/**
 * Algunas matriculaciones incluyen el bastidor en la casilla del modelo, lo que identifica a una
 * moto concreta. Ocurre también en las de homologación individual, como «FLA12345».
 */
const FRAME_NUMBER =
  /\b[A-HJ-NPR-Z0-9]{11,13}\d{4}\b|\b[A-Z]{2}[A-Z0-9]*\d{6}\b|[- ]\d{6,}\b|\bFLA\d{5}\b|\b[A-Z]{3} ?\d\d[A-Z]\d\d[A-Z]\d{3}\b/i;

export function aggregate(vehicles: Vehicle[]): Observation[] {
  const anonymous = vehicles
    .filter(
      ({ brand, model }) => brand && !FRAME_NUMBER.test(`${brand} ${model}`),
    )
    // Un tabulador en el nombre descolocaría las columnas del fichero.
    .map((vehicle) => ({
      ...vehicle,
      brand: vehicle.brand.replace(/\s+/g, ' '),
      model: vehicle.model.replace(/\s+/g, ' '),
    }));
  const groups = Map.groupBy(anonymous, (v) =>
    [v.brand, v.model, v.year, v.displacementCc, v.electric].join('\t'),
  );
  return [...groups.values()].map((group) => {
    const { brand, model, year, displacementCc, electric } =
      group[0] as Vehicle;
    return {
      brand,
      model,
      year,
      units: group.length,
      ...(displacementCc && { displacementCc }),
      ...(electric && { electric }),
      ...summarize(group),
    };
  });
}

/** Valor representativo de cada medida, ponderado por unidades si las filas ya están agregadas. */
export function summarize(rows: (Vehicle & { units?: number })[]): Measures {
  return Object.fromEntries(
    MEASURES.flatMap((name) => {
      const values = rows.flatMap((row): [number, number][] => {
        const value = row[name];
        return value ? [[value, row.units ?? 1]] : [];
      });
      const value = (name === 'powerKw' ? unlimitedPower : weightedMedian)(
        values,
      );
      return value === undefined ? [] : [[name, value]];
    }),
  );
}

export const totalUnits = (rows: Observation[]) =>
  rows.reduce((sum, { units }) => sum + units, 0);

const COLUMNS = [
  'brand',
  'model',
  'year',
  'units',
  'displacementCc',
  'electric',
  ...MEASURES,
] as const satisfies (keyof Observation)[];
const TEXT = new Set<string>(['brand', 'model']);

/**
 * Se utiliza TSV en lugar de JSON porque ocupa la cuarta parte y el diff de cada actualización es
 * legible.
 */
export function toTsv(observations: Observation[]): string {
  const rows = observations.map((row) =>
    COLUMNS.map((column) => {
      const value = row[column];
      return value === true ? 1 : (value ?? '');
    }).join('\t'),
  );
  return `${[COLUMNS.join('\t'), ...rows.sort()].join('\n')}\n`;
}

export function fromTsv(tsv: string): Observation[] {
  const [header = '', ...rows] = tsv.trimEnd().split('\n');
  const columns = header.split('\t');
  return rows.map((row) => {
    const cells = row.split('\t');
    const entries = columns.map((column, i) => {
      if (column === 'electric') return [column, true];
      return [column, TEXT.has(column) ? cells[i] : Number(cells[i])];
    });
    return Object.fromEntries(entries.filter((_, i) => cells[i]));
  });
}

/** El catálogo abarca desde 1990 hasta hoy y crece con cada actualización. */
export const FIRST_YEAR = 1990;
export const LAST_YEAR = new Date().getFullYear();

export const OBSERVATIONS_DIR = 'catalog/observations';
const ARTICLES_FILE = `${OBSERVATIONS_DIR}/wikipedia.json`;

/** La DGT ofrece ficheros de un año entero y de un mes suelto, que se suman. */
export function readObservations(
  source = '*',
  dir = OBSERVATIONS_DIR,
): Observation[] {
  return globSync(`${dir}/${source}/*.tsv`)
    .sort()
    .flatMap((path) => fromTsv(readFileSync(path, 'utf8')));
}

export const readArticles = (path = ARTICLES_FILE): Article[] =>
  existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];

/** Si hay muchas menos fichas que antes, ha cambiado la plantilla y no las motos. */
const MIN_KEPT = 0.9;

export function saveArticles(articles: Article[], path = ARTICLES_FILE): void {
  const saved = Map.groupBy(readArticles(path), ({ language }) => language);
  for (const [language, { length }] of saved) {
    const now = articles.filter((article) => article.language === language);
    if (now.length < length * MIN_KEPT)
      throw new Error(
        `Wikipedia (${language}) trae ${now.length} fichas y había ${length}`,
      );
  }
  const lines = articles.map((article) => JSON.stringify(article));
  writeText(path, `[\n${lines.join(',\n')}\n]\n`);
}
