import type { Bike as FullBike, IndexedBike } from '~/catalog/schema';
import { isTrike } from '~/search/licence';

/** Vale tanto la ficha completa como la que descarga el navegador. */
type Bike = Omit<FullBike, 'sources' | 'photo'> & {
  photo?: FullBike['photo'] | IndexedBike['photo'];
};

const SHOWN = 4;
const COMPARED = {
  gasoline: ['displacementCc', 'powerKw', 'weightKg'],
  // De las eléctricas casi nunca constan la potencia ni el peso.
  electric: ['topSpeedKmh', 'rangeKm', 'wheelbaseMm'],
} as const;
/** Un dato que falta cuenta como una diferencia del 30 %. */
const UNKNOWN = 0.3;

/** Si la diferencia en un dato es mayor, las motos no compiten entre sí, como una de 650 cc y una de 900. */
const MAX_RATIO = 1.3;

/** Indica si coincidieron a la venta al menos la mitad de los años de la que menos tiempo se vendió. */
const areContemporary = (a: Bike, b: Bike) => {
  const shared =
    Math.min(a.yearTo, b.yearTo) - Math.max(a.yearFrom, b.yearFrom) + 1;
  const shortest = Math.min(
    ...[a, b].map(({ yearFrom, yearTo }) => yearTo - yearFrom + 1),
  );
  return shared >= shortest / 2;
};

type Key = (typeof COMPARED)[Bike['fuel']][number];

/** Cuántas veces es mayor el dato de una que el de la otra, para cada uno de los que constan. */
export const ratiosOf = (a: Bike, b: Bike, except?: string) =>
  COMPARED[a.fuel].flatMap((key: Key) => {
    const [one, other] = [a.specs[key], b.specs[key]];
    return key !== except && one && other
      ? Math.max(one / other, other / one)
      : [];
  });

const areComparable = (a: Bike, b: Bike) => {
  // Un triciclo se lleva de otra forma y pesa el doble.
  if (isTrike(a) !== isTrike(b)) return false;
  const ratios = ratiosOf(a, b);
  // Con un solo dato en común, el parecido sería una suposición. Una eléctrica debe tener además
  // todos los de la otra, porque con la misma autonomía hay motos de 70 km/h y de 200.
  const needed =
    a.fuel === 'electric' ? COMPARED[a.fuel].filter((key) => a.specs[key]) : [];
  return (
    ratios.length >= Math.max(2, needed.length) &&
    Math.max(...ratios) <= MAX_RATIO
  );
};

const distance = (a: Bike, b: Bike) =>
  COMPARED[a.fuel].reduce((total, key) => {
    const [one, other] = [a.specs[key], b.specs[key]];
    return total + (one && other ? Math.abs(Math.log(one / other)) : UNKNOWN);
  }, 0);

/** Motos de otras marcas que se vendían en los mismos años, de la que más se parece a la que menos. */
export function similarTo<B extends Bike>(bike: Bike, peers: B[]): B[] {
  return peers
    .filter(
      (peer) =>
        peer.photo &&
        peer.brand !== bike.brand &&
        areContemporary(bike, peer) &&
        areComparable(bike, peer),
    )
    .map((peer) => ({
      peer,
      // A igual parecido va antes la más matriculada, que es más fácil de encontrar.
      score:
        distance(bike, peer) - Math.log10((peer.registrations ?? 0) + 1) / 20,
    }))
    .sort((a, b) => a.score - b.score)
    .map(({ peer }) => peer);
}

/** Las que más se parecen, una por marca. */
export function rivalsOf<B extends Bike>(bike: Bike, peers: B[]): B[] {
  const brands = new Set([bike.brand]);
  return similarTo(bike, peers)
    .filter(({ brand }) => !brands.has(brand) && brands.add(brand))
    .slice(0, SHOWN);
}
