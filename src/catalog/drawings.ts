import type { Bike, IndexedBike } from './schema';

const DRAWINGS: Record<NonNullable<Bike['category']>, string> = {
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

/** Ruta de su foto o, si no tiene, de la silueta de su tipo. */
export const pictureOf = (
  bike: Pick<IndexedBike, 'category' | 'fuel' | 'photo'>,
) =>
  bike.photo
    ? `photos/${bike.photo.file}`
    : `illustrations/${drawingFor(bike)}`;

/** Fichero de `public/illustrations/` que sustituye a la foto que falta. */
export function drawingFor({
  category,
  fuel,
}: Pick<Bike, 'category' | 'fuel'>): string {
  // Con el tipo sin dato, dibujar uno sería inventarlo; salvo el scooter, todos llevan motor y escape.
  const isKnown = category && (fuel !== 'electric' || category === 'scooter');
  return `${isKnown ? DRAWINGS[category] : 'covered'}.svg`;
}
