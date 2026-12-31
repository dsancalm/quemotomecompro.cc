import { type FigureSpec, figureOf } from '~/bike/figures';
import type { IndexedBike } from '~/catalog/schema';
import { capitalize, formatNumber, withRange } from '~/catalog/specs';
import { joinList } from '~/search/text';
import { rangeOf } from './filters';
import type { Weights } from './ranking';
import { leadingFigure } from './view';

type Key = keyof Weights;

/** Cómo se llama a la primera en cada dato y a las que quedan cerca. */
const TITLES: Record<Key, [one: string, many: string]> = {
  ventas: ['la más vendida', 'las más vendidas'],
  potencia: ['la más potente', 'las más potentes'],
  cilindrada: ['la de más cilindrada', 'las de más cilindrada'],
  peso: ['la más ligera', 'las más ligeras'],
  asiento: ['la de asiento más bajo', 'las de asiento más bajo'],
  consumo: ['la que menos gasta', 'las que menos gastan'],
  precio: ['la más barata de nueva', 'las más baratas de nueva'],
  velocidad: ['la más rápida', 'las más rápidas'],
  autonomia: ['la de más autonomía', 'las de más autonomía'],
  anos: ['la más reciente', 'las más recientes'],
};
const HIGH_SEAT: [string, string] = [
  'la de asiento más alto',
  'las de asiento más alto',
];

/** Parte de la lista a la que debe superar. Con menos, el dato no explica por qué va la primera. */
const NOTABLE = 0.8;

export const toFiles = (names: string) =>
  new Set(names.split(/\s+/).map((name) => `${name}.webp`));

/** Fotos grandes en las que se ve algo que no es de la moto: el soporte de una feria, un casco o alguien. */
export const CLUTTERED = toFiles(
  `benelli-trk502 bmw-f800gs bmw-f850gsadventure bmw-f900xr ducati-1299panigales
  ducati-monster900-1993 ducati-scrambler fantic-caballero500 honda-cbr900rrfireblade honda-cmx1100rebel honda-cr250r
  honda-xl750transalp kawasaki-kle500 ktm-1290superadventure ktm-250excf ktm-390duke-2017
  ktm-890adventure kymco-granddink125 mondial-hps-2017 peugeot-django-2014 peugeot-kisbeem125
  sym-fiddle125 sym-jetx125 vespa-gts125 voge-300rally voge-ds800xrally yamaha-xsr700 zontes-368g`,
);

/** Las que llevan un baúl, unas maletas o un calzo pequeño. Valen para su ficha, y no para abrir una lista. */
const EQUIPPED = toFiles(
  `bmw-c400gt bmw-r1250rt honda-adv350 honda-forza750 honda-sh300i honda-sh350i
  honda-st1100paneuropean kawasaki-versys1000 kawasaki-z1000sx kawasaki-z750 ktm-390duke ktm-rc390
  kymco-like125 kymco-peoples125 kymco-skytown125 kymco-superdink350 silence-s02 suzuki-vstrom650
  sym-symphonyst125 vespa-gts300 voge-ds525x voge-ds900x wottan-storm125 yamaha-tracer9gt`,
);

/** Indica si la foto se puede ver a lo grande: es suya, tiene definición y solo sale la moto. */
export const isShowable = ({ photo }: Pick<IndexedBike, 'photo'>) =>
  Boolean(
    photo?.large &&
      photo.of !== 'generation' &&
      !CLUTTERED.has(photo.file) &&
      !EQUIPPED.has(photo.file),
  );

const figureFor = (key: Key, bike: IndexedBike) =>
  key === 'ventas' ? bike.registrations : rangeOf(key).of(bike);

/** Por qué una moto va la primera de su lista, según los datos que la ordenan. */
export function whyFirst(
  bike: IndexedBike,
  bikes: IndexedBike[],
  weights: Weights,
): string {
  const top: string[] = [];
  const near: string[] = [];
  for (const [key, weight] of Object.entries(weights) as [Key, number][]) {
    const value = figureFor(key, bike);
    if (value === undefined) continue;
    const isHigh =
      (key === 'ventas' || Boolean(rangeOf(key).isDescending)) === weight > 0;
    const others = bikes.flatMap((one) =>
      one === bike ? [] : (figureFor(key, one) ?? []),
    );
    const worse = others.filter((one) =>
      isHigh ? one < value : one > value,
    ).length;
    const isBeaten = others.some((one) => (isHigh ? one > value : one < value));
    const [one, many] = key === 'asiento' && isHigh ? HIGH_SEAT : TITLES[key];
    if (worse === others.length) top.push(one);
    else if (!isBeaten || worse / others.length >= NOTABLE) near.push(many);
  }
  const parts = [
    top.length && `${joinList(top)} de la lista`,
    near.length && `de ${joinList(near)}${top.length ? '' : ' de la lista'}`,
  ].filter(Boolean);
  return parts.length ? `${capitalize(parts.join(' y '))}.` : '';
}

/** Cifra que ordena la lista, para ponerla en grande. */
export function markOf(bike: IndexedBike, weights: Weights) {
  const spec: FigureSpec | undefined = leadingFigure('mejores', weights);
  if (spec) return figureOf(spec, { specs: withRange(bike.specs) });
  return bike.registrations
    ? {
        label: 'Matriculadas',
        value: formatNumber(bike.registrations),
        unit: 'matriculadas',
      }
    : undefined;
}
