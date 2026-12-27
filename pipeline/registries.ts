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

/** Los ficheros de un año entero llegan hasta aquí, y la DGT no daba estos meses. */
const LAST_YEARLY = '2026-11';
const NOT_IN_YEARLY = ['2022-07', '2022-12', '2024-10'];

const savedUnits = (path: string) =>
  existsSync(path) ? totalUnits(fromTsv(readFileSync(path, 'utf8'))) : 0;

/**
 * Guarda las matriculaciones ya agregadas y solo pide las que faltan. Para volver
 * a pedir un fichero, basta con borrarlo.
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

  // Mes a mes: si uno responde 404 o llega roto, no debe parar los demás.
  const updateDgt = async () => {
    const pathOf = (period: number | string) => `${dir}/dgt/${period}.tsv`;
    mkdirSync(`${dir}/dgt`, { recursive: true });
    const failures: string[] = [];
    for (const month of await dgt.listMonths()) {
      const { name, year } = month;
      const isInYearly =
        name <= LAST_YEARLY &&
        !NOT_IN_YEARLY.includes(name) &&
        existsSync(pathOf(year));
      if (isInYearly || existsSync(pathOf(name))) continue;
      try {
        const vehicles = await fetchDgtMonth(month);
        if (vehicles) save(pathOf(name), vehicles);
      } catch (error) {
        failures.push(`${name}: ${(error as Error).message}`);
      }
    }
    if (failures.length) throw new Error(failures.join('; '));
  };
  // Un año está cerrado si se pidió al terminar, junto con el siguiente.
  const updateRdw = async () => {
    const pathOf = (year: number) => `${dir}/rdw/${year}.tsv`;
    mkdirSync(`${dir}/rdw`, { recursive: true });
    for (let year = FIRST_YEAR; year <= currentYear; year++) {
      const isClosed =
        year < currentYear - 1 &&
        existsSync(pathOf(year)) &&
        existsSync(pathOf(year + 1));
      if (!isClosed) save(pathOf(year), await rdw.fetchYear(year));
    }
  };
  // Que uno falle no deja al otro a medias.
  const results = await Promise.allSettled([updateDgt(), updateRdw()]);
  const errors = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  if (errors.length)
    throw new Error(errors.map(({ message }) => message).join('; '));
}
