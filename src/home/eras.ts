import type { ImageMetadata } from 'astro';
import type { Photo } from '~/catalog/schema';

const cutouts = import.meta.glob<{ default: ImageMetadata }>(
  '../assets/eras/*.webp',
  { eager: true },
);

type Credit = Omit<Photo, 'file'>;

const commons = (author: string, license: string, file: string): Credit => ({
  author,
  license,
  sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
});

/** El crédito va con el recorte: la foto de la ficha puede cambiar por otra. */
const CREDITS: Record<string, Credit> = {
  'honda-xl600v-transalp-1991': commons(
    'Cjp24',
    'CC-BY-SA-4.0',
    'Honda_Transalp_XL600V,_red.jpg',
  ),
  'honda-cbr900rr-fireblade-1992': commons(
    'PekePON',
    'CC-BY-SA-3.0',
    'Honda_CBR900RR_Fireblade_1992_cropped.jpg',
  ),
  'ducati-monster-900-1993': commons(
    'Maga dj',
    'CC-BY-SA-4.0',
    'Ducati_Monster_900_del_1993.jpg',
  ),
  'yamaha-yzf-r1-1998': commons(
    'Rainmaker47',
    'CC-BY-SA-4.0',
    '1998_Yamaha_YZF-R1_in_the_Yamaha_Communication_Plaza.JPG',
  ),
  'suzuki-sv650-1999': commons(
    'Arnaullv',
    'CC-BY-SA-4.0',
    'Suzuki_SV650_(K2_2002).jpg',
  ),
  'triumph-speed-triple-2005': commons(
    'DeFacto',
    'CC-BY-SA-4.0',
    'Triumph_Speed_Triple_1050_2011.jpg',
  ),
  'ducati-desmosedici-rr-2008': commons(
    'Thesupermat',
    'CC-BY-SA-4.0',
    'Paris_-_RM_auctions_-_20150204_-_Ducati_Desmosedici_RR_G8_-_2009_-_001.jpg',
  ),
  'yamaha-mt-07-2014': commons(
    'Mr.choppers',
    'CC-BY-SA-4.0',
    '2019_Yamaha_MT-07_in_Mat_Light_Gray_Met,_front_right.jpg',
  ),
  'honda-crf1100l-africa-twin-2019': commons(
    'Chanokchon',
    'CC-BY-SA-4.0',
    '2020_Honda_CRF1100L_Africa_Twin_MT.jpg',
  ),
  'yamaha-yzf-r9-2025': commons(
    'Chanokchon',
    'CC-BY-SA-4.0',
    '2025_Yamaha_YZF-R9.jpg',
  ),
};

export const ERAS = Object.entries(CREDITS).map(([id, credit]) => {
  const image = cutouts[`../assets/eras/${id}.webp`];
  if (!image) throw new Error(`Falta el recorte de ${id}`);
  return { id, credit, image: image.default };
});

/** Las que llevan su nombre en el mapa de peso y potencia. */
export const LANDMARKS = [
  'honda-pcx125-2021',
  'yamaha-mt-07-2014',
  'bmw-r-1300-gs-2023',
  'ducati-panigale-v4-2018',
];

/** Las dos que abren la comparativa de la portada; no se repiten en los años. */
export const DUEL = ['honda-cbr900rr-fireblade-1992', 'yamaha-yzf-r1-1998'];
