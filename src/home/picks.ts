/** Motos elegidas a mano para la portada y el índice de marcas. */

/** Moto que representa a cada tipo, fotografiada de lado para que se distinga. */
export const TYPE_FACES = [
  'kawasaki-z750-2004',
  'honda-sh125i-2013',
  'bmw-f-750-gs-2018',
  'honda-cbr500r-2013',
  'yamaha-xvs1100-drag-star-1999',
  'kawasaki-z1000sx-2011',
  'honda-st1100-pan-european-1990',
  'ktm-250-exc-f-2008',
  'ktm-690-smc-r-2019',
  'montesa-cota-4rt-260-2014',
  'triumph-bonneville-t100-2005',
  'honda-cr250r-1990',
];

/** Moto que representa a cada una de las marcas con más fichas. */
export const BRAND_FACES = [
  'honda-crf1100l-africa-twin-2019',
  'harley-davidson-forty-eight-2010',
  'yamaha-yzf-r1-1998',
  'kawasaki-z1000-2010',
  'ducati-scrambler-2015',
  'suzuki-gsx-s1000-2015',
  'triumph-trident-660-2021',
  'bmw-r-1300-gs-2023',
];

/** Comparativas habituales entre motos del mismo tipo y de precio parecido. */
export const DUELS: [string, string][] = [
  ['yamaha-mt-07-2014', 'kawasaki-z650-2017'],
  ['yamaha-tenere-700-2019', 'honda-xl750-transalp-2023'],
  ['honda-forza-350-2021', 'yamaha-xmax-300-2017'],
  ['yamaha-yzf-r1-1998', 'honda-cbr900rr-fireblade-1996'],
  ['piaggio-liberty-125-2016', 'sym-symphony-sr-125-2021'],
  ['ducati-monster-900-1993', 'suzuki-sv650-1999'],
];

/**
 * Direcciones que la actualización mensual no elimina. Las dos últimas se utilizan en los tests de
 * navegador.
 */
export const PINNED = [
  ...TYPE_FACES,
  ...BRAND_FACES,
  ...DUELS.flat(),
  'kawasaki-z900-2017',
  'yamaha-mt-09-2017',
];
