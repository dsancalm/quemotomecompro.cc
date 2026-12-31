import { z } from 'zod';

const CATEGORIES = [
  'naked',
  'sport',
  'sport-touring',
  'touring',
  'adventure',
  'custom',
  'classic',
  'scooter',
  'enduro',
  'cross',
  'trial',
  'supermoto',
] as const;
export type Category = (typeof CATEGORIES)[number];

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const between = (min: number, max: number) => z.number().min(min).max(max);

const specsSchema = z.strictObject({
  displacementCc: between(40, 8500).optional(),
  cylinders: z.int().min(1).max(8).optional(),
  engineLayout: z.enum(['inline', 'v', 'boxer']).optional(),
  cooling: z.enum(['air', 'oil', 'liquid']).optional(),
  finalDrive: z.enum(['chain', 'belt', 'shaft']).optional(),
  /** Potencia máxima. La nominal continua de las eléctricas no es comparable. */
  powerKw: between(1, 400).optional(),
  torqueNm: between(1, 1500).optional(),
  /** Peso en orden de marcha, con los líquidos y el depósito llenos. */
  weightKg: between(30, 700).optional(),
  dryWeightKg: between(30, 700).optional(),
  seatHeightMm: between(400, 1200).optional(),
  wheelbaseMm: between(700, 2600).optional(),
  tankL: between(1, 60).optional(),
  co2GKm: between(20, 400).optional(),
  /** Si la moto incluye co2GKm, el consumo se calcula a partir de él. */
  consumptionL100Km: between(0.5, 20).optional(),
  /** Autonomía de las eléctricas. */
  rangeKm: between(10, 1000).optional(),
  topSpeedKmh: between(20, 450).optional(),
  /** Precio de tarifa en Países Bajos cuando la moto era nueva. */
  priceEur: between(100, 500_000).optional(),
});

/**
 * Solo se admiten licencias que permiten publicar y adaptar la foto, sin las cláusulas NC ni ND.
 */
const reusableLicense = z
  .string()
  .regex(/^(CC0-1\.0|PDM-1\.0|CC-BY(-SA)?-\d\.\d(-[A-Z]{2,3})?)$/);

const photoSchema = z.strictObject({
  /** Nombre del fichero dentro de `public/photos/`. */
  file: z.string().regex(/^[a-z0-9-]+\.webp$/),
  author: z.string().min(1),
  license: reusableLicense,
  sourceUrl: z.url({ protocol: /^https$/ }),
});

const sourceSchema = z.strictObject({
  name: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  /** «Cita con enlace» identifica un dato suelto que el titular permite reproducir si se cita. */
  license: z.union([reusableLicense, z.literal('Cita con enlace')]),
});

/**
 * Una generación de un modelo, es decir, los años con la misma ficha según la fuente,
 * que pueden ser de matriculación y no de fabricación.
 */
export const bikeSchema = z
  .strictObject({
    id: slug,
    brand: z.string().min(1),
    model: z.string().min(1),
    yearFrom: z.int().min(1900).max(2100),
    yearTo: z.int().min(1990).max(2100),
    category: z.enum(CATEGORIES).optional(),
    fuel: z.enum(['gasoline', 'electric']),
    specs: specsSchema,
    /**
     * Unidades matriculadas en la fuente. Se utilizan para ordenar los resultados y para
     * desempatar.
     */
    registrations: z.int().positive().optional(),
    photo: photoSchema.optional(),
    sources: z.array(sourceSchema).min(1),
  })
  .refine((bike) => bike.yearFrom <= bike.yearTo, {
    error: 'yearFrom no puede ser posterior a yearTo',
    path: ['yearFrom'],
  })
  .refine(
    ({ fuel, specs }) =>
      fuel !== 'electric' ||
      !(
        specs.displacementCc ||
        specs.cylinders ||
        specs.engineLayout ||
        specs.tankL ||
        specs.co2GKm ||
        specs.consumptionL100Km
      ),
    { error: 'una eléctrica no tiene cilindros, depósito ni litros' },
  )
  .refine(
    ({ specs: { weightKg = Infinity, dryWeightKg = 0 } }) =>
      dryWeightKg <= weightKg,
    { error: 'no puede pesar más en seco que en orden de marcha' },
  )
  .refine(({ specs }) => specs.cylinders !== 1 || !specs.engineLayout, {
    error: 'un solo cilindro no tiene disposición',
  });

export type Bike = z.infer<typeof bikeSchema>;
export type Specs = Bike['specs'];
export type Photo = NonNullable<Bike['photo']>;

/**
 * Color del fondo de la moto, que es el matiz de su carrocería en grados de OKLCH, de 15 en 15. Si
 * casi no tiene pintura de color, `steel` corresponde a las blancas y plateadas y `grey`, a las
 * negras y grises.
 */
type Tone = number | 'steel' | 'grey';

/**
 * Foto sin fondo, con su ancho, su alto, los dos puntos (x, y) donde apoyan las ruedas y su color.
 */
export type Cutout = [
  width: number,
  height: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tone: Tone,
];

/** Datos que descarga el navegador para buscar y comparar. */
export type IndexedBike = Omit<Bike, 'sources' | 'photo'> & {
  photo?: Omit<Photo, 'sourceUrl'> & {
    /** La foto puede ser de otra generación o versión. */
    isShared?: true;
    /** Se sabe que la foto es de otra versión o de otra generación. */
    of?: 'version' | 'generation';
    /** Ancho de la copia de `public/photos/grande/`, si la hay. */
    large?: number;
    cutout?: Cutout;
  };
};
