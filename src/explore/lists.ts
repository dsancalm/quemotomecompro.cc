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
  /**
   * Lo que la distingue, para reconocerla sin leer: una cifra con su unidad o una palabra. Los
   * récords enseñan la cifra de su primera moto.
   */
  mark?: [value: string, unit?: string];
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
    mark: ['350', 'cc como máximo'],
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
    mark: ['80', 'CV o más'],
    filters: {
      tipo: ['touring', 'sport-touring', 'adventure'],
      potencia: [80, undefined],
      anos: [2010, undefined],
    },
    weights: { ventas: 70, potencia: 15, consumo: 15 },
  },
  {
    slug: 'para-curvas',
    group: 'Por uso',
    title: 'Para carreteras de curvas',
    about:
      'Naked, deportivas y supermoto de 65 a 130\u00a0CV que no pasan de 215\u00a0kg.',
    mark: ['65–130', 'CV'],
    filters: {
      tipo: ['naked', 'sport', 'supermoto'],
      potencia: [65, 130],
      peso: [undefined, 215],
      anos: [2010, undefined],
    },
    weights: { ventas: 50, peso: 50 },
  },
  {
    slug: 'para-pistas',
    group: 'Por uso',
    title: 'Para pistas y caminos',
    about:
      'Trail de 250\u00a0cc o más y hasta 220\u00a0kg, para salir del asfalto.',
    mark: ['220', 'kg como máximo'],
    filters: {
      tipo: ['adventure'],
      peso: [undefined, 220],
      cilindrada: [250, undefined],
    },
    weights: { ventas: 40, peso: 30, asiento: -30 },
  },
  {
    slug: 'para-el-monte',
    group: 'Por uso',
    title: 'Para el monte',
    about: 'Enduro, cross y trial, casi todas ligeras.',
    mark: ['Monte'],
    filters: { tipo: ['enduro', 'cross', 'trial'] },
    weights: { peso: 50, ventas: 50 },
  },
  {
    slug: 'para-pasear',
    group: 'Por uso',
    title: 'Para pasear sin prisa',
    about: 'Custom y clásicas para ir tranquilo.',
    mark: ['Custom'],
    filters: {
      tipo: ['custom', 'classic'],
      cilindrada: [250, undefined],
      anos: [2010, undefined],
    },
    weights: { ventas: 80, asiento: 20 },
  },
  {
    slug: 'primera-moto-a2',
    group: 'Por carnet y estatura',
    title: 'Primera moto grande con el A2',
    about: 'Motos de 300\u00a0cc o más que se llevan con el A2 sin limitarlas.',
    mark: ['A2'],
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
      'Gasolina de hasta 125\u00a0cc y 15\u00a0CV. En España basta el B con tres años de carnet.',
    mark: ['B'],
    filters: { carnet: ['A1'], energia: ['gasoline'], anos: [2015, undefined] },
    weights: { ventas: 60, consumo: 40 },
  },
  {
    slug: 'asiento-bajo',
    group: 'Por carnet y estatura',
    title: 'Con el asiento bajo',
    about:
      'Asiento a 790\u00a0mm o menos, 45\u00a0CV o más y hasta 230\u00a0kg, para llegar bien al suelo.',
    mark: ['790', 'mm como máximo'],
    filters: {
      asiento: [undefined, 790],
      potencia: [45, undefined],
      peso: [undefined, 230],
    },
    weights: { ventas: 70, asiento: 30 },
  },
  {
    slug: 'para-gente-alta',
    group: 'Por carnet y estatura',
    title: 'Para gente alta',
    about: 'Asiento a 850 mm o más, para no llevar las rodillas encogidas.',
    mark: ['850', 'mm o más'],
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
      'De 250\u00a0cc o más y hasta 170\u00a0kg, para maniobrar sin esfuerzo en parado.',
    mark: ['170', 'kg como máximo'],
    filters: {
      cilindrada: [250, undefined],
      peso: [undefined, 170],
      tipo: ['naked', 'sport', 'classic', 'custom', 'scooter'],
    },
    weights: { ventas: 70, peso: 30 },
  },
  {
    slug: 'gastan-poco',
    group: 'Por gasto',
    title: 'Las que menos gastan',
    about: 'De 300\u00a0cc o más y hasta 4 litros a los 100.',
    mark: ['4', 'litros a los 100'],
    filters: { cilindrada: [300, undefined], consumo: [undefined, 4] },
    weights: { consumo: 60, ventas: 40 },
  },
  {
    slug: 'mucha-autonomia',
    group: 'Por gasto',
    title: '400\u00a0km o más sin repostar',
    about: 'La autonomía sale del depósito y del consumo homologado.',
    mark: ['400', 'km o más'],
    filters: {
      autonomia: [400, undefined],
      energia: ['gasoline'],
      cilindrada: [250, undefined],
    },
    weights: { autonomia: 60, ventas: 40 },
  },
  {
    slug: 'nuevas-baratas',
    group: 'Por gasto',
    title: '300\u00a0cc o más por menos de 6500\u00a0€',
    about:
      'El precio es la tarifa de nueva en Países Bajos y solo sirve para comparar.',
    mark: ['6500', '€ como máximo'],
    filters: {
      cilindrada: [300, undefined],
      precio: [undefined, 6500],
      anos: [2025, undefined],
    },
    weights: { precio: 50, ventas: 50 },
  },
  {
    slug: 'mucha-moto-por-poco',
    group: 'Por gasto',
    title: 'Mucha potencia por menos de 10.000\u00a0€',
    about:
      'Al menos 70\u00a0CV con una tarifa de nueva de hasta 10.000\u00a0€.',
    mark: ['70', 'CV o más'],
    filters: {
      potencia: [70, undefined],
      precio: [undefined, 10_000],
      anos: [2025, undefined],
    },
    weights: { potencia: 30, precio: 30, ventas: 40 },
  },
  {
    slug: 'electricas',
    group: 'Por gasto',
    title: 'Eléctricas',
    about:
      'Motos y scooters eléctricas, desde las de 45\u00a0km/h hasta las que valen para autopista.',
    mark: ['0', 'litros'],
    filters: { energia: ['electric'] },
    weights: { ventas: 80, velocidad: 20 },
  },
  {
    slug: 'monocilindricas',
    group: 'Por motor',
    title: 'Monocilíndricas de 350\u00a0cc o más',
    about: 'Motos de un solo cilindro, sencillas y con mucho empuje abajo.',
    mark: ['1', 'cilindro'],
    filters: {
      cilindros: ['1'],
      // Las motos que se conocen como de 350 cc tienen 346 o 349.
      cilindrada: [340, undefined],
      tipo: ['naked', 'classic', 'adventure', 'supermoto', 'custom'],
    },
    weights: { ventas: 80, peso: 20 },
  },
  {
    slug: 'bicilindricas-medias',
    group: 'Por motor',
    title: 'Bicilíndricas de media cilindrada',
    about:
      'Motos de dos cilindros de 600 a 900\u00a0cc, un término medio que sirve para casi todo.',
    mark: ['2', 'cilindros'],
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
    about: 'Motos de tres cilindros, de la Street Triple a la MT-09.',
    mark: ['3', 'cilindros'],
    filters: { cilindros: ['3'] },
    weights: { ventas: 80, potencia: 20 },
  },
  {
    slug: 'cuatro-cilindros',
    group: 'Por motor',
    title: 'Naked de cuatro cilindros',
    about: 'Cuatro cilindros sin carenado, suaves y con mucha potencia arriba.',
    mark: ['4', 'cilindros'],
    filters: { cilindros: ['4'], tipo: ['naked'] },
    weights: { ventas: 60, potencia: 40 },
  },
  {
    slug: 'motor-en-v',
    group: 'Por motor',
    title: 'Con el motor en V',
    about:
      'De las SV a las Ducati, con 60\u00a0CV o más. Las custom tienen su propia lista.',
    mark: ['V'],
    filters: {
      disposicion: ['v'],
      potencia: [60, undefined],
      tipo: ['naked', 'sport', 'sport-touring', 'adventure', 'touring'],
    },
    weights: { ventas: 80, potencia: 20 },
  },
  {
    slug: 'con-cardan',
    group: 'Por motor',
    title: 'Con transmisión por cardán',
    about: 'Sin cadena que engrasar ni tensar.',
    mark: ['Cardán'],
    filters: { transmision: ['shaft'] },
    weights: { ventas: 70, peso: 30 },
  },
  {
    slug: 'lo-mas-nuevo',
    group: 'Por época',
    title: 'Lo más nuevo',
    about:
      'De 300\u00a0cc o más. Primero, las que empezaron a matricularse más tarde.',
    mark: ['2024', 'o después'],
    filters: { anos: [2024, undefined], cilindrada: [300, undefined] },
    weights: { anos: 90, ventas: 10 },
  },
  {
    slug: 'deportivas-de-los-90',
    group: 'Por época',
    title: 'Deportivas de los noventa',
    about: 'Deportivas a la venta entre 1990 y 1999, con 60\u00a0CV o más.',
    mark: ['1990', 'a 1999'],
    filters: { tipo: ['sport'], anos: [1990, 1999], potencia: [60, undefined] },
    weights: { ventas: 70, potencia: 30 },
  },
  {
    slug: 'los-2000',
    group: 'Por época',
    title: 'Las naked de los 2000',
    about:
      'Naked de 60\u00a0CV o más a la venta entre 2000 y 2006, ahora de segunda mano.',
    mark: ['2000', 'a 2006'],
    filters: { tipo: ['naked'], anos: [2000, 2006], potencia: [60, undefined] },
    weights: { ventas: 80, potencia: 20 },
  },
  {
    slug: 'custom-grandes',
    group: 'Por motor',
    title: 'Custom de 1000\u00a0cc o más',
    about: 'Custom de gran cilindrada de todas las épocas.',
    mark: ['1000', 'cc o más'],
    filters: { tipo: ['custom'], cilindrada: [1000, undefined] },
    weights: { ventas: 60, cilindrada: 40 },
  },
  {
    slug: 'mas-vendidas',
    group: 'Récords',
    title: 'Las más vendidas',
    about:
      'Por matriculaciones en España y Países Bajos. Las motos recientes cuentan más que las descatalogadas.',
    filters: {},
    weights: { ventas: 100 },
  },
  {
    slug: 'mas-potentes',
    group: 'Récords',
    title: 'Las más potentes',
    about:
      'Desde 150\u00a0CV. Primero va una generación de cada modelo, de más a menos potencia.',
    filters: { potencia: [150, undefined] },
    weights: { potencia: 100 },
  },
  {
    slug: 'mas-rapidas',
    group: 'Récords',
    title: 'Las más rápidas',
    about: 'Con 250\u00a0km/h o más de velocidad máxima declarada.',
    filters: { velocidad: [250, undefined] },
    weights: { velocidad: 100 },
  },
  {
    slug: 'potentes-y-ligeras',
    group: 'Récords',
    title: '100\u00a0CV o más y hasta 200\u00a0kg',
    about: 'Primero van las que tienen más potencia y menos peso.',
    filters: { potencia: [100, undefined], peso: [undefined, 200] },
    weights: { potencia: 50, peso: 50 },
  },
];
