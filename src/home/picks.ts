/** Motos elegidas a mano para la portada y el comparador. */

/**
 * Moto que representa a cada tipo. Salen a la misma escala, por lo que están fotografiadas de lado y
 * tienen la altura del asiento. De cross no hay ninguna así.
 */
export const TYPE_FACES = [
  'honda-sh-mode-125-2014',
  'royal-enfield-super-meteor-650-2023',
  'ktm-1290-super-duke-r-2014',
  'kawasaki-ninja-zx-7r-1996',
  'bmw-f-750-gs-2018',
  'husqvarna-fe-350-2014',
  'triumph-bonneville-t100-2017',
  'bmw-r-1250-rt-2018',
  'bmw-s-1000-xr-2015',
  'ktm-690-smc-r-2019',
  'montesa-cota-4rt-260-2014',
];

/**
 * Moto de cada tramo de potencia en el mando de la portada, de menos a más. Están fotografiadas de
 * lado, porque salen a escala, y dos seguidas no comparten color, porque la pantalla toma el suyo.
 */
export const DIAL_FACES = [
  'vespa-et4-125-1996',
  'cagiva-mito-125-2000',
  'peugeot-pm-03-2024',
  'ktm-rc-390-2014',
  'bmw-g-650-gs-2011',
  'kawasaki-zxr400-1990',
  'ducati-monster-800-2003',
  'honda-cb650f-2014',
  'kawasaki-z750-2004',
  'suzuki-gsx-r750-2000',
  'kawasaki-ninja-zx-12r-2000',
  'ducati-1199-panigale-2012',
];

/**
 * Comparativa que recibe a quien abre el comparador vacío. Las dos están fotografiadas de lado, porque
 * salen a escala, y son de colores distintos.
 */
export const FEATURED_DUEL = ['honda-cb650f-2014', 'ducati-monster-797-2017'];

/** Comparativas entre motos del mismo tipo, fotografiadas de lado para verlas a la misma escala. */
export const DUELS: [string, string][] = [
  ['kawasaki-z650-2017', 'honda-cb750-hornet-2023'],
  ['honda-xl750-transalp-2023', 'yamaha-tenere-700-world-raid-2022'],
  ['kawasaki-ninja-650-2017', 'yamaha-yzf-r7-2022'],
  ['kawasaki-vulcan-s-2015', 'royal-enfield-super-meteor-650-2023'],
  ['sym-symphony-sr-125-2021', 'honda-sh-mode-125-2014'],
  ['yamaha-yzf-r6-1999', 'suzuki-gsx-r600-2001'],
];

/**
 * Direcciones que la actualización mensual no elimina. Las tres últimas se utilizan en los tests de
 * navegador.
 */
export const PINNED = [
  ...TYPE_FACES,
  ...DIAL_FACES,
  ...FEATURED_DUEL,
  ...DUELS.flat(),
  'kawasaki-z900-2017',
  'yamaha-mt-09-2017',
  'honda-crf1100l-africa-twin-2019',
];
