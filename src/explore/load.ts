import type { IndexedBike } from '~/catalog/schema';
import { toRows } from '~/columns';

const MAX_WAIT_MS = 20_000;
let catalog: Promise<IndexedBike[]> | undefined;

/** Descarga el catálogo una sola vez. Si falla, la siguiente llamada lo vuelve a intentar. */
export function loadCatalog(
  url: string,
  options: RequestInit = {},
): Promise<IndexedBike[]> {
  if (catalog) return catalog;
  // Solo se espera a que el servidor conteste. Con mala conexión, la descarga puede tardar más.
  const wait = new AbortController();
  const timer = setTimeout(() => wait.abort(), MAX_WAIT_MS);
  catalog = fetch(url, { ...options, signal: wait.signal })
    .finally(() => clearTimeout(timer))
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    // Una moto sin ningún dato técnico llega sin `specs`.
    .then((columns) =>
      toRows<IndexedBike>(columns).map((bike) => ({
        ...bike,
        specs: bike.specs ?? {},
      })),
    )
    .catch((error) => {
      catalog = undefined;
      throw error;
    });
  return catalog;
}
