import type { Filters } from './filters';
import type { Weights } from './ranking';

export const GROUPS = [
  'Por uso',
  'Por carnet y estatura',
  'Por gasto',
  'Por motor',
  'Por época',
  'Récords',
] as const;

export interface List {
  slug: string;
  group: (typeof GROUPS)[number];
  title: string;
  /** Para quién es la lista, en una frase. */
  about: string;
  filters: Filters;
  /** Datos que deciden el orden y cuánto pesa cada uno, sobre 100. */
  weights: Weights;
}

export const LISTS: List[] = [
  {
    slug: 'para-ciudad',
    group: 'Por uso',
    title: 'Para la ciudad',
    about: 'Scooters y motos ligeras para moverse a diario y aparcar fácil.',
    filters: {
      tipo: ['scooter', 'naked'],
      cilindrada: [undefined, 350],
      anos: [2015, undefined],
    },
    weights: { ventas: 40, consumo: 35, peso: 25 },
  },
  {
    slug: 'para-viajar',
    group: 'Por uso',
    title: 'Para viajar lejos',
    about:
      'Motos de viaje con potencia de sobra para ir cargado y con pasajero.',
    filters: {
      tipo: ['touring', 'sport-touring', 'adventure'],
      potencia: [80, undefined],
      anos: [2010, undefined],
    },
    weights: { ventas: 50, potencia: 30, consumo: 20 },
  },
  {
    slug: 'para-curvas',
    group: 'Por uso',
    title: 'Para carreteras de curvas',
    about:
      'Naked, deportivas y supermotard ligeras para disfrutar en un puerto de montaña.',
    filters: {
      tipo: ['naked', 'sport', 'supermoto'],
      potencia: [65, undefined],
      peso: [undefined, 215],
      anos: [2010, undefined],
    },
    weights: { ventas: 40, peso: 30, potencia: 30 },
  },
  {
    slug: 'para-pistas',
    group: 'Por uso',
    title: 'Para pistas y caminos',
    about:
      'Trail de menos de 220 kg que no se atascan cuando se acaba el asfalto.',
    filters: {
      tipo: ['adventure'],
      peso: [undefined, 220],
      cilindrada: [250, undefined],
    },
    weights: { ventas: 50, peso: 50 },
  },
  {
    slug: 'para-el-monte',
    group: 'Por uso',
    title: 'Para el monte',
    about: 'Enduro, cross y trial: pocas matriculaciones y muy poco peso.',
    filters: { tipo: ['enduro', 'cross', 'trial'] },
    weights: { peso: 50, ventas: 50 },
  },
  {
    slug: 'para-pasear',
    group: 'Por uso',
    title: 'Para pasear sin prisa',
    about: 'Custom y clásicas de asiento bajo para ir tranquilo.',
    filters: { tipo: ['custom', 'classic'], anos: [2010, undefined] },
    weights: { ventas: 60, asiento: 40 },
  },
  {
    slug: 'primera-moto-a2',
    group: 'Por carnet y estatura',
    title: 'Primera moto grande con el A2',
    about:
      'Motos que se pueden llevar con el A2 sin limitarlas y que se quedan contigo años.',
    filters: {
      carnet: ['A2'],
      tipo: ['naked', 'sport', 'adventure', 'custom', 'classic'],
      cilindrada: [300, undefined],
      anos: [2013, undefined],
    },
    weights: { ventas: 50, potencia: 25, peso: 25 },
  },
  {
    slug: 'con-carnet-de-coche',
    group: 'Por carnet y estatura',
    title: 'Con el carnet de coche',
    about:
      'Motos de 125 que se pueden llevar en España con el B y tres años de antigüedad.',
    filters: { carnet: ['A1'], energia: ['gasoline'], anos: [2015, undefined] },
    weights: { ventas: 60, consumo: 40 },
  },
  {
    slug: 'asiento-bajo',
    group: 'Por carnet y estatura',
    title: 'Con el asiento bajo',
    about:
      'Asiento a 780 mm o menos y más de 45 CV, para llegar bien al suelo.',
    filters: { asiento: [undefined, 780], potencia: [45, undefined] },
    weights: { asiento: 50, ventas: 50 },
  },
  {
    slug: 'para-gente-alta',
    group: 'Por carnet y estatura',
    title: 'Para gente alta',
    about: 'Asiento a 850 mm o más, para no llevar las rodillas encogidas.',
    filters: {
      asiento: [850, undefined],
      tipo: ['adventure', 'naked', 'supermoto', 'sport-touring', 'touring'],
    },
    weights: { ventas: 60, asiento: -40 },
  },
  {
    slug: 'ligeras-y-manejables',
    group: 'Por carnet y estatura',
    title: 'Ligeras y fáciles de mover',
    about:
      'De más de 250 cc y menos de 170 kg, para maniobrar sin esfuerzo en parado.',
    filters: {
      cilindrada: [250, undefined],
      peso: [undefined, 170],
      tipo: ['naked', 'sport', 'adventure', 'classic', 'custom', 'scooter'],
    },
    weights: { peso: 50, ventas: 50 },
  },
  {
    slug: 'gastan-poco',
    group: 'Por gasto',
    title: 'Las que menos gastan',
    about: 'De más de 300 cc y con menos de 4 litros a los 100.',
    filters: { cilindrada: [300, undefined], consumo: [undefined, 4] },
    weights: { consumo: 60, ventas: 40 },
  },
  {
    slug: 'mucha-autonomia',
    group: 'Por gasto',
    title: 'Más de 400 km sin repostar',
    about: 'La autonomía sale del depósito y del consumo homologado.',
    filters: { autonomia: [400, undefined], energia: ['gasoline'] },
    weights: { autonomia: 60, ventas: 40 },
  },
  {
    slug: 'nuevas-baratas',
    group: 'Por gasto',
    title: 'Más de 300 cc por menos de 6.000 €',
    about:
      'El precio es la tarifa de nueva en Países Bajos: sirve para comparar, no como oferta.',
    filters: {
      cilindrada: [300, undefined],
      precio: [undefined, 6000],
      anos: [2015, undefined],
    },
    weights: { precio: 50, ventas: 50 },
  },
  {
    slug: 'mucha-moto-por-poco',
    group: 'Por gasto',
    title: 'Mucha potencia por menos de 10.000 €',
    about: 'Al menos 70 CV con una tarifa de nueva por debajo de 10.000 €.',
    filters: {
      potencia: [70, undefined],
      precio: [undefined, 10_000],
      anos: [2013, undefined],
    },
    weights: { potencia: 40, precio: 30, ventas: 30 },
  },
  {
    slug: 'electricas',
    group: 'Por gasto',
    title: 'Eléctricas',
    about: 'Motos y scooters eléctricos, de los de 45 km/h a los de autopista.',
    filters: { energia: ['electric'] },
    weights: { ventas: 60, velocidad: 40 },
  },
  {
    slug: 'monocilindricas',
    group: 'Por motor',
    title: 'Monocilíndricas con carácter',
    about:
      'Un solo cilindro de más de 350 cc: sencillas y con mucho empuje abajo.',
    filters: {
      cilindros: ['1'],
      cilindrada: [350, undefined],
      tipo: ['naked', 'classic', 'adventure', 'supermoto', 'custom'],
    },
    weights: { ventas: 60, peso: 40 },
  },
  {
    slug: 'bicilindricas-medias',
    group: 'Por motor',
    title: 'Bicilíndricas de media cilindrada',
    about:
      'Dos cilindros de 600 a 900 cc: el término medio que sirve para casi todo.',
    filters: {
      cilindros: ['2'],
      cilindrada: [600, 900],
      anos: [2010, undefined],
    },
    weights: { ventas: 60, peso: 40 },
  },
  {
    slug: 'tricilindricas',
    group: 'Por motor',
    title: 'Tricilíndricas',
    about:
      'Tres cilindros: el empuje de una bicilíndrica y el estirón de una de cuatro.',
    filters: { cilindros: ['3'] },
    weights: { ventas: 60, potencia: 40 },
  },
  {
    slug: 'cuatro-cilindros',
    group: 'Por motor',
    title: 'Naked de cuatro cilindros',
    about: 'Cuatro cilindros sin carenado, suaves y con mucha potencia arriba.',
    filters: { cilindros: ['4'], tipo: ['naked'] },
    weights: { ventas: 60, potencia: 40 },
  },
  {
    slug: 'motor-en-v',
    group: 'Por motor',
    title: 'Con el motor en V',
    about:
      'De las SV a las Ducati, con más de 60 CV. Las custom tienen su propia lista.',
    filters: {
      disposicion: ['v'],
      potencia: [60, undefined],
      tipo: ['naked', 'sport', 'sport-touring', 'adventure', 'touring'],
    },
    weights: { ventas: 60, potencia: 40 },
  },
  {
    slug: 'con-cardan',
    group: 'Por motor',
    title: 'Sin cadena que engrasar',
    about: 'Transmisión por cardán, que apenas pide mantenimiento.',
    filters: { transmision: ['shaft'] },
    weights: { ventas: 70, peso: 30 },
  },
  {
    slug: 'novedades',
    group: 'Por época',
    title: 'Lanzadas desde 2024',
    about: 'Los modelos y generaciones más recientes del catálogo.',
    filters: { anos: [2024, undefined], cilindrada: [300, undefined] },
    weights: { anos: 50, ventas: 50 },
  },
  {
    slug: 'deportivas-de-los-90',
    group: 'Por época',
    title: 'Deportivas de los noventa',
    about: 'Las que colgaban en la pared de la habitación, con más de 60 CV.',
    filters: { tipo: ['sport'], anos: [1990, 1999], potencia: [60, undefined] },
    weights: { potencia: 60, ventas: 40 },
  },
  {
    slug: 'los-2000',
    group: 'Por época',
    title: 'Las naked de los 2000',
    about:
      'Las que llenaron la calle entre 2000 y 2009, ahora de segunda mano.',
    filters: { tipo: ['naked'], anos: [2000, 2009], potencia: [60, undefined] },
    weights: { ventas: 60, potencia: 40 },
  },
  {
    slug: 'custom-grandes',
    group: 'Por época',
    title: 'Custom de más de 1.000 cc',
    about: 'Mucho par, mucho metal y todas las décadas mezcladas.',
    filters: { tipo: ['custom'], cilindrada: [1000, undefined] },
    weights: { ventas: 60, cilindrada: 40 },
  },
  {
    slug: 'mas-vendidas',
    group: 'Récords',
    title: 'Las más vendidas',
    about:
      'Por matriculaciones en España y Países Bajos. Las recientes pesan más que las descatalogadas.',
    filters: {},
    weights: { ventas: 100 },
  },
  {
    slug: 'mas-potentes',
    group: 'Récords',
    title: 'Las más potentes',
    about: 'Más de 150 CV, ordenadas de más a menos potencia.',
    filters: { potencia: [150, undefined] },
    weights: { potencia: 100 },
  },
  {
    slug: 'mas-rapidas',
    group: 'Récords',
    title: 'Las más rápidas',
    about: 'Con 250 km/h o más de velocidad máxima declarada.',
    filters: { velocidad: [250, undefined] },
    weights: { velocidad: 100 },
  },
  {
    slug: 'potentes-y-ligeras',
    group: 'Récords',
    title: 'Más de 100 CV y menos de 200 kg',
    about: 'La combinación más difícil de encontrar.',
    filters: { potencia: [100, undefined], peso: [undefined, 200] },
    weights: { potencia: 50, peso: 50 },
  },
];
