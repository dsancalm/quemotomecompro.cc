import type { Bike, Specs } from '../src/catalog/schema.ts';

/**
 * Datos de una fuente abierta que otras fichas publicadas desmienten y ninguna
 * regla general detecta. Se dejan vacíos: el correcto solo entra si lo da otra fuente.
 */
const ERRATA: Record<string, (keyof Specs)[]> = {
  'aprilia-caponord-1200-rally-2015': ['co2GKm', 'consumptionL100Km'],
  'aprilia-rsv4-2009': ['torqueNm'],
  'aprilia-shiver-750-2007': ['co2GKm', 'consumptionL100Km'],
  // Las altas con el nombre TUONO dan 245, no 273.
  'aprilia-tuono-1000-2003': ['topSpeedKmh'],
  // La RSV 1000 R, con el mismo motor, da 107; el asiento, según la fuente, de 810 a 840.
  'aprilia-tuono-1000-2007': ['torqueNm', 'seatHeightMm'],
  // Lleva sumado al conductor: vacía pesa 174.
  'bajaj-pulsar-ns400z-2025': ['weightKg'],
  // Casi todas son la versión francesa, limitada a 106 CV: el nombre dice 160.
  'benelli-tnt-1130-r-160-2010': ['powerKw'],
  'bmw-f-800-gs-2008': ['seatHeightMm'],
  'bmw-hp4-2012': ['cooling'],
  'bmw-k-100-lt-1990': ['cooling'],
  // La Wikipedia francesa da los mismos 24 litros y 192 kg a las cuatro. Y no son
  // solo de aire: como la R 1100, también de aceite.
  'bmw-r-850-c-1999': ['tankL', 'dryWeightKg', 'cooling'],
  'bmw-r-850-gs-1998': ['tankL', 'dryWeightKg', 'cooling'],
  'bmw-r-850-r-1100-1994-848cc': ['tankL', 'dryWeightKg', 'cooling'],
  'bmw-r-850-r-1994': ['cooling'],
  'bmw-r-850-rt-1996': ['tankL', 'dryWeightKg', 'cooling'],
  'ducati-1199-panigale-2012': ['torqueNm'],
  'ducati-998-2002': ['powerKw'],
  // La velocidad es la de la S4R.
  'ducati-monster-1000-2003': ['powerKw', 'topSpeedKmh'],
  // La mitad son S4R matriculadas como «MONSTER».
  'ducati-monster-1000-2005': ['powerKw'],
  'ducati-multistrada-950-2016': ['cooling'],
  // Las demás Panigale R dan 299.
  'ducati-panigale-r-2015': ['topSpeedKmh'],
  // La de 2021 da 157,5 kW y 299 km/h.
  'ducati-panigale-v4-sp-2022': ['powerKw', 'topSpeedKmh'],
  'harley-davidson-cross-bones-2012': ['powerKw'],
  // Toda la familia da entre 175 y 180.
  'harley-davidson-road-glide-2019': ['topSpeedKmh'],
  'harley-davidson-street-750-2014': ['seatHeightMm'],
  'honda-crf450r-2002': ['seatHeightMm'],
  'honda-dn-01-2008': ['seatHeightMm'],
  'honda-forza-300-2013': ['seatHeightMm'],
  // 60 y 43 kW en unas altas y 45 y 24 en otras de la misma moto.
  'honda-nt650-hawk-gt-1991': ['powerKw'],
  'honda-vf750c-magna-1990': ['powerKw'],
  'honda-xl600v-transalp-1990': ['engineLayout'],
  'honda-xl600v-transalp-1991': ['engineLayout'],
  'hyosung-comet-2010': ['priceEur'],
  'indian-chief-2004': ['powerKw'],
  // Todas las generaciones tienen 770 mm y 16 litros.
  'honda-nsr250r-1990': ['seatHeightMm', 'tankL'],
  // La GPz400 era de aire y la GPZ400R, de agua: el registro no dice cuál es.
  'kawasaki-gpz400-1992': ['cooling'],
  // El mismo que en 2015 y 2016, sin impuestos.
  'kawasaki-klx250-2009': ['priceEur'],
  // Es el de una sola moto, limitada a 25 kW.
  'kawasaki-zephyr-550-1990': ['topSpeedKmh'],
  'kawasaki-zxr400-1991': ['topSpeedKmh'],
  'ktm-390-duke-2013': ['tankL'],
  // Es el de una sola moto importada, y supera al de la DTX 350.
  'kymco-dtx-125-2022': ['priceEur'],
  // Es la de una sola moto; las demás V7 III dan 170.
  'moto-guzzi-v7-iii-stone-2017': ['topSpeedKmh'],
  'moto-morini-corsaro-1200-2005': ['priceEur'],
  // La de 2009 da 301.
  'mv-agusta-f4-rr-2007': ['topSpeedKmh'],
  'mv-agusta-f4-r-2013': ['topSpeedKmh'],
  'norton-commander-1988': ['tankL'],
  'piaggio-zip-1995-70cc': ['powerKw'],
  // La Aventura 125, con mucha menos potencia, da 99.
  'rieju-aventura-500-2023': ['topSpeedKmh'],
  // Hasta 2006 era de aire y aceite.
  'suzuki-bandit-650-2005': ['cooling'],
  'suzuki-bandit-650-s-2005': ['cooling'],
  'suzuki-bandit-650-s-2006': ['cooling'],
  'suzuki-gn125-1991': ['powerKw'],
  // Entre 25 y 85 kW: el nombre junta varias.
  'suzuki-gsx-600-1993': ['powerKw'],
  // La de agua llegó en 1992.
  'suzuki-gsx-r750-1990': ['cooling'],
  'suzuki-intruder-1500-lc-1997': ['finalDrive'],
  // Es de aire y aceite.
  'suzuki-gsx1100f-1990': ['cooling'],
  // La de 1990, con 14 CV menos, da 267.
  'suzuki-gsx-r1100-1993': ['topSpeedKmh'],
  // La misma moto da 212 en 2001.
  'suzuki-gsx750-inazuma-1997': ['topSpeedKmh'],
  'suzuki-gsx600f-2003': ['topSpeedKmh'],
  'suzuki-intruder-m1800r-2006': ['co2GKm', 'consumptionL100Km'],
  // La misma cifra que la GSX-R1100, y moto-data.net da 256.
  'suzuki-rf900r-1994': ['topSpeedKmh'],
  'suzuki-rm-z250-2006': ['powerKw'],
  'suzuki-rm250-1990': ['powerKw'],
  'suzuki-sv650-1999': ['topSpeedKmh'],
  // Mezcla la de 106 CV con la normal, de 88 a 91 kW.
  'suzuki-sv1000-2008': ['powerKw'],
  'suzuki-sv650-2016': ['tankL'],
  'suzuki-ts50x-1984': ['displacementCc'],
  'suzuki-v-strom-650-2004': ['wheelbaseMm'],
  // Con 30 CV no llega a 165.
  'swm-gran-milano-440-2016': ['topSpeedKmh'],
  'triumph-bonneville-t100-2003': ['powerKw'],
  'triumph-bonneville-t120-2016': ['torqueNm'],
  'triumph-daytona-955i-2003': ['torqueNm'],
  'triumph-scrambler-900-2020': ['cooling'],
  'triumph-speed-four-2001': ['torqueNm'],
  // Mezcla la de 106 CV con la normal, de 99 kW.
  'triumph-speed-triple-r-2014': ['powerKw'],
  // Es el de la de 2006 con ABS.
  'yamaha-fjr1300-2001': ['weightKg', 'dryWeightKg'],
  'yamaha-fjr1300-2003': ['weightKg', 'dryWeightKg'],
  'yamaha-fzr600r-1994': ['topSpeedKmh'],
  // La Tracer se matriculó con el mismo nombre y pesa 19 kg más.
  'yamaha-mt-09-2015': ['weightKg'],
  // En las dos TMAX 500: la correa llegó en 2012.
  'yamaha-tmax-500-2001': ['finalDrive'],
  'yamaha-tmax-500-2004': ['finalDrive'],
  // El propio artículo dice que lleva correa.
  'yamaha-vity-125-2014': ['finalDrive'],
  'yamaha-xjr400-1993': ['tankL'],
  'yamaha-xt500-1990': ['powerKw'],
  'yamaha-xv1600a-wild-star-1999': ['weightKg', 'dryWeightKg'],
  'yamaha-xv1600a-wild-star-2001': ['weightKg', 'dryWeightKg'],
  'yamaha-ybr250-2009': ['priceEur'],
  'yamaha-yz250-1991': ['powerKw'],
  'yamaha-yzf-r6-1999': ['topSpeedKmh'],
};

/** Va por la dirección publicada, que no cambia aunque cambie el primer año. */
export function withoutErrata(bike: Bike): Bike {
  const specs = { ...bike.specs };
  for (const wrong of ERRATA[bike.id] ?? []) delete specs[wrong];
  return { ...bike, specs };
}
