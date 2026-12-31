import { toneOf } from '~/catalog/drawings';
import type { IndexedBike } from '~/catalog/schema';

/** Los tonos van de 15 en 15 grados, y dos seguidos parecen el mismo color. */
function areAlike(a: string, b: string) {
  const [one, other] = [Number(a), Number(b)];
  // Sin número son grises, y también las que no tienen foto.
  if (Number.isNaN(one) || Number.isNaN(other))
    return Number.isNaN(one) && Number.isNaN(other);
  const gap = Math.abs(one - other);
  return Math.min(gap, 360 - gap) <= 15;
}

/**
 * Cuántas motos de un color parecido hay antes de cada una, si hay alguna. Cada una lleva una luz
 * distinta, porque sin huecos entre ellas no se sabría dónde acaba una y empieza la otra.
 */
export function shadesOf(bikes: IndexedBike[]): (number | undefined)[] {
  const tones = bikes.map(toneOf);
  return tones.map((tone, index) => {
    const alike = tones.flatMap((other, at) =>
      at !== index && areAlike(tone, other) ? [at] : [],
    );
    return alike.length ? alike.filter((at) => at < index).length : undefined;
  });
}
