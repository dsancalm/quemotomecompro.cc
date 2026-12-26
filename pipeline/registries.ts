import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { writeText } from './files.ts';
import {
  aggregate,
  FIRST_YEAR,
  fromTsv,
  toTsv,
  totalUnits,
  type Vehicle,
} from './observations.ts';
import * as dgt from './sources/dgt.ts';
import * as rdw from './sources/rdw.ts';

interface Options {
  dir: string;
  currentYear: number;
  /** Años que se piden aunque ya estén descargados, y que pueden perder motos si vienen enteros. */
  force?: number[];
}

const DGT_ATTEMPTS = 6;
const DGT_PAUSE_MS = 10_000;

/** La DGT responde 404 a ratos a un mes que sí existe, y enlaza alguno que no. */
async function fetchDgtMonth(month: dgt.Month): Promise<Vehicle[] | undefined> {
  for (let attempt = 1; attempt <= DGT_ATTEMPTS; attempt++) {
    try {
      return await dgt.fetchMonth(month);
    } catch (error) {
      if ((error as Error).cause !== 404) throw error;
      if (attempt < DGT_ATTEMPTS)
        await new Promise((resolve) => setTimeout(resolve, DGT_PAUSE_MS));
    }
  }
  console.warn(`Falta ${month.url}`);
  return undefined;
}

interface Year {
  vehicles: Vehicle[];
  complete: boolean;
}

async function fetchDgtYear(months: dgt.Month[]): Promise<Year> {
  const year: Year = { vehicles: [], complete: true };
  for (const month of months) {
    const vehicles = await fetchDgtMonth(month);
    // Un mes trae más motos que argumentos admite `push`.
    if (vehicles) year.vehicles = year.vehicles.concat(vehicles);
    else year.complete = false;
  }
  return year;
}

const savedUnits = (path: string) =>
  existsSync(path) ? totalUnits(fromTsv(readFileSync(path, 'utf8'))) : 0;

/**
 * Guarda las matriculaciones de cada año, ya agregadas. Un año está cerrado si se
 * pidió al terminar, junto con el siguiente: no se vuelve a pedir ni se toca.
 */
export async function updateRegistries({
  dir,
  currentYear,
  force = [],
}: Options): Promise<void> {
  const save = async (
    source: string,
    year: number,
    fetchYear: () => Promise<Year>,
  ) => {
    const pathOf = (year: number) => `${dir}/${source}/${year}.tsv`;
    const path = pathOf(year);
    const closed =
      year < currentYear - 1 &&
      existsSync(path) &&
      existsSync(pathOf(year + 1));
    const forced = force.includes(year);
    if (closed && !forced) return;
    const { vehicles, complete } = await fetchYear();
    const observations = aggregate(vehicles);
    const units = totalUnits(observations);
    const canShrink = forced && complete;
    if (!units || (units < savedUnits(path) && !canShrink)) {
      console.warn(`${path} se queda como estaba: la fuente trae menos motos`);
      return;
    }
    mkdirSync(`${dir}/${source}`, { recursive: true });
    writeText(path, toTsv(observations));
    console.log(`${path}: ${observations.length} filas`);
  };

  const updateDgt = async () => {
    const months = Map.groupBy(await dgt.listMonths(), ({ year }) => year);
    for (const [year, list] of [...months].sort(([a], [b]) => a - b))
      await save('dgt', year, () => fetchDgtYear(list));
  };
  const updateRdw = async () => {
    for (let year = FIRST_YEAR; year <= currentYear; year++)
      await save('rdw', year, async () => ({
        vehicles: await rdw.fetchYear(year),
        complete: true,
      }));
  };
  // Que uno falle no deja al otro a medias.
  const results = await Promise.allSettled([updateDgt(), updateRdw()]);
  const errors = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (errors.length)
    throw new Error(errors.map(({ message }) => message).join('; '));
}
