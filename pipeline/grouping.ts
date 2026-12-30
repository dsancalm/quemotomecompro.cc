import type { Bike } from '../src/catalog/schema.ts';
import { canonicalBrand } from './names/brands.ts';
import { familyName, modelKey, resolveModel } from './names/models.ts';
import { type Observation, totalUnits } from './observations.ts';
import { dropNetPrices, dropRowTypos } from './plausible.ts';
import { weightedMedian } from './stats.ts';

/** Textos que escriben los registros cuando no consta el modelo. */
const NAMELESS = /^(\W*|N\W?[AD]\W?|NOT APPLICABLE|ONBEKEND|DESCONOCIDO)$/i;

/** Quads, triciclos y coches que el registro anota en la categoría L. */
const NOT_A_MOTORCYCLE =
  /^(Can-Am (?!Pulse|Origin|Spyder|Ryker|Canyon)|\S+ (CFORCE|SPORTSMAN|SLINGSHOT|QUARGO|(APE )?CALESSINO)|Silence S04)/i;

export type Registry = 'dgt' | 'rdw';

export interface Model {
  brand: string;
  name: string;
  category?: Bike['category'];
  known: boolean;
  rows: (Observation & { registry: Registry })[];
}

/** Marcas que un grupo matricula con su propio nombre. */
const GROUPS = new Set(['Piaggio', 'KTM', 'Keeway', 'Ural', 'Honda']);
const GROUP_BRAND =
  /^(Vespa|Gilera|Aprilia|Derbi|Moto Guzzi|Husaberg|Husqvarna|Morbidelli|Benelli|Ariic|Dnepr|Montesa(?= Cota)) (?=.)/i;

/** Motos clásicas de los años setenta y ochenta que la DGT anota como nuevas al rematricularlas. */
const REREGISTERED =
  /^(Bultaco |Montesa Cota (247|315|348|349)$|Yamaha RD500)/i;

function resolve({ brand: raw, model, year, displacementCc }: Observation) {
  const brand = canonicalBrand(raw);
  if (!brand) return undefined;
  const resolved = resolveModel(brand, model, year, displacementCc);
  const { name: found, known } = resolved;
  if (!known && (NAMELESS.test(found) || canonicalBrand(found)))
    return undefined;
  if (NOT_A_MOTORCYCLE.test(`${brand} ${found}`)) return undefined;
  if (year >= 2014 && REREGISTERED.test(`${brand} ${found}`)) return undefined;
  const [prefix, member] =
    (GROUPS.has(brand) && resolved.name.match(GROUP_BRAND)) || [];
  if (!prefix || !member) return { brand, ...resolved };
  const name = resolved.name.slice(prefix.length);
  return { ...resolved, brand: canonicalBrand(member) ?? brand, name };
}

/** Reúne las filas de los registros por marca y modelo comercial. */
export function groupModels(
  registries: Record<Registry, Observation[]>,
): Model[] {
  const models = new Map<string, Model>();
  const rows = Object.entries(registries)
    .flatMap(([registry, observations]) =>
      observations.map((row) => ({ ...row, registry: registry as Registry })),
    )
    .sort((a, b) => b.units - a.units);
  for (const row of rows) {
    const resolved = resolve(row);
    if (!resolved) continue;
    const key = modelKey(resolved.brand, resolved.name);
    const model = models.get(key) ?? { ...resolved, rows: [] };
    // La grafía de una regla prevalece sobre la del registro.
    if (resolved.known && !model.known) Object.assign(model, resolved);
    model.rows.push(row);
    models.set(key, model);
  }
  moveToSized(models);
  moveToFullName(models);
  addNameless(
    models,
    rows.filter((row) => NAMELESS.test(row.model) && !resolve(row)),
  );
  // Este paso va después porque el peso sin baterías, que no se publica, también permite saber de
  // qué modelo se trata.
  for (const model of models.values())
    model.rows = dropNetPrices(
      model.rows.map((row) => ({
        ...dropRowTypos(row),
        registry: row.registry,
      })),
    );
  return [...models.values()];
}

/**
 * Con menos unidades, o con una proporción menor, la coincidencia no basta para identificar el
 * modelo.
 */
const MIN_MATCH = { units: 3, share: 0.9 };

/**
 * Una fila «---» con la cilindrada, el peso y la batalla de la Caballero 500 corresponde a una
 * Caballero 500.
 */
