import type { Bike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import { joinList } from '~/search/text';
import { type FigureSpec, shownOf } from './figures';
import { ratiosOf, similarTo } from './rivals';

interface Way {
  spec: FigureSpec;
  /** Parte de la cifra que tiene que cambiar. Con menos, apenas se nota al montar o al pagar. */
  least: number;
  /** Si mejora cuando la cifra sube. */
  isUp?: true;
  name: string;
  tell: (difference: string) => string;
}

/** Una diferencia de asiento menor no la nota nadie. */
const LEAST_SEAT = 5;

/** Cuánto puede cambiar lo demás. Con más, ya no es una moto como esta. */
const MAX_CHANGE = 1.2;

/** Lo que se le suele echar en falta a una moto que por lo demás convence. */
const WAYS: Way[] = [
  {
    spec: 'seatHeightMm',
    // Unos 15 mm en un asiento de 800.
    least: 0.018,
    name: 'más baja',
    tell: (mm) => `${mm} mm menos de asiento`,
  },
  {
    spec: 'weightKg',
    least: 0.05,
    name: 'más ligera',
    tell: (kg) => `${kg} kg menos`,
  },
  {
    spec: 'priceEur',
    least: 0.08,
    name: 'más barata',
    tell: (euros) => `${euros} € menos de nueva`,
  },
  {
    spec: 'powerKw',
    least: 0.1,
    isUp: true,
    name: 'más potente',
    tell: (cv) => `${cv} CV más`,
  },
];

export interface Exit<B> {
  bike: B;
  /** «más baja». */
  name: string;
  /** «25 mm menos de asiento». */
  gain: string;
  /** En qué más cambia. */
  others: string;
}

/** Lo que cambia de una moto a otra, sin contar un dato: «5 CV menos y 12 kg más». */
export function changesFrom(bike: Bike, peer: Bike, except?: FigureSpec) {
  return joinList(
    (['powerKw', 'weightKg', 'seatHeightMm'] as const).flatMap((spec) => {
      const [own, other] = [shownOf(spec, bike), shownOf(spec, peer)];
      if (spec === except || !own || !other || own === other) return [];
      const difference = Math.abs(other - own);
      if (spec === 'seatHeightMm' && difference < LEAST_SEAT) return [];
      const unit = { powerKw: 'CV', weightKg: 'kg', seatHeightMm: 'mm' }[spec];
      // La cifra no se separa de su unidad.
      return `${formatNumber(difference)}\u00a0${unit} ${other > own ? 'más' : 'menos'}${spec === 'seatHeightMm' ? ' de asiento' : ''}`;
    }),
  );
}

/**
 * Para cada cosa que se puede echar en falta, la moto más parecida que la mejora, y cuánto. No repite
 * moto, y se salta lo que no mejora ninguna.
 */
export function exitsOf<B extends Bike>(bike: Bike, peers: B[]): Exit<B>[] {
  const similar = similarTo(bike, peers);
  const taken = new Set<string>();
  return WAYS.flatMap(({ spec, least, isUp, name, tell }) => {
    const own = shownOf(spec, bike);
    if (!own) return [];
    const gain = (peer: B) => {
      const value = shownOf(spec, peer);
      return value ? (isUp ? value - own : own - value) : 0;
    };
    const found = similar.find(
      (peer) =>
        !taken.has(peer.id) &&
        gain(peer) >= own * least &&
        Math.max(...ratiosOf(bike, peer, spec)) <= MAX_CHANGE,
    );
    if (!found) return [];
    taken.add(found.id);
    return [
      {
        bike: found,
        name,
        gain: tell(formatNumber(gain(found))),
        others: changesFrom(bike, found, spec),
      },
    ];
  });
}
