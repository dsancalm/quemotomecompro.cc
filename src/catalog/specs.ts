import type { Bike, Category, Specs } from './schema';

export const CV_PER_KW = 1.35962;
export const { format: formatNumber } = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 1,
});
const withUnit = (unit: string) => (value: number) =>
  `${formatNumber(value)} ${unit}`;

const named =
  <K extends string>(names: Record<K, string>) =>
  (value: K) =>
    names[value];

type SpecFormat = {
  [K in keyof Specs]-?: {
    label: string;
    format: (value: NonNullable<Specs[K]>) => string;
  };
};

const SPECS: SpecFormat = {
  displacementCc: { label: 'Cilindrada', format: withUnit('cc') },
  cylinders: { label: 'Cilindros', format: String },
  engineLayout: {
    label: 'Disposición',
    format: named({
      inline: 'En línea',
      v: 'En V',
      boxer: 'Bóxer',
    }),
  },
  cooling: {
    label: 'Refrigeración',
    format: named({ air: 'Aire', oil: 'Aire y aceite', liquid: 'Líquida' }),
  },
  finalDrive: {
    label: 'Transmisión final',
    format: named({ chain: 'Cadena', belt: 'Correa', shaft: 'Cardán' }),
  },
  powerKw: {
    label: 'Potencia',
    format: (kw) => `${Math.round(kw * CV_PER_KW)} CV (${formatNumber(kw)} kW)`,
  },
  torqueNm: { label: 'Par motor', format: withUnit('Nm') },
  weightKg: { label: 'Peso en orden de marcha', format: withUnit('kg') },
  dryWeightKg: { label: 'Peso en seco', format: withUnit('kg') },
  seatHeightMm: { label: 'Altura del asiento', format: withUnit('mm') },
  wheelbaseMm: { label: 'Distancia entre ejes', format: withUnit('mm') },
  tankL: { label: 'Depósito', format: withUnit('l') },
  consumptionL100Km: { label: 'Consumo', format: withUnit('l/100 km') },
  co2GKm: { label: 'CO₂ homologado', format: withUnit('g/km') },
  rangeKm: { label: 'Autonomía', format: withUnit('km') },
  topSpeedKmh: { label: 'Velocidad máxima', format: withUnit('km/h') },
  abs: { label: 'ABS', format: (abs) => (abs ? 'Sí' : 'No') },
  priceEur: {
    label: 'Precio de tarifa en Países Bajos',
    format: withUnit('€'),
  },
};

export type NumericSpec = {
  [K in keyof Specs]-?: NonNullable<Specs[K]> extends number ? K : never;
}[keyof Specs];

export const CATEGORY_NAMES: Record<Category, string> = {
  naked: 'naked',
  sport: 'deportiva',
  'sport-touring': 'sport-turismo',
  touring: 'touring',
  adventure: 'trail',
  custom: 'custom',
  classic: 'clásica',
  scooter: 'scooter',
  enduro: 'enduro',
  cross: 'cross',
  trial: 'trial',
  supermoto: 'supermoto',
};

/** Para hablar de todas las de un tipo: «las deportivas». */
export const CATEGORY_PLURALS: Record<Category, string> = {
  ...CATEGORY_NAMES,
  sport: 'deportivas',
  classic: 'clásicas',
  scooter: 'scooters',
  supermoto: 'supermotos',
};

const GASOLINE_ONLY: (keyof Specs)[] = [
  'displacementCc',
  'cylinders',
  'engineLayout',
  'tankL',
  'consumptionL100Km',
  'co2GKm',
];

/** Lo que una eléctrica no tiene no es un dato que falte. */
export const isInapplicable = (key: keyof Specs, fuel: Bike['fuel']) =>
  fuel === 'electric' && GASOLINE_ONLY.includes(key);

export const FUEL_NAMES: Record<Bike['fuel'], string> = {
  gasoline: 'gasolina',
  electric: 'eléctrica',
  diesel: 'diésel',
};

export const SPEC_KEYS = Object.keys(SPECS) as (keyof Specs)[];

export const specLabel = (key: keyof Specs) => SPECS[key].label;

export function formatSpec<K extends keyof Specs>(
  key: K,
  specs: Specs,
): string | undefined {
  const value = specs[key];
  if (value === undefined) return undefined;
  return (SPECS[key].format as (value: Specs[K]) => string)(value);
}

/** Añade la autonomía que sale del depósito y el consumo si la ficha no la trae. */
export function withRange(specs: Specs): Specs {
  const { rangeKm, tankL, consumptionL100Km } = specs;
  if (rangeKm || !tankL || !consumptionL100Km) return specs;
  return { ...specs, rangeKm: Math.round((tankL / consumptionL100Km) * 100) };
}
