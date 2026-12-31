import { mmPerPixel } from '~/bike/scale';
import { catalog, indexed, photoNotice } from '~/catalog';
import { miniOf, pictureOf } from '~/catalog/drawings';
import type { IndexedBike } from '~/catalog/schema';
import { CHOICES, select } from '~/explore/filters';
import { GROUPS, LISTS } from '~/explore/lists';
import { brandsOf, typesOf } from '~/find/groups';
import { TYPE_FACES } from '~/home/picks';

/** Las mismas motos que en la portada. La portada no enseña ninguna de cross, porque no están de lado. */
export const FACES = [...TYPE_FACES, 'honda-cr250r-1990'];
/** Una de cada marca, fotografiada de lado y de un color distinto al de las vecinas. */
const BRAND_FACES = [
  'honda-cbr1000rr-fireblade-2004',
  'harley-davidson-street-glide-special-2019',
  'yamaha-xsr700-2017',
  'kawasaki-z650-2017',
  'suzuki-gsr600-2006',
  'bmw-r-1200-gs-2013',
  'ducati-monster-797-2017',
  'triumph-street-triple-2007',
];
/** Una de cada grupo de listas. Si deja de estar en él, se cambia sola. */
const GROUP_FACES = [
  'husqvarna-701-supermoto-2017',
  'husqvarna-vitpilen-401-2018',
  'honda-cb500-hornet-2024',
  'harley-davidson-sport-glide-2018',
  'yamaha-yzf-r6-1999',
  'ducati-superleggera-v4-2020',
];

const lengthOf = (bike: IndexedBike) =>
  (mmPerPixel(bike) ?? 0) * (bike.photo?.cutout?.[0] ?? 0);
/** Largo de la mayor moto de los menús, en milímetros. Las demás se dibujan en proporción. */
const LONGEST = 2500;
/** Ancho de las que no están de lado, que no se pueden medir. */
const UNMEASURED = 85;

const draw = (bike: IndexedBike) => ({
  src: miniOf(pictureOf(bike)),
  width: bike.photo?.cutout?.[0],
  height: bike.photo?.cutout?.[1],
  wide:
    Math.min(100, Math.round((lengthOf(bike) / LONGEST) * 100)) || UNMEASURED,
});

/** Si tras una actualización falta la moto elegida, se usa la más matriculada de las que se pueden medir. */
function pick(faces: string[], isOne: (bike: IndexedBike) => boolean) {
  const bikes = indexed.filter((bike) => bike.photo?.cutout && isOne(bike));
  const best =
    bikes.find(({ id }) => faces.includes(id)) ??
    bikes
      .filter(lengthOf)
      .sort((a, b) => (b.registrations ?? 0) - (a.registrations ?? 0))[0] ??
    bikes[0];
  return best && draw(best);
}

export const brands = brandsOf(indexed);

/** Las que salen con su moto en el menú, que son las que tienen más motos. */
export const topBrands = brands.slice(0, BRAND_FACES.length).map((brand) => ({
  ...brand,
  face: pick(BRAND_FACES, (bike) => bike.brand === brand.name),
}));

export const types = typesOf(indexed).map(({ type, count }) => ({
  type,
  name: CHOICES.tipo.name(type),
  count,
  face: pick(FACES, ({ category }) => category === type),
}));

/** Cada grupo, con una moto de sus listas. */
export const groups = GROUPS.map((name, at) => {
  const lists = LISTS.filter(({ group }) => group === name);
  const inside = new Set(
    lists.flatMap(({ filters }) => select(indexed, filters).bikes),
  );
  return {
    name,
    lists,
    face: pick(GROUP_FACES.slice(at, at + 1), (bike) => inside.has(bike)),
  };
});

/** Cifras de la web entera, para el pie. */
export const totals = {
  bikes: indexed.length,
  photos: indexed.filter(({ photo }) => photo).length,
  /** Las que llevan en su ficha el aviso de que la foto no es de esa moto o puede no serlo. */
  unsure: catalog.filter(photoNotice).length,
};

/** Búsquedas frecuentes que no son un tipo de moto. */
export const shortcuts = [
  { path: 'carnet=A2', text: 'Para el carnet A2' },
  { path: 'carnet=A1', text: 'Para el A1 o el B' },
  { path: 'energia=electric', text: 'Eléctricas' },
  { path: 'asiento=-780', text: 'Asiento a 780 mm o menos' },
  { path: 'anos=2025-', text: 'A la venta desde 2025' },
];
