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
}

const DGT_ATTEMPTS = 6;
const DGT_PAUSE_MS = 10_000;

/**
 * La DGT responde 404 de forma intermitente a meses que sí existen y enlaza alguno que no existe.
 */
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

/** Si un fichero responde 404 o llega dañado, se continúa con los demás y se avisa al final. */
async function updateEach<T>(
  items: T[],
  update: (item: T) => Promise<void>,
  nameOf: (item: T) => unknown,
): Promise<void> {
  const failures: string[] = [];
  for (const item of items)
    try {
      await update(item);
    } catch (error) {
      failures.push(`${nameOf(item)}: ${(error as Error).message}`);
    }
  if (failures.length) throw new Error(failures.join('; '));
}

/** Los ficheros de un año entero llegan hasta aquí. La DGT no ofrecía estos meses. */
const LAST_YEARLY = '2026-11';
const NOT_IN_YEARLY = ['2022-07', '2022-12', '2024-10'];

const savedUnits = (path: string) =>
  existsSync(path) ? totalUnits(fromTsv(readFileSync(path, 'utf8'))) : 0;

/**
 * Guarda las matriculaciones ya agregadas y solicita solo las que faltan. Para volver a
 * solicitar un fichero, basta con borrarlo.
 */
export async function updateRegistries({
  dir,
  currentYear,
}: Options): Promise<void> {
  const save = (path: string, vehicles: Vehicle[]) => {
    const observations = aggregate(vehicles);
    const units = totalUnits(observations);
    if (!units || units < savedUnits(path)) {
      console.warn(`${path} se queda como estaba: la fuente trae menos motos`);
      return;
    }
    writeText(path, toTsv(observations));
    console.log(`${path}: ${observations.length} filas`);
  };

  const updateDgt = async () => {
    const pathOf = (period: number | string) => `${dir}/dgt/${period}.tsv`;
    mkdirSync(`${dir}/dgt`, { recursive: true });
    const updateMonth = async (month: dgt.Month) => {
      const { name, year } = month;
      const isInYearly =
        name <= LAST_YEARLY &&
        !NOT_IN_YEARLY.includes(name) &&
        existsSync(pathOf(year));
      if (isInYearly || existsSync(pathOf(name))) return;
      const vehicles = await fetchDgtMonth(month);
      if (vehicles) save(pathOf(name), vehicles);
    };
    await updateEach(await dgt.listMonths(), updateMonth, ({ name }) => name);
  };
  // Un año se considera cerrado si se solicitó una vez terminado, junto con el siguiente.
  const updateRdw = async () => {
    const pathOf = (year: number) => `${dir}/rdw/${year}.tsv`;
    mkdirSync(`${dir}/rdw`, { recursive: true });
    const years = Array.from(
      { length: currentYear - FIRST_YEAR + 1 },
      (_, i) => FIRST_YEAR + i,
    );
    const updateYear = async (year: number) => {
      const isClosed =
        year < currentYear - 1 &&
        existsSync(pathOf(year)) &&
        existsSync(pathOf(year + 1));
      if (!isClosed) save(pathOf(year), await rdw.fetchYear(year));
    };
    await updateEach(years, updateYear, (year) => year);
  };
  // El fallo de un registro no impide guardar el otro.
  const results = await Promise.allSettled([updateDgt(), updateRdw()]);
  const errors = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (errors.length)
    throw new Error(errors.map(({ message }) => message).join('; '));
}
