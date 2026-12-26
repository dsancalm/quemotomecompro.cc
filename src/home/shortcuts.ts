import type { FigureSpec } from '~/bike/figures';
import type { Category, IndexedBike } from '~/catalog/schema';
import { CATEGORY_NAMES } from '~/catalog/specs';
import { type Answer, answer } from '~/search/answer';

/** Un enlace a una búsqueda hecha, con lo que se encuentra al abrirla. */
interface Shortcut {
  title: string;
  query: string;
  total: number;
  /** Las primeras del resultado. */
  bikes: IndexedBike[];
}

const TYPES: Category[] = [
  'naked',
  'scooter',
  'adventure',
  'sport',
  'custom',
  'classic',
  'sport-touring',
  'touring',
  'enduro',
  'supermoto',
  'trial',
  'cross',
];

/** Consultas que el buscador entiende. La cifra que se enseña es la que decide. */
const LISTS: { title: string; query: string; figure: FigureSpec }[] = [
  {
    title: 'Asiento a menos de 780 mm y más de 45 CV',
    query: 'Asiento de menos de 780 mm y más de 45 CV',
    figure: 'seatHeightMm',
  },
  {
    title: 'Más de 300 cc con menos de 4 litros',
    query: 'Más de 300 cc que gaste menos de 4 litros',
    figure: 'consumptionL100Km',
  },
  {
    title: 'Más de 100 CV y menos de 200 kg',
    query: 'Más de 100 CV y menos de 200 kg',
    figure: 'weightKg',
  },
  {
    title: 'Más de 300 cc por menos de 6000 €',
    query: 'Más de 300 cc por menos de 6000 euros',
    figure: 'priceEur',
  },
  {
    title: 'Para el carnet A2, de más de 400 cc',
    query: 'Para el A2 de más de 400 cc',
    figure: 'powerKw',
  },
  {
    title: 'De los noventa y con más de 100 CV',
    query: 'De los años 90 de más de 100 CV',
    figure: 'powerKw',
  },
];
const SHOWN = 4;

function open(title: string, query: string, catalog: IndexedBike[]): Shortcut {
  const found: Answer = answer(query, catalog);
  if (found.kind !== 'recommendation')
    throw new Error(`«${query}» ya no es una búsqueda`);
  const { total, candidates } = found;
  const bikes = candidates.map(({ bike }) => bike).slice(0, SHOWN);
  return { title, query, total, bikes };
}

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** Las más matriculadas de cada tipo, una por modelo. */
export function typeShortcuts(catalog: IndexedBike[]) {
  const bySales = catalog.toSorted(
    (a, b) => (b.registrations ?? 0) - (a.registrations ?? 0),
  );
  return TYPES.map((type) => {
    const name = capitalize(CATEGORY_NAMES[type]);
    const models = Map.groupBy(
      bySales.filter(({ category }) => category === type),
      ({ brand, model }) => `${brand} ${model}`,
    );
    const bikes = [...models.values()].flatMap(([first]) => first ?? []);
    return {
      type,
      ...open(name, name, catalog),
      bikes: bikes.slice(0, SHOWN),
    };
  });
}

export const listShortcuts = (catalog: IndexedBike[]) =>
  LISTS.map(({ title, query, figure }) => {
    const { bikes, ...list } = open(title, query, catalog);
    // En potencia manda la más alta; en lo demás, la más baja.
    const sign = figure === 'powerKw' ? -1 : 1;
    return {
      figure,
      ...list,
      bikes: bikes.toSorted(
        (a, b) => sign * ((a.specs[figure] ?? 0) - (b.specs[figure] ?? 0)),
      ),
    };
  });
