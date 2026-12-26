import type { Bike } from '../src/catalog/schema.ts';
import { readRecord, writeRecord } from './files.ts';
import { sameEngine } from './generations.ts';
import { squash } from './names/brands.ts';
import { LAST_YEAR } from './observations.ts';
import {
  fetchSheet,
  fetchSheetPages,
  type Sheet,
  type SheetPage,
  sortedWords,
} from './sources/motofichas.ts';

const SEATS_FILE = 'catalog/seats.json';

/** Altura del asiento y página que la publica, o `null` si se buscó y no está. */
type Seats = Record<string, { seatHeightMm: number; url: string } | null>;

export const readSeats = (): Seats => readRecord(SEATS_FILE);
export const writeSeats = (seats: Seats) => writeRecord(SEATS_FILE, seats);

/** Una versión se anuncia con el año siguiente, pero no se matricula después de su relevo. */
const covers = ({ yearFrom, yearTo }: Bike, year: number) =>
  year >= yearFrom - 1 && year <= yearTo;

/** Páginas de ese modelo: antes las de nombre idéntico y las versiones más recientes. */
export function pagesFor(bike: Bike, pages: SheetPage[]): SheetPage[] {
  const names = [squash(bike.model), sortedWords(bike.model)];
  const mismatch = ({ names: [own = ''] }: SheetPage) =>
    names.includes(own) ? 0 : 1;
  return pages
    .filter(
      (page) =>
        page.brand === bike.brand &&
        names.some((name) => page.names.includes(name)) &&
        (!page.year || covers(bike, page.year)),
    )
    .sort(
      (a, b) =>
        mismatch(a) - mismatch(b) ||
        (b.year ?? bike.yearTo) - (a.year ?? bike.yearTo),
    );
}

const describes = (bike: Bike, sheet: Sheet) =>
  (!sheet.year || covers(bike, sheet.year)) &&
  (bike.fuel === 'electric' || sheet.displacementCc !== undefined) &&
  sameEngine(bike.specs.displacementCc, sheet.displacementCc);

/** Solo rellena el hueco: el dato de una fuente abierta gana. */
export function withSeat(bike: Bike, seats: Seats): Bike {
  const seat = seats[bike.id];
  if (!seat || bike.specs.seatHeightMm) return bike;
  return {
    ...bike,
    specs: { ...bike.specs, seatHeightMm: seat.seatHeightMm },
    sources: [
      ...bike.sources,
      {
        name: 'Motofichas, altura del asiento',
        url: seat.url,
        license: 'Cita con enlace',
      },
    ],
  };
}

const MIN_REGISTRATIONS = 300;
const MAX_PAGES = 3;
const PAUSE_MS = 1500;

/** Una página que el índice enlaza y ya no existe no detiene las demás. */
const orUndefined = (error: Error): undefined => {
  if (error.cause !== 404) throw error;
};

/** Busca la altura de las motos más matriculadas que no la tienen y aún no se han buscado. */
export async function findSeats(
  bikes: Bike[],
  seats: Seats,
  save: (seats: Seats) => void,
): Promise<void> {
  const missing = bikes
    .filter(
      ({ id, specs, registrations = 0 }) =>
        registrations >= MIN_REGISTRATIONS &&
        !specs.seatHeightMm &&
        !(id in seats),
    )
    .sort((a, b) => (b.registrations ?? 0) - (a.registrations ?? 0));
  if (!missing.length) return;
  const pages = await fetchSheetPages();
  const models = new Set(bikes.map((b) => `${b.brand} ${squash(b.model)}`));
  /** «V-Strom 800DE» también responde a «V-Strom 800», pero la DE tiene ficha propia. */
  const isOfAnother = (bike: Bike, { names: [own = ''] }: SheetPage) =>
    own !== squash(bike.model) && models.has(`${bike.brand} ${own}`);
  for (const bike of missing) {
    let found: Seats[string] = null;
    const ownPages = pagesFor(bike, pages).filter(
      (page) => !isOfAnother(bike, page),
    );
    for (const { url } of ownPages.slice(0, MAX_PAGES)) {
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      const sheet = await fetchSheet(url).catch(orUndefined);
      if (!sheet?.seatHeightMm || !describes(bike, sheet)) continue;
      found = { seatHeightMm: sheet.seatHeightMm, url };
      break;
    }
    // La ficha de un lanzamiento puede no traerla aún: se busca otra vez la próxima.
    if (!found && bike.yearFrom >= LAST_YEAR - 1) continue;
    seats[bike.id] = found;
    save(seats);
  }
}
