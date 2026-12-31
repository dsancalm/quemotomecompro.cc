import type { FigureSpec } from '~/bike/figures';
import type { Category, IndexedBike } from '~/catalog/schema';
import { CATEGORY_NAMES, CATEGORY_PLURALS } from '~/catalog/specs';
import { joinList } from '~/search/text';

/**
 * Criterios que no descartan ninguna moto y solo deciden el orden, con la cifra que los demuestra. Los
 * demás se leen en «Cómo se ha entendido». Los nombres se escriben en `search/vocabulary.ts`.
 */
const WISHES: [label: string, most: string, figure: FigureSpec][] = [
  ['Asiento bajo', 'más bajas', 'seatHeightMm'],
  ['Asiento alto', 'más altas', 'seatHeightMm'],
  ['Precio bajo', 'más baratas', 'priceEur'],
  ['Potente', 'más potentes', 'powerKw'],
  ['Ligera', 'más ligeras', 'weightKg'],
  ['Consumo bajo', 'de menos consumo', 'consumptionL100Km'],
];

const wishesOf = (criteria: string[]) =>
  WISHES.filter(([label]) => criteria.includes(label));

/** Cifra que la tarjeta enseña la primera: de las que se han pedido, una que conste de la moto. */
export const wishedFigure = (
  criteria: string[],
  { specs }: Pick<IndexedBike, 'specs'>,
) =>
  wishesOf(criteria).find(([, , figure]) => specs[figure] !== undefined)?.[2];

/** Qué motos van primero. Sin decirlo, «606 motos» no parece una respuesta a «baja y barata». */
export function describeOrder(criteria: string[]): string {
  const wishes = wishesOf(criteria).map(([, most]) => most);
  // «Las más bajas y baratas», sin repetir el «más».
  const list = joinList(wishes).replace(/(?<=más .*)más /g, '');
  return list && `Primero, las ${list}.`;
}

/** Nombre de las motos encontradas: «custom» si solo se pide ese tipo, y «motos» si no. */
export function nameFound(criteria: string[]): string {
  const type = (Object.keys(CATEGORY_NAMES) as Category[]).find((category) =>
    criteria.includes(`Tipo: ${CATEGORY_NAMES[category]}`),
  );
  return type ? CATEGORY_PLURALS[type] : 'motos';
}
