import type { Bike, Specs } from '~/catalog/schema';
import {
  CATEGORY_NAMES,
  FUEL_NAMES,
  formatNumber,
  formatSpec,
  specLabel,
  withRange,
} from '~/catalog/specs';

/** Datos de la ficha, repartidos en apartados. */
export const GROUPS: {
  title: string;
  keys: (keyof Specs)[];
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
  },
  {
    title: 'Peso y medidas',
    keys: ['weightKg', 'dryWeightKg', 'seatHeightMm', 'wheelbaseMm'],
  },
  {
    title: 'Consumo y autonomía',
    keys: ['consumptionL100Km', 'tankL', 'rangeKm', 'co2GKm'],
  },
];

/** Apartados que tienen algún dato. La autonomía de las de gasolina es una estimación. */
export const groupsOf = (bike: Bike) =>
  GROUPS.map(({ title, keys }) => ({
    title,
    rows: keys.flatMap((key) => {
      const value = formatSpec(key, withRange(bike.specs));
      return value ? { label: specLabel(key), value } : [];
    }),
  })).filter(({ rows }) => rows.length > 0);

const isFrom = (registry: string, { sources }: Bike) =>
  sources.some(({ name }) => name.startsWith(registry));
/** Registros de los que proceden los años, si no son de Wikipedia. */
const countriesOf = (bike: Bike) =>
  [isFrom('DGT', bike) && 'España', isFrom('RDW', bike) && 'Países Bajos']
    .filter(Boolean)
    .join(' y ');

/** Describe la moto en una frase. */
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
    `, con ${formatNumber(registrations)} ${registrations === 1 ? 'unidad matriculada' : 'unidades matriculadas'} en ${countriesOf(bike)}`;
  return `${kind.charAt(0).toUpperCase()}${kind.slice(1)}${count || ''}.`;
}

/**
 * Explica que los años son de matriculación y no de fabricación, y en qué año empieza cada
 * registro.
 */
export function explainYears(bike: Bike) {
  const countries = countriesOf(bike);
  if (!countries)
    return 'Los años proceden de Wikipedia y no de los registros de matriculación.';
  // La moto más antigua de un registro puede ser anterior a él.
  const start =
    (isFrom('RDW', bike) && bike.yearFrom === 1990 && '1990') ||
    (!isFrom('RDW', bike) && bike.yearFrom < 2016 && 'diciembre de 2014');
  return `Son los años de primera matriculación en los registros de ${countries}, por lo que la moto pudo fabricarse antes.${start ? ` Los datos empiezan en ${start}, así que también pudo matricularse antes.` : ''}`;
}
