import { indexed } from '~/catalog';
import { brandSlug } from '~/catalog/names';
import type { Category } from '~/catalog/schema';
import { CHOICES } from '~/explore/filters';
import { GROUPS, LISTS } from '~/explore/lists';

/** Marcas del catálogo, primero las que tienen más fichas. */
export const brands = [...Map.groupBy(indexed, ({ brand }) => brand)]
  .map(([name, { length }]) => ({ name, slug: brandSlug(name), count: length }))
  .sort((a, b) => b.count - a.count);

/** Tipos de moto, primero los que tienen más fichas. */
export const types = [...Map.groupBy(indexed, ({ category }) => category)]
  .flatMap(([type, { length }]) =>
    type
      ? { type: type as Category, name: CHOICES.tipo.name(type), count: length }
      : [],
  )
  .sort((a, b) => b.count - a.count);

export const groups = GROUPS.map((name) => ({
  name,
  lists: LISTS.filter(({ group }) => group === name),
}));

/** Búsquedas frecuentes que no son un tipo de moto. */
export const shortcuts = [
  { path: 'carnet=A2', text: 'Para el carnet A2' },
  { path: 'carnet=A1', text: 'Para el A1 o el B' },
  { path: 'energia=electric', text: 'Eléctricas' },
  { path: 'asiento=-780', text: 'Asiento a menos de 780 mm' },
  { path: 'anos=2025-', text: 'A la venta desde 2025' },
];
