import { z } from 'zod';

export const CATEGORIES = [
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

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const positive = z.number().positive();

const specsSchema = z.strictObject({
  displacementCc: positive.optional(),
  cylinders: z.int().positive().optional(),
  engineLayout: z.enum(['single', 'inline', 'v', 'boxer']).optional(),
  cooling: z.enum(['air', 'oil', 'liquid']).optional(),
  finalDrive: z.enum(['chain', 'belt', 'shaft']).optional(),
  powerKw: positive.optional(),
  torqueNm: positive.optional(),
  /** En orden de marcha, con los líquidos y el depósito llenos. */
  weightKg: positive.optional(),
  dryWeightKg: positive.optional(),
  seatHeightMm: positive.optional(),
  wheelbaseMm: positive.optional(),
  tankL: positive.optional(),
  consumptionL100Km: positive.optional(),
  topSpeedKmh: positive.optional(),
  abs: z.boolean().optional(),
  /** Precio de tarifa cuando era nueva. */
  priceEur: positive.optional(),
});

/** Solo licencias que permiten publicar y adaptar la foto: sin NC ni ND. */
const photoLicense = z
  .string()
  .regex(/^(CC0-1\.0|PDM-1\.0|CC-BY(-SA)?-\d\.\d(-[A-Z]{2,3})?)$/);

const photoSchema = z.strictObject({
  /** Nombre del fichero dentro de `public/photos/`. */
  file: z.string().regex(/^[a-z0-9-]+\.(avif|webp|jpg)$/),
  author: z.string().min(1),
  license: photoLicense,
  sourceUrl: z.url({ protocol: /^https$/ }),
});

const sourceSchema = z.strictObject({
  name: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  license: z.string().min(1),
});

/**
 * Una generación de un modelo: los años con la misma ficha según la fuente,
 * que pueden ser de matriculación y no de fabricación.
 */
export const bikeSchema = z
  .strictObject({
    id: slug,
    brand: z.string().min(1),
    model: z.string().min(1),
    yearFrom: z.int().min(1900).max(2026),
    yearTo: z.int().min(1990).max(2026),
    category: z.enum(CATEGORIES).optional(),
    fuel: z.enum(['gasoline', 'electric', 'diesel']),
    specs: specsSchema,
    /** Unidades matriculadas en la fuente; desempata y ordena resultados. */
    registrations: z.int().positive().optional(),
    photo: photoSchema.optional(),
    sources: z.array(sourceSchema).min(1),
  })
  .refine((bike) => bike.yearFrom <= bike.yearTo, {
    error: 'yearFrom no puede ser posterior a yearTo',
    path: ['yearFrom'],
  });

export type Bike = z.infer<typeof bikeSchema>;
export type Specs = Bike['specs'];
export type Category = (typeof CATEGORIES)[number];

/** Lo que descarga el navegador para buscar y comparar. */
export type IndexedBike = Omit<Bike, 'sources' | 'photo'> & { photo?: string };
