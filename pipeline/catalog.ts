import { globSync, mkdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type Bike, bikeSchema } from '../src/catalog/schema.ts';
import { chunkPath } from '../src/catalog/store.ts';
import { withUniqueIds } from './bikes.ts';
import { writeText } from './files.ts';
import { sameEngine } from './generations.ts';
import { modelKey, resolveModel } from './names/models.ts';

const isSameBike = (a: Bike, b: Bike) =>
  a.fuel === b.fuel &&
  a.yearFrom <= b.yearTo &&
  a.yearTo >= b.yearFrom &&
  sameEngine(a.specs.displacementCc, b.specs.displacementCc);

interface Options {
  /** Retira las motos que ya no salen en ninguna fuente. */
  allowRemovals?: boolean;
}

/**
 * Los datos nuevos pueden mover el primer año de una generación, unir dos o
 * quitar un artículo. Una moto publicada conserva su dirección: si es la misma,
 * se actualiza con su id de siempre; si ya no sale en ninguna fuente, se queda.
 */
export function keepPublished(
  bikes: Bike[],
  published: Bike[],
  { allowRemovals = false }: Options = {},
): Bike[] {
  const current = Map.groupBy(bikes, ({ brand, model }) =>
    modelKey(brand, model),
  );
  /** Una regla nueva pudo cambiar el nombre con el que se publicó. */
  const keyOf = ({ brand, model, yearFrom }: Bike) => {
    const key = modelKey(brand, model);
    if (current.has(key)) return key;
    return modelKey(brand, resolveModel(brand, model, yearFrom).name);
  };
  const ids = new Map<Bike, string>();
  const missing: Bike[] = [];
  const sameId = (old: Bike) => (bike: Bike) => bike.id === old.id;
  // Primero las que no cambian: ninguna otra debe quedarse con su dirección.
  const isUnchanged = (old: Bike) =>
    current.get(keyOf(old))?.some(sameId(old)) ? 0 : 1;
  for (const old of published.toSorted(
    (a, b) => isUnchanged(a) - isUnchanged(b),
  )) {
    const same = (current.get(keyOf(old)) ?? []).filter((bike) =>
      isSameBike(old, bike),
    );
    const free = same.filter((bike) => !ids.has(bike));
    const heir = free.find(sameId(old)) ?? free[0];
    if (heir) ids.set(heir, old.id);
    else if (!same.length) missing.push(old);
  }
  if (missing.length)
    console.warn(
      `Ya no salen y se ${allowRemovals ? 'retiran' : 'conservan'}: ${missing.map(({ id }) => id).join(', ')}`,
    );
  const updated = [...ids].map(([bike, id]) => ({ ...bike, id }));
  const added = bikes.filter((bike) => !ids.has(bike));
  return withUniqueIds([
    ...updated,
    ...(allowRemovals ? [] : missing),
    ...added,
  ]);
}

export function writeCatalog(bikes: Bike[], dir: string): void {
  const sorted = bikeSchema
    .array()
    .parse(bikes)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const repeated = sorted.find(({ id }, i) => id === sorted[i + 1]?.id);
  if (repeated) throw new Error(`Id repetido: ${repeated.id}`);
  const chunks = Map.groupBy(sorted, chunkPath);
  for (const path of globSync('**/*.json', { cwd: dir }))
    if (!chunks.has(path)) unlinkSync(join(dir, path));
  for (const [path, chunk] of chunks) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeText(join(dir, path), `${JSON.stringify(chunk, null, 1)}\n`);
  }
}
