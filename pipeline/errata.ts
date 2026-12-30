import type { Bike, Specs } from '../src/catalog/schema.ts';

/**
 * Datos de una fuente abierta que contradicen otras fichas publicadas y que ninguna
 * regla general detecta. Se dejan vacíos, y el valor correcto solo se incorpora si lo
 * ofrece otra fuente.
 */
const ERRATA: Record<string, (keyof Specs)[]> = {
  'aprilia-caponord-1200-rally-2015': ['co2GKm', 'consumptionL100Km'],
  'aprilia-rsv4-2009': ['torqueNm'],
  'aprilia-shiver-750-2007': ['co2GKm', 'consumptionL100Km'],
  // Las matriculaciones con el nombre TUONO indican 245 km/h y no 273.
  'aprilia-tuono-1000-2003': ['topSpeedKmh'],
  // La RSV 1000 R, con el mismo motor, tiene 107 Nm. La altura del asiento varía de 810 a 840 mm
  // según la fuente.
  'aprilia-tuono-1000-2007': ['torqueNm', 'seatHeightMm'],
  // El peso incluye al conductor. La moto pesa 174 kg.
  'bajaj-pulsar-ns400z-2025': ['weightKg'],
  // Casi todas las matriculaciones son de la versión francesa, limitada a 106 CV, mientras que el
  // nombre indica 160.
  'benelli-tnt-1130-r-160-2010': ['powerKw'],
  // El precio no incluye el BPM. Con él es de 54.299 €.
  'bimota-tera-2025': ['priceEur'],
  'bmw-f-800-gs-2008': ['seatHeightMm'],
  'bmw-hp4-2012': ['cooling'],
  'bmw-k-100-lt-1990': ['cooling'],
  // La Wikipedia francesa atribuye los mismos 24 litros y 192 kg a las cuatro versiones. Además, no
  // se refrigeran solo por aire, sino también por aceite, como la R 1100.
  'bmw-r-850-c-1999': ['tankL', 'dryWeightKg', 'cooling'],
  'bmw-r-850-gs-1998': ['tankL', 'dryWeightKg', 'cooling'],
  'bmw-r-850-r-1100-1994-848cc': ['tankL', 'dryWeightKg', 'cooling'],
  'bmw-r-850-r-1994': ['cooling'],
  'bmw-r-850-rt-1996': ['tankL', 'dryWeightKg', 'cooling'],
  'ducati-1199-panigale-2012': ['torqueNm'],
  'ducati-998-2002': ['powerKw'],
  // Con la misma potencia, hasta 2014 figuran 270 km/h.
  'ducati-899-panigale-2013': ['topSpeedKmh'],
  // La velocidad corresponde a la S4R.
  'ducati-monster-1000-2003': ['powerKw', 'topSpeedKmh'],
  // La mitad de las matriculaciones son S4R registradas como «MONSTER».
  'ducati-monster-1000-2005': ['powerKw'],
  // En las demás 1200 con la misma potencia figuran 250 km/h, y en esta misma hasta 2014, 245.
  'ducati-multistrada-1200-pikes-peak-2013': ['topSpeedKmh'],
  'ducati-multistrada-950-2016': ['cooling'],
  // En las demás Panigale R figuran 299 km/h.
  'ducati-panigale-r-2015': ['topSpeedKmh'],
  // La DGT anotó en 2019 las V4 S con el motor de 998 cc y 162,3 kW de la V4 R. El de la V4 S es de
  // 1103 cc, como figura en Países Bajos.
  'ducati-panigale-v4-s-2019': [
    'displacementCc',
    'powerKw',
    'co2GKm',
    'consumptionL100Km',
  ],
  // En la de 2021 figuran 157,5 kW y 299 km/h.
  'ducati-panigale-v4-sp-2022': ['powerKw', 'topSpeedKmh'],
  'harley-davidson-cross-bones-2012': ['powerKw'],
  // En toda la familia figuran entre 175 y 180 km/h.
  'harley-davidson-road-glide-2019': ['topSpeedKmh'],
  // En 2015 y 2016 se mezclan motos nuevas y motos usadas importadas, de 8429 a 45.999 €.
  'harley-davidson-road-glide-2013': ['priceEur'],
  'harley-davidson-street-750-2014': ['seatHeightMm'],
  'honda-crf450r-2002': ['seatHeightMm'],
  'honda-dn-01-2008': ['seatHeightMm'],
  // El motor va en la rueda, y su par no se puede comparar con el de un motor con transmisión. La TVS
  // iQube tiene el mismo problema.
  'honda-em1-e-2023': ['torqueNm'],
  'honda-forza-300-2013': ['seatHeightMm'],
  // Unas matriculaciones indican 60 y 43 kW y otras, de la misma moto, 45 y 24.
  'honda-nt650-hawk-gt-1991': ['powerKw'],
  'honda-vf750c-magna-1990': ['powerKw'],
  'honda-xl600v-transalp-1990': ['engineLayout'],
  'honda-xl600v-transalp-1991': ['engineLayout'],
  'indian-chief-2004': ['powerKw'],
  // Todas las generaciones tienen el asiento a 770 mm y un depósito de 16 litros.
  'honda-nsr250r-1990': ['seatHeightMm', 'tankL'],
  // En 2026 el precio baja de 6999 a 4721 €, que no es una tarifa redonda ni con impuestos ni sin
  // ellos.
  'italjet-dragster-200-2021': ['priceEur'],
  // La GPz400 se refrigeraba por aire y la GPZ400R, por agua. El registro no indica de cuál se
  // trata.
  'kawasaki-gpz400-1992': ['cooling'],
  // Es el mismo precio que en 2015 y 2016, sin impuestos.
  'kawasaki-klx250-2009': ['priceEur'],
  // La marca declaraba 200 CV hasta 2018 y declara 231 desde 2019:
  // https://es.motor1.com/news/261934/kawasaki-h2-2019-231cv/
  'kawasaki-ninja-h2-2019': ['powerKw'],
  // Según el año y el acabado, la misma moto figura con 62, 79 y 98 g/km.
  'kawasaki-vn900-2007': ['co2GKm', 'consumptionL100Km'],
  'kawasaki-vn900-classic-2016': ['co2GKm', 'consumptionL100Km'],
  // La normal figura con 98 g/km y la ABS, con 117.
  'kawasaki-z800-2012': ['co2GKm', 'consumptionL100Km'],
  // El asiento pasó de 795 a 820 mm en 2020. Por eso tampoco se busca (`null` en seats.json):
  // https://www.motofichas.com/marcas/kawasaki/z900-a2-2020
  'kawasaki-z900-2017': ['seatHeightMm'],
  // El dato procede de una sola moto, limitada a 25 kW.
  'kawasaki-zephyr-550-1990': ['topSpeedKmh'],
  'kawasaki-zxr400-1991': ['topSpeedKmh'],
  'ktm-390-duke-2013': ['tankL'],
  // La de 2015 lleva 30 litros y la S de 2021, 23:
  // https://soymotero.net/motos/ktm/1290-super-adventure-s-2021/
  'ktm-1290-super-adventure-2015': ['tankL'],
  // El precio procede de una sola moto importada y supera al de la DTX 350.
  'kymco-dtx-125-2022': ['priceEur'],
  // En 2026 los precios bajan de 6999 a 5199 € y de 13.999 a 9999, mientras que los de las demás
  // Kymco apenas cambian. Esos precios no aparecen en ningún anuncio.
  'kymco-dtx-350-2022': ['priceEur'],
  'kymco-ak-550-2023': ['priceEur'],
  // En 2006 el precio pasa de 8720 a 11.529 €, casi lo que costaba la Breva 1100.
  'moto-guzzi-breva-750-2003': ['priceEur'],
  // El dato procede de una sola moto. En las demás V7 III figuran 170 km/h.
  'moto-guzzi-v7-iii-stone-2017': ['topSpeedKmh'],
  'moto-morini-corsaro-1200-2005': ['priceEur'],
  // Los precios no incluyen los impuestos. Con ellos son de 7290 y 16.090 €. La X-Cape 1200 se
  // anuncia nueva a 16.499:
  // https://www.motoroccasion.nl/motoren/moto-morini-x-cape-1200-m1623717.html
  'moto-morini-alltrhike-2026': ['priceEur'],
  'moto-morini-x-cape-1200-2026': ['priceEur'],
  // Desde 2011 solo constan unidades sueltas, de 14.574 a 20.990 €.
  'mv-agusta-brutale-1090-rr-2009': ['priceEur'],
  // Con casi la misma potencia, hasta 2017 figuran 269 km/h.
  'mv-agusta-f3-800-2013': ['topSpeedKmh'],
  // En la de 2009 figuran 301 km/h.
  'mv-agusta-f4-rr-2007': ['topSpeedKmh'],
  'mv-agusta-f4-r-2013': ['topSpeedKmh'],
  // En 2021 el precio baja de 24.188 a 19.500 € y en 2022 vuelve a 24.557.
  'mv-agusta-turismo-veloce-lusso-2015': ['priceEur'],
  'norton-commander-1988': ['tankL'],
  'piaggio-zip-1995-70cc': ['powerKw'],
  // En la Aventura 125, con mucha menos potencia, figuran 99 km/h.
  'rieju-aventura-500-2023': ['topSpeedKmh'],
  // Hasta 2006 se refrigeraba por aire y aceite.
  'suzuki-bandit-650-2005': ['cooling'],
  'suzuki-bandit-650-s-2005': ['cooling'],
  'suzuki-bandit-650-s-2006': ['cooling'],
  'suzuki-gn125-1991': ['powerKw'],
  // Las potencias van de 25 a 85 kW porque el nombre reúne varias motos.
  'suzuki-gsx-600-1993': ['powerKw'],
  // La versión refrigerada por agua llegó en 1992.
  'suzuki-gsx-r750-1990': ['cooling'],
  'suzuki-intruder-1500-lc-1997': ['finalDrive'],
  // Se refrigera por aire y aceite.
  'suzuki-gsx1100f-1990': ['cooling'],
  // En la de 1990, con 14 CV menos, figuran 267 km/h.
  'suzuki-gsx-r1100-1993': ['topSpeedKmh'],
  // En 2001, la misma moto figura con 212 km/h.
  'suzuki-gsx750-inazuma-1997': ['topSpeedKmh'],
  'suzuki-gsx600f-2003': ['topSpeedKmh'],
  'suzuki-intruder-m1800r-2006': ['co2GKm', 'consumptionL100Km'],
  // Es la misma cifra que la de la GSX-R1100, mientras que moto-data.net indica 256 km/h.
  'suzuki-rf900r-1994': ['topSpeedKmh'],
  'suzuki-rm-z250-2006': ['powerKw'],
  'suzuki-rm250-1990': ['powerKw'],
  'suzuki-sv650-1999': ['topSpeedKmh'],
  // El dato mezcla la versión de 106 CV con la normal, de 88 a 91 kW.
  'suzuki-sv1000-2008': ['powerKw'],
  'suzuki-sv650-2016': ['tankL'],
  'suzuki-ts50x-1984': ['displacementCc'],
  'suzuki-v-strom-650-2004': ['wheelbaseMm'],
  // Con 30 CV no alcanza los 165 km/h.
  'swm-gran-milano-440-2016': ['topSpeedKmh'],
  // Los 3845 € son de dos motos de 2019 y 2020. En 2026 figura una a 12.706.
  'trs-one-300-2016': ['priceEur'],
  'triumph-bonneville-t100-2003': ['powerKw'],
  'triumph-bonneville-t120-2016': ['torqueNm'],
  'triumph-daytona-955i-2003': ['torqueNm'],
  'triumph-scrambler-900-2020': ['cooling'],
  'triumph-speed-four-2001': ['torqueNm'],
  // El dato mezcla la versión de 106 CV con la normal, de 99 kW.
  'triumph-speed-triple-r-2014': ['powerKw'],
  'tvs-iqube-electric-2020': ['torqueNm'],
  // El peso corresponde a la versión de 2006 con ABS.
  'yamaha-fjr1300-2001': ['weightKg', 'dryWeightKg'],
  'yamaha-fjr1300-2003': ['weightKg', 'dryWeightKg'],
  'yamaha-fzr600r-1994': ['topSpeedKmh'],
  // La Tracer se matriculó con el mismo nombre y pesa 19 kg más.
  'yamaha-mt-09-2015': ['weightKg'],
  // Afecta a las dos TMAX 500, porque la correa llegó en 2012.
  'yamaha-tmax-500-2001': ['finalDrive'],
  'yamaha-tmax-500-2004': ['finalDrive'],
  // Desde 2027, estas motos heredarían los datos de la ficha de Wikipedia de la Tracer de 2021.
  'yamaha-tracer-7-2025': ['seatHeightMm'],
  'yamaha-tracer-9-gt-2025': ['seatHeightMm', 'tankL', 'torqueNm'],
  // El propio artículo indica que lleva correa.
  'yamaha-vity-125-2014': ['finalDrive'],
  'yamaha-xjr400-1993': ['tankL'],
  // Solo constan importaciones sueltas, de 2598 a 8248 €.
  'yamaha-xmax-125-2021': ['priceEur'],
  'yamaha-xt500-1990': ['powerKw'],
  'yamaha-xv1600a-wild-star-1999': ['weightKg', 'dryWeightKg'],
  'yamaha-xv1600a-wild-star-2001': ['weightKg', 'dryWeightKg'],
  'yamaha-ybr250-2009': ['priceEur'],
  'yamaha-yz250-1991': ['powerKw'],
  // La Wikipedia inglesa da una sola altura, de 856 mm, para todas las generaciones.
  'yamaha-yzf-r1-1998': ['seatHeightMm'],
  'yamaha-yzf-r1-2001': ['seatHeightMm'],
  'yamaha-yzf-r6-1999': ['topSpeedKmh'],
};

/**
 * Se identifica la moto por su dirección publicada, que se mantiene aunque cambie el primer año.
 */
export function withoutErrata(bike: Bike): Bike {
  const specs = { ...bike.specs };
  for (const wrong of ERRATA[bike.id] ?? []) delete specs[wrong];
  return { ...bike, specs };
}
