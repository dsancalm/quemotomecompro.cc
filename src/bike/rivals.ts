import type { Bike } from '~/catalog/schema';

const SHOWN = 4;
const COMPARED = {
  gasoline: ['displacementCc', 'powerKw', 'weightKg'],
  // De las eléctricas casi nunca constan la potencia ni el peso.
  electric: ['topSpeedKmh', 'rangeKm', 'wheelbaseMm'],
} as const;
/** Un dato que falta cuenta como una diferencia del 30 %. */
const UNKNOWN = 0.3;

/**
 * Si la diferencia en un dato es mayor, las motos no compiten entre sí, como una de 50 cc y una de
 * 1000.
 */
const MAX_RATIO = 1.6;

/** Indica si coincidieron a la venta al menos la mitad de los años de la que menos tiempo se vendió. */
const areContemporary = (a: Bike, b: Bike) => {
  const shared =
    Math.min(a.yearTo, b.yearTo) - Math.max(a.yearFrom, b.yearFrom) + 1;
  const shortest = Math.min(
    ...[a, b].map(({ yearFrom, yearTo }) => yearTo - yearFrom + 1),
  );
  return shared >= shortest / 2;
};

const areComparable = (a: Bike, b: Bike) => {
  const ratios = COMPARED[a.fuel].flatMap((key) => {
    const [one, other] = [a.specs[key], b.specs[key]];
    return one && other ? Math.max(one / other, other / one) : [];
  });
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

/**
 * Motos de otras marcas que se vendían en los mismos años y más se parecen, una por
 * marca. A igual parecido se elige la más matriculada, que es más fácil de encontrar.
 */
export function rivalsOf(bike: Bike, peers: Bike[]): Bike[] {
  const brands = new Set([bike.brand]);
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
      score:
        distance(bike, peer) - Math.log10((peer.registrations ?? 0) + 1) / 20,
    }))
    .sort((a, b) => a.score - b.score)
    .flatMap(({ peer }) => {
      if (brands.has(peer.brand)) return [];
      brands.add(peer.brand);
      return [peer];
    })
    .slice(0, SHOWN);
}
