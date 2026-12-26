import type { Bike, Specs } from '~/catalog/schema';
import {
  CATEGORY_NAMES,
  FUEL_NAMES,
  formatNumber,
  formatSpec,
  specLabel,
} from '~/catalog/specs';
import { type FigureSpec, figuresOf } from './figures';

/** Los datos de la ficha, repartidos en apartados. De cada uno se pinta en el suelo la primera cifra que haya. */
export const GROUPS: {
  title: string;
  keys: (keyof Specs)[];
  painted: FigureSpec[];
}[] = [
  {
    title: 'Motor',
    keys: [
      'powerKw',
      'torqueNm',
      'displacementCc',
      'cylinders',
      'engineLayout',
      'cooling',
      'finalDrive',
      'topSpeedKmh',
    ],
    painted: ['powerKw', 'displacementCc', 'topSpeedKmh'],
  },
  {
    title: 'Peso y medidas',
    keys: ['weightKg', 'dryWeightKg', 'seatHeightMm', 'wheelbaseMm', 'abs'],
    painted: ['weightKg', 'seatHeightMm'],
  },
  {
    title: 'Consumo y autonomía',
    keys: ['consumptionL100Km', 'tankL', 'rangeKm', 'co2GKm'],
    painted: ['consumptionL100Km', 'rangeKm'],
  },
];

/** Los apartados que tienen algún dato. */
export const groupsOf = (bike: Bike) =>
  GROUPS.map(({ title, keys, painted }) => {
    const [figure] = figuresOf(bike, painted);
    return {
      title,
      paint: figure && `${figure.value} ${figure.unit}`,
      rows: keys.flatMap((key) => {
        const value = formatSpec(key, bike.specs);
        return value ? { label: specLabel(key), value } : [];
      }),
    };
  }).filter(({ rows }) => rows.length > 0);

/** De qué registros salen sus años, si no son de Wikipedia. */
const isFrom = (registry: string, { sources }: Bike) =>
  sources.some(({ name }) => name.startsWith(registry));
const countriesOf = (bike: Bike) =>
  [isFrom('DGT', bike) && 'España', isFrom('RDW', bike) && 'Países Bajos']
    .filter(Boolean)
    .join(' y ');

/** Qué moto es, en una frase. */
export function describeBike(bike: Bike) {
  const { category, fuel, specs, registrations } = bike;
  const kind = [
    category ? CATEGORY_NAMES[category] : 'moto',
    fuel !== 'gasoline' && FUEL_NAMES[fuel],
    specs.displacementCc && `de ${formatSpec('displacementCc', specs)}`,
  ]
    .filter(Boolean)
    .join(' ');
  const count =
    registrations &&
    `, matriculada ${formatNumber(registrations)} ${registrations === 1 ? 'vez' : 'veces'} en ${countriesOf(bike)}`;
  return `${kind.charAt(0).toUpperCase()}${kind.slice(1)}${count || ''}.`;
}

/** Los años son de matriculación, no de fabricación, y cada registro empieza cuando empieza. */
export function explainYears(bike: Bike) {
  const countries = countriesOf(bike);
  if (!countries) return 'Años según Wikipedia, no según las matriculaciones.';
  // La moto más vieja de un registro puede ser anterior a él.
  const start =
    (isFrom('RDW', bike) && bike.yearFrom === 1990 && '1990') ||
    (!isFrom('RDW', bike) && bike.yearFrom < 2016 && 'diciembre de 2014');
  return `Años de primera matriculación, según los registros de ${countries}: pudo fabricarse antes.${start ? ` Los datos empiezan en ${start}: también pudo matricularse antes.` : ''}`;
}
