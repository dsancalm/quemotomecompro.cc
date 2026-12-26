import type { Bike } from '../src/catalog/schema.ts';
import { type Observation, summarize, totalUnits } from './observations.ts';
import { isRestricted, OFF_ROAD } from './plausible.ts';
import { weightedMedian } from './stats.ts';

type Measure = Exclude<
  keyof Observation,
  'brand' | 'model' | 'year' | 'units' | 'electric'
>;

/** Una observación y el registro que la trae. */
export type Row = Observation & { registry?: string };

/** Un modelo durante los años en que se matriculó con la misma ficha. */
export interface Generation {
  yearFrom: number;
  yearTo: number;
  units: number;
  electric: boolean;
  measures: Partial<Record<Measure, number>>;
}

/** Cambio mínimo que delata una moto nueva y no el redondeo o la fuente. */
const CHANGE: Partial<Record<Measure, number>> = {
  displacementCc: 0.015,
  powerKw: 0.05,
  weightKg: 0.05,
  wheelbaseMm: 0.02,
};

/** Cilindradas que difieren menos son la misma moto o su evolución. */
const SAME_ENGINE = 0.08;
const RESIDUAL = 0.02;
const MAX_GAP = 3;
/** Tras un hueco, menos unidades son motos viejas que se vuelven a matricular. */
const RELAUNCH_UNITS = 30;
/** Pero una o dos sueltas de años antes no son «la moto vieja» de las que vienen después. */
const FIRST_SERIES_UNITS = 10;
/** «1246» en una de 125 es una coma perdida: cuatro veces más no es otra versión. */
const OTHER_SCALE = 3;
/** Con menos unidades, la mediana de un año no distingue un cambio de una errata. */
const RELIABLE_UNITS = 5;

const differs = (a: number, b: number, tolerance: number) =>
  Math.abs(a - b) > Math.min(a, b) * tolerance;

export const sameEngine = (a?: number, b?: number) =>
  !a || !b || !differs(a, b, SAME_ENGINE);

/** También la cilindrada, que en cada fila es fija. */
const measuresOf = (rows: Observation[]): Generation['measures'] => {
  const displacementCc = weightedMedian(
    rows.map((row) => [row.displacementCc ?? 0, row.units]),
  );
  return { ...(displacementCc && { displacementCc }), ...summarize(rows) };
};

/** Separa motores distintos vendidos con el mismo nombre, como una scooter de 125 y de 300. */
function splitByEngine(rows: Row[]): Row[][] {
  const engines: { cc: number; rows: Row[] }[] = [];
  const unknown: Row[] = [];
  const byUnits = rows.toSorted((a, b) => b.units - a.units);
  for (const row of byUnits) {
    const cc = row.electric ? 0 : row.displacementCc;
    if (cc === undefined) {
      unknown.push(row);
      continue;
    }
    const engine = engines.find((e) => !differs(e.cc, cc, SAME_ENGINE));
    if (engine) engine.rows.push(row);
    else engines.push({ cc, rows: [row] });
  }
  const [main] = engines;
  if (!main) return [unknown];
  const isTypo = (engine: { cc: number; rows: Observation[] }) =>
    differs(engine.cc, main.cc, OTHER_SCALE) &&
    totalUnits(engine.rows) < totalUnits(main.rows) * RESIDUAL;
  main.rows.push(...unknown);
  return engines.filter((engine) => !isTypo(engine)).map(({ rows }) => rows);
}

interface Year {
  year: number;
  rows: Row[];
}

/**
 * Un año o una generación con muy pocas unidades son restos de almacén o
 * importaciones sueltas. Se mira también cada registro por separado: el español
 * empieza en 2014 y es mucho mayor que el neerlandés, que ya la traía de antes.
 */
