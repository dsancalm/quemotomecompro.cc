import { globSync, mkdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type Bike, bikeSchema } from '../src/catalog/schema.ts';
import { chunkPath } from '../src/catalog/store.ts';
import { withUniqueIds } from './bikes.ts';
import { writeText } from './files.ts';
import { sameEngine } from './generations.ts';
import { modelKey, resolveModel } from './names/models.ts';
import { plausible } from './plausible.ts';

const isSameBike = (a: Bike, b: Bike) =>
  a.fuel === b.fuel &&
  a.yearFrom <= b.yearTo &&
  a.yearTo >= b.yearFrom &&
  sameEngine(a.specs.displacementCc, b.specs.displacementCc);

/**
 * Diferencia de cilindrada entre dos motos, sin contar la variación habitual entre dos años de
 * registro.
 */
const engineGap = (a: Bike, b: Bike) => {
  const [x = 0, y = 0] = [a.specs.displacementCc, b.specs.displacementCc];
  const gap = Math.abs(x - y);
  return gap <= x * 0.015 ? 0 : gap;
};

interface Options {
  /** Retira las motos que ya no aparecen en ninguna fuente. */
  allowRemovals?: boolean;
  /**
   * Direcciones que la web cita a mano. Al unir dos generaciones se conserva la que figure aquí.
   */
  pinned?: string[];
}

/**
 * Los datos nuevos pueden cambiar el primer año de una generación, unir dos o
 * eliminar un artículo. Una moto publicada conserva su dirección: si sigue siendo la
 * misma, se actualiza con su id de siempre y, si ya no aparece en ninguna fuente, se
 * mantiene. Solo se pierde la dirección de una generación que los datos nuevos unen
 * a otra.
 */
export function keepPublished(
  bikes: Bike[],
  published: Bike[],
  { allowRemovals = false, pinned = [] }: Options = {},
): Bike[] {
  const current = Map.groupBy(bikes, ({ brand, model }) =>
    modelKey(brand, model),
  );
  /** Es posible que una regla nueva haya cambiado el nombre con el que se publicó. */
  const keyOf = ({ brand, model, yearFrom }: Bike) => {
    const key = modelKey(brand, model);
    if (current.has(key)) return key;
    return modelKey(brand, resolveModel(brand, model, yearFrom).name);
  };
  const ids = new Map<Bike, string>();
  const missing: Bike[] = [];
  const merged: string[] = [];
  const sameId = (old: Bike) => (bike: Bike) => bike.id === old.id;
  const isPinned = ({ id }: Bike) => pinned.includes(id);
  // En primer lugar se tratan las motos que no cambian, para que ninguna otra se quede con su
  // dirección.
  const turnOf = (old: Bike) => {
    if (current.get(keyOf(old))?.some(sameId(old))) return 0;
    return isPinned(old) ? 1 : 2;
  };
  for (const old of published.toSorted((a, b) => turnOf(a) - turnOf(b))) {
    const same = (current.get(keyOf(old)) ?? []).filter((bike) =>
      isSameBike(old, bike),
    );
    const free = same.filter((bike) => !ids.has(bike));
    // Si su generación se ha unido a otra que ya tiene dirección, se conserva la que cita la web.
    const [heir] = (!free.length && isPinned(old) ? same : free).sort(
      (a, b) =>
        engineGap(old, a) - engineGap(old, b) ||
        Number(sameId(old)(b)) - Number(sameId(old)(a)),
    );
    if (heir) {
      const displaced = ids.get(heir);
      if (displaced) merged.push(displaced);
      ids.set(heir, old.id);
    } else if (same.length) merged.push(old.id);
    else missing.push(old);
  }
  if (merged.length)
    console.warn(
      `Unidas a otra generación, su dirección desaparece: ${merged.join(', ')}`,
    );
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

/**
 * Un dato publicado no desaparece porque una fuente deje de ofrecerlo. Se conserva junto con la
 * fuente que lo respalda.
 */
export function keepData(bike: Bike, old: Bike | undefined): Bike {
  if (!old) return bike;
  // Un dato antiguo puede contradecir a los nuevos.
  const specs = plausible(
    { ...old.specs, ...bike.specs },
    bike.fuel === 'electric',
    bike.category,
  );
  const lost = Object.keys(specs).filter((name) => !(name in bike.specs));
  if (!lost.length) return bike;
  console.warn(`${bike.id} conserva ${lost.join(', ')}`);
  const urls = new Set(bike.sources.map(({ url }) => url));
  return {
    ...bike,
    specs,
    sources: [
      ...bike.sources,
      ...old.sources.filter(({ url }) => !urls.has(url)),
    ],
  };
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
