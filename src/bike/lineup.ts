import type { IndexedBike } from '~/catalog/schema';
import { rankByWeights } from '~/explore/ranking';
import { mmPerPixel } from './scale';

/** Recortes que conservan algo que no es la moto: una persona, un soporte de feria, un baúl o un cartel. */
const UNFIT = [
  'bmw-f800gs.webp',
  'ducati-multistrada1260s.webp',
  'gilera-gp800.webp',
  'honda-msx125grom.webp',
  'honda-sh300i.webp',
  'husqvarna-norden901.webp',
  'husqvarna-norden901expedition.webp',
  'hyosung-gt650r.webp',
  'ktm-1290superadventure.webp',
  'ktm-890adventure.webp',
  'kymco-dink150.webp',
  'kymco-granddink125.webp',
  'kymco-like125.webp',
  'kymco-skytown125.webp',
  'qjmotor-srt800x.webp',
  'quadro-qv3.webp',
  'royalenfield-shotgun650.webp',
  'supersoco-cpx.webp',
  'sym-joymaxgts300.webp',
  'triumph-daytona660.webp',
  'vespa-gts300.webp',
];
export const isFit = ({ photo }: Pick<IndexedBike, 'photo'>) =>
  Boolean(photo?.cutout && !UNFIT.includes(photo.file));

/**
 * Motos que se pueden enseñar juntas a la misma escala, primero las que más se matriculan. No se repite
 * ningún modelo ni ninguna foto, que puede estar guardada con dos nombres.
 */
export function lineUp(bikes: IndexedBike[], length: number): IndexedBike[] {
  const used = new Set<string>();
  return rankByWeights(
    bikes.filter((bike) => isFit(bike) && mmPerPixel(bike)),
    { ventas: 100 },
  )
    .filter(({ brand, model, photo }) => {
      const keys = [`${brand} ${model}`, String(photo?.cutout)];
      const isNew = !keys.some((key) => used.has(key));
      for (const key of keys) used.add(key);
      return isNew;
    })
    .slice(0, length);
}

/** Con una foto más pequeña, la moto se vería borrosa o perdida en una cabecera. */
const MIN_WIDTH = 400;
/** Ancho desde el que una foto aguanta en grande. */
const SHARP = 700;

/**
 * Moto que representa a la marca en su cabecera: la más matriculada de las que tienen una foto propia
 * y color en la carrocería, que es el que toma la página. Si faltan, vale cualquier foto que sirva.
 */
export function flagshipOf(bikes: IndexedBike[]): IndexedBike | undefined {
  const merits = ({ photo }: IndexedBike) => [
    !photo?.isShared,
    typeof photo?.cutout?.[6] === 'number',
    Boolean(photo?.large) || (photo?.cutout?.[0] ?? 0) >= SHARP,
  ];
  return rankByWeights(
    bikes.filter(
      (bike) => isFit(bike) && (bike.photo?.cutout?.[0] ?? 0) >= MIN_WIDTH,
    ),
    { ventas: 100 },
  ).toSorted((a, b) => {
    const [own, other] = [merits(a), merits(b)];
    const first = own.findIndex((merit, index) => merit !== other[index]);
    return first < 0 ? 0 : own[first] ? -1 : 1;
  })[0];
}
