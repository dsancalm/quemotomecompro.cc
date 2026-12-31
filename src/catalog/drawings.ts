import type { Bike, Category, IndexedBike } from './schema';

const DRAWINGS: Record<Category, string> = {
  naked: 'naked',
  classic: 'naked',
  sport: 'sport',
  'sport-touring': 'sport',
  touring: 'touring',
  adventure: 'adventure',
  custom: 'custom',
  scooter: 'scooter',
  enduro: 'offroad',
  cross: 'offroad',
  trial: 'offroad',
  supermoto: 'offroad',
};

/** Ruta de la foto de la moto o, si no la tiene, de la silueta de su tipo. */
export const pictureOf = (
  bike: Pick<IndexedBike, 'category' | 'fuel' | 'photo'>,
) =>
  bike.photo
    ? `photos/${bike.photo.file}`
    : `illustrations/${drawingFor(bike)}`;

/** La misma foto, reducida. La genera `pages/mini/`. */
export const miniOf = (path: string) => path.replace(/^photos\//, 'mini/');

/** Ancho de las copias de `pages/mediana/`, que tienen las motos con foto grande. */
export const MEDIUM = 600;

/** Color de la carrocería, que es el de su fondo. Sin recorte no se conoce, y el fondo es neutro. */
export const toneOf = ({ photo }: Pick<IndexedBike, 'photo'>) =>
  photo ? String(photo.cutout?.[6] ?? 'photo') : 'drawing';

/** Fichero de `public/illustrations/` que sustituye a la foto que falta. */
export function drawingFor({
  category,
  fuel,
}: Pick<Bike, 'category' | 'fuel'>): string {
  // Si no se conoce el tipo, dibujar uno concreto sería inventarlo. Las eléctricas tampoco usan el
  // de su tipo, porque todos los dibujos muestran el motor y el escape, salvo el del scooter.
  const isKnown = category && (fuel !== 'electric' || category === 'scooter');
  return `${isKnown ? DRAWINGS[category] : 'covered'}.svg`;
}
