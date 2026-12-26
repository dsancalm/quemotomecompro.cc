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
  /** Años que se piden aunque ya estén descargados, y que pueden perder motos. */
  force?: number[];
}

const DGT_ATTEMPTS = 6;
const DGT_PAUSE_MS = 10_000;

/** La DGT responde 404 a ratos a un mes que sí existe, y enlaza alguno que no. */
async function fetchDgtMonth(month: dgt.Month): Promise<Vehicle[]> {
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
  return [];
}

async function fetchDgtYear(months: dgt.Month[]): Promise<Vehicle[]> {
  const vehicles: Vehicle[] = [];
  for (const month of months) vehicles.push(...(await fetchDgtMonth(month)));
  return vehicles;
}

const savedUnits = (path: string) =>
  existsSync(path) ? totalUnits(fromTsv(readFileSync(path, 'utf8'))) : 0;

/**
 * Guarda las matriculaciones de cada año, ya agregadas. Un año cerrado no
 * cambia: si su fichero existe, no se vuelve a pedir ni se toca.
 */
export async function updateRegistries({
  dir,
  currentYear,
  force = [],
}: Options): Promise<void> {
  const save = async (
    source: string,
    year: number,
    fetchVehicles: () => Promise<Vehicle[]>,
  ) => {
    const path = `${dir}/${source}/${year}.tsv`;
    const closed = year < currentYear - 1 && existsSync(path);
    const forced = force.includes(year);
    if (closed && !forced) return;
    const observations = aggregate(await fetchVehicles());
    const units = totalUnits(observations);
    if (!units || (units < savedUnits(path) && !forced)) {
      console.warn(`${path} se queda como estaba: la fuente trae menos motos`);
      return;
    }
    mkdirSync(`${dir}/${source}`, { recursive: true });
    writeText(path, toTsv(observations));
    console.log(`${path}: ${observations.length} filas`);
  };

  const updateDgt = async () => {
    const months = Map.groupBy(await dgt.listMonths(), ({ year }) => year);
    for (const [year, list] of months)
      await save('dgt', year, () => fetchDgtYear(list));
  };
  const updateRdw = async () => {
    for (let year = FIRST_YEAR; year <= currentYear; year++)
      await save('rdw', year, () => rdw.fetchYear(year));
  };
  await Promise.all([updateDgt(), updateRdw()]);
}
