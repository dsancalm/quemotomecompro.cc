import type { IndexedBike } from '~/catalog/schema';
import { toRows } from '~/columns';

let catalog: Promise<IndexedBike[]> | undefined;

/** Descarga el catálogo una sola vez. Si falla, la siguiente llamada lo vuelve a intentar. */
export function loadCatalog(url: string): Promise<IndexedBike[]> {
  catalog ??= fetch(url)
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
