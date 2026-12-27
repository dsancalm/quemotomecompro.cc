import { inflateRawSync } from 'node:zlib';
import { get } from '../http.ts';
import type { Vehicle } from '../observations.ts';

const LIST =
  'https://www.dgt.es/menusecundario/dgt-en-cifras/matraba-listados/matriculaciones-automoviles-mensual.html';

/** Posición y longitud de cada campo, según el documento de interfaz MATRABA de la DGT. */
const FIELDS = {
  brand: [17, 30],
  model: [47, 22],
  type: [91, 2],
  propulsion: [93, 1],
  displacement: [94, 5],
  condition: [178, 1],
  power: [227, 7],
  co2: [237, 5],
  weight: [414, 6],
  range: [457, 6],
  wheelbase: [638, 4],
} as const;
const MIN_LINE = 642;

const MOTORCYCLE = '50';
const THREE_WHEELER = '53';
const NEW = 'N';
const ELECTRIC = '2';

export interface Month {
  /** Mes con el formato «2026-12». */
  name: string;
  year: number;
  url: string;
}

export async function listMonths(): Promise<Month[]> {
  const html = await (await get(LIST)).text();
  const urls = html.match(/https:[^"<\s]*export_mensual_mat_\d{6}\.zip/g);
  if (!urls) throw new Error('La página de la DGT ya no enlaza sus ficheros');
  return [...new Set(urls)].map((url) => ({
    name: `${url.slice(-10, -6)}-${url.slice(-6, -4)}`,
    year: Number(url.slice(-10, -6)),
    url,
  }));
}

/** Un mes ocupa unos 60 MB. Un fichero mayor que este límite no procede de la DGT. */
const MAX_BYTES = 2 ** 30;

/** Los ficheros de la DGT son un ZIP con una única entrada. */
function unzipSingle(zip: Buffer): Buffer {
  const nameLength = zip.readUInt16LE(26);
  const extraLength = zip.readUInt16LE(28);
  return inflateRawSync(zip.subarray(30 + nameLength + extraLength), {
    maxOutputLength: MAX_BYTES,
  });
}

export function parseVehicle(line: string, year: number): Vehicle | undefined {
  if (line.length < MIN_LINE) return undefined;
  const field = (name: keyof typeof FIELDS) => {
    const [start, length] = FIELDS[name];
    return line.slice(start, start + length).trim();
  };
  const number = (name: keyof typeof FIELDS) => Number(field(name)) || 0;

  const type = field('type');
  if (type !== MOTORCYCLE && type !== THREE_WHEELER) return undefined;
  if (field('condition') !== NEW || !field('model')) return undefined;
  return {
    brand: field('brand'),
    model: field('model'),
    year,
    displacementCc: number('displacement'),
    powerKw: number('power'),
    weightKg: number('weight'),
    wheelbaseMm: number('wheelbase'),
    // Hasta 2016, esta casilla contenía a menudo otro dato, como 350 g/km en una moto de 125.
    ...(year > 2016 && { co2GKm: number('co2') }),
    ...(field('propulsion') === ELECTRIC && {
      electric: true,
      // El valor incluye dos decimales sin coma: «013300» son 133 km.
      rangeKm: number('range') / 100,
    }),
  };
}

export async function fetchMonth({ year, url }: Month): Promise<Vehicle[]> {
  const zip = Buffer.from(await (await get(url)).arrayBuffer());
  return unzipSingle(zip)
    .toString('latin1')
    .split(/\r?\n/)
    .flatMap((line) => parseVehicle(line, year) ?? []);
}
