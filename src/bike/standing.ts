import type { Bike } from '~/catalog/schema';
import { formatNumber, type NumericSpec } from '~/catalog/specs';

/** Textos para una cifra que está por debajo o por encima de las de su tipo. */
const WORDS = {
  powerKw: ['Menos potente', 'Más potente'],
  weightKg: ['Más ligera', 'Más pesada'],
  seatHeightMm: ['Más baja', 'Más alta'],
  consumptionL100Km: ['Gasta menos', 'Gasta más'],
  topSpeedKmh: ['Más lenta', 'Más rápida'],
} satisfies Partial<Record<NumericSpec, [string, string]>>;

type RankedSpec = keyof typeof WORDS;
const RANKED = Object.keys(WORDS) as RankedSpec[];
/** Con menos motos, un porcentaje no es representativo. */
const MIN_PEERS = 20;
const BINS = 20;

/** Cifras de un tipo de moto, ordenadas. */
export type Distributions = Record<RankedSpec, number[]>;

export const distributionsOf = (peers: Bike[]) =>
  Object.fromEntries(
    RANKED.map((key) => [
      key,
      peers.flatMap(({ specs }) => specs[key] ?? []).sort((a, b) => a - b),
    ]),
  ) as Distributions;

interface Standing {
  key: RankedSpec;
  text: string;
  /** Altura de cada barra del histograma, de 0 a 1. */
  bars: number[];
  /** Barra que corresponde a esta moto. */
  own: number;
  /** Cifras en las que empieza y acaba el histograma. */
  low: number;
  high: number;
  /** Fuera de ellas hay más motos, agrupadas en la primera o en la última barra. */
  hasLower: boolean;
  hasHigher: boolean;
}

/** Posición de cada cifra de la moto respecto a las de su tipo. */
export function standingsOf(
  { specs }: Pick<Bike, 'specs'>,
  distributions: Distributions | undefined,
  /** Nombre en plural de las motos de su tipo, como «deportivas». */
  peersName = '',
): Standing[] {
  return RANKED.flatMap((key) => {
    const value = specs[key];
    if (value === undefined) return [];
    const values = distributions?.[key] ?? [];
    if (values.length < MIN_PEERS) return [];
    const below = values.filter((other) => other < value).length;
    const above = values.filter((other) => other > value).length;
    // La propia moto está entre las de su tipo, por lo que nunca supera al 100 %.
    const share = Math.min(
      99,
      Math.round((Math.max(below, above) / values.length) * 100),
    );

    // No todas las motos incluyen el dato, por lo que se indica entre cuántas se compara.
    const peers = `las ${formatNumber(values.length)} ${peersName} con este dato`;

    // Las cifras extremas comprimirían el gráfico, por lo que se agrupan en la primera o en la
    // última barra.
    const low = values[Math.floor(values.length * 0.01)] as number;
    const high = values[Math.ceil(values.length * 0.99) - 1] as number;
    const binOf = (number: number) =>
      Math.min(
        BINS - 1,
        Math.max(0, Math.floor(((number - low) / (high - low || 1)) * BINS)),
      );
    const counts = Array<number>(BINS).fill(0);
    for (const number of values)
      counts[binOf(number)] = (counts[binOf(number)] ?? 0) + 1;
    const highest = Math.max(...counts);
    return [
      {
        key,
        text:
          share < 55
            ? `En la media de ${peers}`
            : `${WORDS[key][below > above ? 1 : 0]} que el ${share} % de ${peers}`,
        bars: counts.map((count) => count / highest),
        own: binOf(value),
        low,
        high,
        hasLower: (values[0] as number) < low,
        hasHigher: (values.at(-1) as number) > high,
      },
    ];
  });
}
