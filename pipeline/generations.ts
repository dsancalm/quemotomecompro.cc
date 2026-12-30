import type { Bike } from '../src/catalog/schema.ts';
import { type Observation, summarize, totalUnits } from './observations.ts';
import { isRestricted, OFF_ROAD } from './plausible.ts';
import { weightedMedian } from './stats.ts';

type Measure = Exclude<
  keyof Observation,
  'brand' | 'model' | 'year' | 'units' | 'electric'
>;

/** Una observación y el registro del que procede. */
export type Row = Observation & { registry?: string };

/** Un modelo durante los años en los que se matriculó con la misma ficha. */
export interface Generation {
  yearFrom: number;
  yearTo: number;
  units: number;
  electric: boolean;
  measures: Partial<Record<Measure, number>>;
}

/** Cambio mínimo que indica una moto nueva y no una diferencia de redondeo o de fuente. */
const CHANGE: Partial<Record<Measure, number>> = {
  displacementCc: 0.015,
  powerKw: 0.05,
  weightKg: 0.05,
  wheelbaseMm: 0.02,
};

/**
 * Rediseños que los registros no permiten distinguir. La Ninja H2 pasó de 200 a 231 CV y más de la
 * mitad se anotaron con la potencia anterior. En las otras dos cambió la altura del asiento. La
 * Z900 pasó de 820 a 830 mm: https://global.kawasaki.com/news_241031-2e.pdf. La Tracer 9 GT, de 820 a 845:
 * https://cdn2.yamaha-motor.eu/prod/product-assets/2025/MT09ATRDX/Factsheets/2025-MT09ATRDX_en.pdf
 * Cada moto nueva necesita en `errata.ts` los datos que heredaría de la anterior. La Z900 no, porque
 * es ocho años posterior a su ficha de Wikipedia (`MAX_YEARS_LATER`).
 */
export const RESTYLED: Record<string, number> = {
  'Kawasaki Ninja H2': 2019,
  'Kawasaki Z900': 2025,
  'Yamaha Tracer 9 GT': 2025,
};

/** Si dos cilindradas difieren menos de este valor, se trata de la misma moto o de su evolución. */
const SAME_ENGINE = 0.08;
const RESIDUAL = 0.02;
const MAX_GAP = 3;
/**
 * Tras un hueco, si hay menos unidades que estas, se trata de motos antiguas que se vuelven a
 * matricular.
 */
const RELAUNCH_UNITS = 30;
/**
 * Por debajo de este número, las unidades sueltas de años anteriores no se consideran la moto
 * antigua de las que llegan después.
 */
const FIRST_SERIES_UNITS = 10;
/**
 * «1246» en una moto de 125 se debe a una coma perdida. Una cilindrada cuatro veces mayor no es
 * otra versión.
 */
const OTHER_SCALE = 3;
/** Con menos unidades, la mediana de un año no permite distinguir un cambio de una errata. */
const RELIABLE_UNITS = 5;

const differs = (a: number, b: number, tolerance: number) =>
  Math.abs(a - b) > Math.min(a, b) * tolerance;

export const sameEngine = (a?: number, b?: number) =>
  !a || !b || !differs(a, b, SAME_ENGINE);

/** Incluye también la cilindrada, que es fija en cada fila. */
const measuresOf = (rows: Observation[]): Generation['measures'] => {
  const displacementCc = weightedMedian(
    rows.map((row) => [row.displacementCc ?? 0, row.units]),
  );
  return { ...(displacementCc && { displacementCc }), ...summarize(rows) };
};

/** Medidas que cambian con el año, por la subida de las tarifas o por una norma nueva. */
const DATED = ['priceEur', 'co2GKm', 'topSpeedKmh'] as const;
/**
 * Con menos unidades, el dato no es fiable. La Niken se vendía a 17.298 € en 2021, pero de sus dos
 * últimos años solo constan siete unidades, y cuatro figuran mucho más baratas.
 */
const LATEST = { years: 2, units: 10 };
const SAME_SPEED = 0.02;

/**
 * Una moto pasa años a la venta con la misma ficha técnica, pero su precio y su CO2 son los de los
 * dos últimos años en que constan. Si suman pocas unidades, se añaden años anteriores.
 */
const latestOf = (rows: Observation[]): Generation['measures'] =>
  Object.assign(
    {},
    ...DATED.map((name) => {
      const known = rows.filter((row) => row[name]);
      const since = (year: number) => known.filter((row) => row.year >= year);
      const years = [...new Set(known.map(({ year }) => year))].sort(
        (a, b) => b - a,
      );
      const first = years.find(
        (year, i) =>
          i + 1 >= LATEST.years && totalUnits(since(year)) >= LATEST.units,
      );
      const value = summarize(first ? since(first) : [])[name];
      // La velocidad no sube con los años como el precio. Si los dos últimos no coinciden, uno de
      // ellos es una errata.
      const isErratic =
        name === 'topSpeedKmh' &&
        years.slice(0, LATEST.years).some((year) => {
          const own = summarize(known.filter((row) => row.year === year));
          return differs(own[name] ?? 0, value ?? 0, SAME_SPEED);
        });
      return value && !isErratic && { [name]: value };
    }),
  );

/**
 * Separa los motores distintos que se vendieron con el mismo nombre, como una scooter de 125 y otra
 * de 300.
 */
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
 * Un año o una generación con muy pocas unidades corresponden a restos de almacén o a
 * importaciones sueltas. Cada registro se examina también por separado, porque el
 * español empieza en 2014 y es mucho mayor que el neerlandés, que ya incluía la moto
 * con anterioridad.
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

/** La potencia homologada de una enduro depende de cómo se limite y no indica un cambio de moto. */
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
  restyledIn?: number,
): boolean {
  const [year] = next;
  const last = current.at(-1);
  if (!year || !last) return false;
  if (year.year === restyledIn) return true;
  if (year.year - last.year > MAX_GAP) return true;
  if (totalUnits(year.rows) < RELIABLE_UNITS) return false;
  const all = current.map(({ rows }) => rows);
  // Se compara también con los valores anteriores del mismo registro, porque cada uno redondea a su
  // manera.
  const largest = year.rows.toSorted((a, b) => b.units - a.units)[0]?.registry;
  const own = all
    .map((rows) => rows.filter(({ registry }) => registry === largest))
    .filter((rows) => rows.length);
  return [all, own].some((years) => {
    // Se compara con los primeros años para detectar también una suma de cambios pequeños.
    const before = comparable(years.slice(0, 3).flat(), category);
    // Se compara con dos años seguidos, porque en el primero se mezclan las unidades nuevas y las
    // que quedan de la versión anterior.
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
  restyledIn?: number,
): Generation[] {
  return splitByEngine(rows).flatMap((engine) => {
    const years = commonYears(engine);
    const segments: Year[][] = [];
    years.forEach((year, i) => {
      const current = segments.at(-1);
      if (!current || isNewModel(current, years.slice(i), category, restyledIn))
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
        measures: { ...measuresOf(rows), ...latestOf(rows) },
      };
    });
  });
}
