import type { Specs } from '../src/catalog/schema.ts';

/**
 * Datos de una fuente abierta que otras fichas publicadas desmienten y ninguna
 * regla general detecta. Se dejan vacíos: el correcto solo entra si lo da otra fuente.
 */
export const ERRATA: Record<string, (keyof Specs)[]> = {
  'bmw-f-800-gs-2008': ['seatHeightMm'],
  'ducati-monster-1000-2003': ['powerKw'],
  'harley-davidson-street-750-2014': ['seatHeightMm'],
  'honda-crf450r-2002': ['seatHeightMm'],
  'honda-dn-01-2008': ['seatHeightMm'],
  'suzuki-v-strom-650-2004': ['wheelbaseMm'],
  // La Tracer se matriculó con el mismo nombre y pesa 19 kg más.
  'yamaha-mt-09-2015': ['weightKg'],
  'yamaha-xv1600a-wild-star-1999': ['weightKg', 'dryWeightKg'],
  'yamaha-xv1600a-wild-star-2001': ['weightKg', 'dryWeightKg'],
};
