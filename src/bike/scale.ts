import type { IndexedBike } from '~/catalog/schema';

/** Inclinación máxima, en grados, de la línea que une las ruedas en una foto de lado. */
const MAX_SLOPE = 8;
/** Largo de una moto dividido entre su distancia entre ejes. Fuera de aquí, la foto está girada. */
const PROPORTIONS = [1.3, 1.6] as const;

/**
 * Milímetros reales de cada píxel de la foto. En una foto de lado, entre las ruedas hay la misma
 * distancia que entre los ejes. En las demás no se puede medir.
 */
export function mmPerPixel({
  photo,
  specs,
}: Pick<IndexedBike, 'photo' | 'specs'>): number | undefined {
  if (!photo?.cutout || !specs.wheelbaseMm) return undefined;
  const [width, , x1, y1, x2, y2] = photo.cutout;
  const slope = Math.abs(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const between = Math.hypot(x2 - x1, y2 - y1);
  const proportion = width / between;
  const isSideOn =
    slope <= MAX_SLOPE &&
    proportion >= PROPORTIONS[0] &&
    proportion <= PROPORTIONS[1];
  return isSideOn ? specs.wheelbaseMm / between : undefined;
}

/** Alto de la caja de una moto a escala dividido entre su ancho. Es el inverso de `--span`. */
const BOX = 1 / 1.28;
/** Radio con el que se dibujan las ruedas de un alzado. El de cada moto no consta. */
export const WHEEL = 300;

type Measured = Pick<IndexedBike, 'photo' | 'specs'>;

/** Ancho que necesita la moto para caber en su caja, con `scale` milímetros por píxel. */
function sizeOf({ photo }: Pick<IndexedBike, 'photo'>, scale = 1) {
  const [width, height, , y1, , y2] = photo?.cutout ?? [0, 1, 0, 1, 0, 1];
  return {
    length: width * scale,
    room: Math.max(width, height / BOX) * scale,
    // La pata de cabra puede bajar más que las ruedas, que son las que se apoyan en la línea.
    below: (height - Math.max(y1, y2)) / width,
  };
}

const classesOf = (
  { length, below }: ReturnType<typeof sizeOf>,
  room: number,
) =>
  `at-scale wide-${Math.max(30, Math.round((length / room) * 100))} drop-${Math.min(24, Math.round(below * 200))}`;

/** Milímetros reales que mide `--span` en una fila a escala. La más grande llena su caja. */
export const roomOf = (bikes: Measured[]) =>
  Math.max(
    ...bikes.map((bike) => {
      const scale = mmPerPixel(bike);
      if (scale) return sizeOf(bike, scale).room;
      // Las que se dibujan en alzado también tienen que caber.
      return bike.specs.wheelbaseMm ? bike.specs.wheelbaseMm + WHEEL * 2 : 0;
    }),
  );

/**
 * Clases que ponen varias motos a la misma escala y sobre la misma línea, en el mismo orden. La más
 * grande llena su caja. Las que no se pueden medir se quedan sin clase, y no deben ir en la fila.
 */
export function atScale(bikes: Measured[]): (string | undefined)[] {
  const room = roomOf(bikes);
  return bikes.map((bike) => {
    const scale = mmPerPixel(bike);
    return scale ? classesOf(sizeOf(bike, scale), room) : undefined;
  });
}

/** Clases de una moto que llena su caja y se apoya en la misma línea, sin estar a escala. */
export function filled(bike: Pick<IndexedBike, 'photo'>): string | undefined {
  const size = bike.photo?.cutout && sizeOf(bike);
  return size ? classesOf(size, size.room) : undefined;
}
