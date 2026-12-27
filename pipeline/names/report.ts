/**
 * Muestra las denominaciones de una marca que ninguna regla reconoce, ordenadas por
 * unidades, y cómo se agrupan las demás. Se utiliza para ampliar las reglas.
 *
 *   node pipeline/names/report.ts <marca> [mínimo de unidades]
 */
import { readObservations } from '../observations.ts';
import { canonicalBrand } from './brands.ts';
import { resolveModel, withoutBrand } from './models.ts';

const [name = '', minimum = '5'] = process.argv.slice(2);
const brand = canonicalBrand(name);
if (!brand) throw new Error(`No se reconoce la marca «${name}»`);

interface Entry {
  units: number;
  years: number[];
  cc: Set<number | undefined>;
  kw: Set<number | undefined>;
  raw: Map<string, number>;
}
const groups = {
  known: new Map<string, Entry>(),
  unknown: new Map<string, Entry>(),
};

for (const row of readObservations()) {
  if (canonicalBrand(row.brand) !== brand) continue;
  const { name, category, known } = resolveModel(
    brand,
    row.model,
    row.year,
    row.displacementCc,
  );
  const group = known ? groups.known : groups.unknown;
  const key = known ? `${name} [${category ?? '?'}]` : name;
  const entry: Entry = group.get(key) ?? {
    units: 0,
    years: [],
    cc: new Set(),
    kw: new Set(),
    raw: new Map(),
  };
  entry.units += row.units;
  entry.years.push(row.year);
  entry.cc.add(row.displacementCc);
  entry.kw.add(row.powerKw);
  const clean = withoutBrand(brand, row.model).toUpperCase();
  entry.raw.set(clean, (entry.raw.get(clean) ?? 0) + row.units);
  group.set(key, entry);
}

for (const [title, group] of Object.entries(groups)) {
  console.log(`\n== ${title}`);
  for (const [name, { units, years, cc, kw, raw }] of [...group].sort(
    ([, a], [, b]) => b.units - a.units,
  )) {
    if (units < Number(minimum)) break;
    const names = [...raw].sort(([, a], [, b]) => b - a).map(([text]) => text);
    console.log(
      [
        name,
        units,
        `${Math.min(...years)}-${Math.max(...years)}`,
        `${[...cc].slice(0, 5).join('/')} cc`,
        `${[...kw].slice(0, 4).join('/')} kW`,
        title === 'known' ? names.slice(0, 8).join(' ; ') : '',
      ].join(' | '),
    );
  }
}
