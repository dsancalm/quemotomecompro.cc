import type { Bike, Specs } from '../src/catalog/schema.ts';

/**
 * Datos de una fuente abierta que otras fichas publicadas desmienten y ninguna
 * regla general detecta. Se dejan vacíos: el correcto solo entra si lo da otra fuente.
 */
const ERRATA: Record<string, (keyof Specs)[]> = {
  'bmw-f-800-gs-2008': ['seatHeightMm'],
  'bmw-hp4-2012': ['cooling'],
  'bmw-k-100-lt-1990': ['cooling'],
  'ducati-998-2002': ['powerKw'],
  'ducati-monster-1000-2003': ['powerKw'],
  // La mitad son S4R matriculadas como «MONSTER».
  'ducati-monster-1000-2005': ['powerKw'],
  'ducati-multistrada-950-2016': ['cooling'],
  'harley-davidson-street-750-2014': ['seatHeightMm'],
  'honda-crf450r-2002': ['seatHeightMm'],
  'honda-dn-01-2008': ['seatHeightMm'],
  'honda-forza-300-2013': ['seatHeightMm'],
  // 60 y 43 kW en unas altas y 45 y 24 en otras de la misma moto.
  'honda-nt650-hawk-gt-1991': ['powerKw'],
  'honda-vf750c-magna-1990': ['powerKw'],
  'honda-xl600v-transalp-1990': ['engineLayout'],
  'honda-xl600v-transalp-1991': ['engineLayout'],
  'indian-chief-2004': ['powerKw'],
  'kawasaki-zxr400-1991': ['topSpeedKmh'],
  'ktm-390-duke-2013': ['tankL'],
  // Es el de una sola moto importada, y supera al de la DTX 350.
  'kymco-dtx-125-2022': ['priceEur'],
  'norton-commander-1988': ['tankL'],
  'suzuki-gn125-1991': ['powerKw'],
  'suzuki-intruder-1500-lc-1997': ['finalDrive'],
  'suzuki-sv650-1999': ['topSpeedKmh'],
  'suzuki-ts50x-1984': ['displacementCc'],
  'suzuki-v-strom-650-2004': ['wheelbaseMm'],
  'triumph-bonneville-t100-2003': ['powerKw'],
  'triumph-scrambler-900-2020': ['cooling'],
  'yamaha-fzr600r-1994': ['topSpeedKmh'],
  // La Tracer se matriculó con el mismo nombre y pesa 19 kg más.
  'yamaha-mt-09-2015': ['weightKg'],
  'yamaha-xjr400-1993': ['tankL'],
  'yamaha-xt500-1990': ['powerKw'],
  'yamaha-xv1600a-wild-star-1999': ['weightKg', 'dryWeightKg'],
  'yamaha-xv1600a-wild-star-2001': ['weightKg', 'dryWeightKg'],
  'yamaha-yzf-r6-1999': ['topSpeedKmh'],
};

/** Va por la dirección publicada, que no cambia aunque cambie el primer año. */
export function withoutErrata(bike: Bike): Bike {
  const specs = { ...bike.specs };
  for (const wrong of ERRATA[bike.id] ?? []) delete specs[wrong];
  return { ...bike, specs };
}
