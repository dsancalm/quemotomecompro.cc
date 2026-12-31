import { brandSlug } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';

/** Marcas del catálogo, primero las que tienen más motos. */
export const brandsOf = (catalog: IndexedBike[]) =>
  [...Map.groupBy(catalog, ({ brand }) => brand)]
    .map(([name, { length }]) => ({
      name,
      slug: brandSlug(name),
      count: length,
    }))
    .sort((a, b) => b.count - a.count);

/** Tipos de moto, primero los que tienen más motos. */
export const typesOf = (catalog: IndexedBike[]) =>
  [...Map.groupBy(catalog, ({ category }) => category)]
    .flatMap(([type, bikes]) => (type ? { type, count: bikes.length } : []))
    .sort((a, b) => b.count - a.count);