function residualAmong(groups: Row[][]): (rows: Row[]) => boolean {
  const all = groups.flat();
  const registries = [...new Set(all.map(({ registry }) => registry))];
  const unitsOf = (rows: Row[], registry: string | undefined) =>
    totalUnits(rows.filter((row) => row.registry === registry));
  const isFew = (units: number, most: number) => units <= most * RESIDUAL;
  const most = Math.max(...groups.map(totalUnits));
  const mostIn = registries.map((registry) =>
    Math.max(...groups.map((rows) => unitsOf(rows, registry))),
  );
  return (rows) =>
    isFew(totalUnits(rows), most) &&
    registries.every((registry, i) => {
      const units = unitsOf(rows, registry);
      return units < RELIABLE_UNITS || isFew(units, mostIn[i] ?? 0);
    });
}

function commonYears(rows: Row[]): Year[] {
  const years = [...Map.groupBy(rows, ({ year }) => year)]
    .map(([year, rows]) => ({ year, rows }))
    .sort((a, b) => a.year - b.year);
  const isResidual = residualAmong(years.map(({ rows }) => rows));
  const isCommon = ({ rows }: Year) => !isResidual(rows);
  return years.slice(
    years.findIndex(isCommon),
    years.findLastIndex(isCommon) + 1,
  );
}

/** La potencia homologada de una enduro cambia según cómo se limite, y no con la moto. */
function comparable(
  rows: Row[],
  category: Bike['category'],
): Generation['measures'] {
  const { powerKw = 0, ...measures } = measuresOf(rows);
  const isLimited =
    OFF_ROAD.has(category ?? '') &&
    isRestricted(category, powerKw, measures.displacementCc ?? 0);
  return isLimited ? measures : { ...measures, powerKw };
}

function isNewModel(
  current: Year[],
  next: Year[],
  category: Bike['category'],
): boolean {
  const [year] = next;
  const last = current.at(-1);
  if (!year || !last) return false;
  if (year.year - last.year > MAX_GAP) return true;
  if (totalUnits(year.rows) < RELIABLE_UNITS) return false;
  const all = current.map(({ rows }) => rows);
  // También con lo que decía antes el mismo registro: cada uno redondea a su manera.
  const largest = year.rows.toSorted((a, b) => b.units - a.units)[0]?.registry;
  const own = all
    .map((rows) => rows.filter(({ registry }) => registry === largest))
    .filter((rows) => rows.length);
  return [all, own].some((years) => {
    // Con los primeros años, para que una suma de cambios pequeños también cuente.
    const before = comparable(years.slice(0, 3).flat(), category);
    // Se compara con dos años seguidos: el primero mezcla lo nuevo y lo que queda de lo anterior.
    return next.slice(0, 2).every(({ rows }) => {
      const after = comparable(rows, category);
      return Object.entries(CHANGE).some(([name, tolerance]) => {
        const a = before[name as Measure];
        const b = after[name as Measure];
        return a && b && differs(a, b, tolerance);
      });
    });
  });
}

export function toGenerations(
  rows: Row[],
  category?: Bike['category'],
): Generation[] {
  return splitByEngine(rows).flatMap((engine) => {
    const years = commonYears(engine);
    const segments: Year[][] = [];
    years.forEach((year, i) => {
      const current = segments.at(-1);
      if (!current || isNewModel(current, years.slice(i), category))
        segments.push([year]);
      else current.push(year);
    });
    const rowsOf = segments.map((segment) =>
      segment.flatMap(({ rows }) => rows),
    );
    const isResidual = residualAmong(rowsOf);
    const isMain = ([first]: Year[], i: number) => {
      const before = segments[i - 1]?.at(-1)?.year ?? Infinity;
      const isRelaunch = (first?.year ?? 0) - before > MAX_GAP;
      const rows = rowsOf[i] ?? [];
      if (!isRelaunch) return !isResidual(rows);
      const units = totalUnits(rows);
      const earlier = totalUnits(rowsOf.slice(0, i).flat());
      return (
        units > RELAUNCH_UNITS ||
        (units >= FIRST_SERIES_UNITS && units > earlier)
      );
    };
    return segments.filter(isMain).map((segment) => {
      const rows = segment.flatMap(({ rows }) => rows);
      return {
        yearFrom: segment[0]?.year ?? 0,
        yearTo: segment.at(-1)?.year ?? 0,
        units: totalUnits(rows),
        electric: rows.some(({ electric }) => electric),
        measures: measuresOf(rows),
      };
    });
  });
}