function addNameless(models: Map<string, Model>, rows: Model['rows']): void {
  const keyOf = ({ brand, weightKg }: Observation) =>
    `${canonicalBrand(brand)} ${weightKg}`;
  const named = Map.groupBy(
    [...models.values()]
      .filter(({ known }) => known)
      .flatMap((model) => model.rows.map((row) => ({ model, row }))),
    ({ row }) => keyOf(row),
  );
  for (const row of rows) {
    const { displacementCc = 0, weightKg, wheelbaseMm } = row;
    if (!weightKg || !wheelbaseMm) continue;
    const same = (named.get(keyOf(row)) ?? []).filter(
      ({ row: other }) =>
        Math.abs((other.displacementCc ?? 0) - displacementCc) <= 1 &&
        Math.abs((other.wheelbaseMm ?? 0) - wheelbaseMm) <= 10,
    );
    const total = totalUnits(same.map(({ row }) => row));
    if (total < MIN_MATCH.units) continue;
    const best = [...Map.groupBy(same, ({ model }) => model)].find(
      ([, matches]) =>
        totalUnits(matches.map(({ row }) => row)) >= total * MIN_MATCH.share,
    );
    best?.[0].rows.push(row);
  }
}

/**
 * Los nombres comerciales redondean hacia arriba: 278 cc se anuncian como «300» y 124, como «125».
 */
export const isNominal = (nominal: number, cc: number) =>
  nominal >= cc * 0.985 && nominal <= cc * 1.09;

/** Pasa a otro modelo las filas que le corresponden y elimina los modelos que quedan vacíos. */
function moveRows(
  models: Map<string, Model>,
  findTarget: (
    key: string,
    model: Model,
    row: Observation,
  ) => Model | undefined,
): void {
  for (const [key, model] of models) {
    model.rows = model.rows.filter((row) => {
      const target = findTarget(key, model, row);
      target?.rows.push(row);
      return !target;
    });
    if (!model.rows.length) models.delete(key);
  }
}

/** El nombre corto y el completo de una moto comparten el motor y los años de venta. */
const SAME_CC = 0.015;
const MAX_YEARS_APART = 3;
/** Con menos matriculaciones, un nombre que ninguna regla reconoce puede ser una errata. */
const MIN_UNITS = 10;

/** «Vespa GTS» con 278 cc corresponde a la «Vespa GTS 300» que otras filas nombran completa. */
function moveToSized(models: Map<string, Model>): void {
  const sized = Map.groupBy(
    [...models.values()].filter(
      ({ name, known, rows }) =>
        familyName(name) !== name &&
        // «R 850 / R 1100» no indica cuál de las dos es.
        !name.includes('/') &&
        (known || totalUnits(rows) >= MIN_UNITS),
    ),
    ({ brand, name }) => modelKey(brand, familyName(name)),
  );
  // Filas propias de cada modelo, antes de mover ninguna.
  const own = new Map([...models.values()].map((m) => [m, [...m.rows]]));
  /** Se toma el motor habitual y no el de una sola fila mal escrita. */
  const engineOf = (model: Model, year: number) =>
    weightedMedian(
      (own.get(model) ?? [])
        .filter((row) => Math.abs(row.year - year) <= MAX_YEARS_APART)
        .map((row) => [row.displacementCc ?? 0, row.units]),
    ) ?? 0;
  const yearsApart = (model: Model, year: number) =>
    Math.min(...(own.get(model) ?? []).map((row) => Math.abs(row.year - year)));
  moveRows(
    models,
    (key, model, { year, displacementCc: cc = 0 }) =>
      sized
        .get(key)
        ?.filter(
          (sibling) =>
            sibling !== model &&
            Math.abs(engineOf(sibling, year) - cc) <= cc * SAME_CC,
        )
        .sort((a, b) => yearsApart(a, year) - yearsApart(b, year))[0],
  );
}

/** «Hornet» con 600 cc es la «CB600F Hornet». Los nombres con regla ya están completos. */
function moveToFullName(models: Map<string, Model>): void {
  const byLastWord = Map.groupBy(
    [...models.values()].filter(({ known }) => known),
    ({ brand, name }) => modelKey(brand, name.split(' ').at(-1) ?? ''),
  );
  moveRows(models, (key, model, { year, displacementCc }) =>
    model.known
      ? undefined
      : byLastWord
          .get(key)
          ?.find(({ rows }) =>
            rows.some(
              (row) =>
                row.year === year &&
                displacementCc &&
                row.displacementCc === displacementCc,
            ),
          ),
  );
}
