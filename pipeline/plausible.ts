import { type Bike, bikeSchema, type Specs } from '../src/catalog/schema.ts';
import { canonicalBrand } from './names/brands.ts';
import type { Observation } from './observations.ts';

/**
 * Años en los que el precio que una marca declaró en Países Bajos no es fiable, porque unas motos
 * figuran con impuestos y otras sin ellos y no se puede saber de qué tipo es cada precio. Por
 * ejemplo, la Kawasaki Z800 figura a 9148 y a 7057 €.
 *
 * El precio de tarifa suma al neto un 21 % de IVA y el BPM, que en las motos es desde 2008 el 19,4 %
 * menos 210 €: https://www.belastingdienst.nl/wps/wcm/connect/nl/bpm/content/motor-bpm-tarief-berekenen
 * Los precios incompletos se reconocen porque solo son redondos al sumar lo que falta: la SYM ADX
 * 300 figura en 2025 a 5093 € (5700 con el BPM) y en 2026 a 4209 (5699 con el IVA y el BPM).
 *
 * Una marca nueva solo pierde los precios ya publicados con `node pipeline/build.ts --allow-removals`.
 */
const UNRELIABLE_PRICES: Record<string, { from: number; to?: number }> = {
  Benelli: { from: 2017 },
  Beta: { from: 2014, to: 2018 },
  Husaberg: { from: 2012 },
  Hyosung: { from: 2010, to: 2016 },
  Kawasaki: { from: 2010, to: 2016 },
  Lambretta: { from: 2024 },
  Mash: { from: 2020, to: 2021 },
  Morbidelli: { from: 2025 },
  'MV Agusta': { from: 2025 },
  // La marca declara 4324 € para modelos de precios muy distintos.
  NIU: { from: 2019 },
  Peugeot: { from: 2014 },
  Sherco: { from: 2014, to: 2020 },
  SYM: { from: 2014 },
  Voge: { from: 2026 },
};
const hasUnreliablePrice = ({ brand, year }: Observation) => {
  const { from = Infinity, to = Infinity } =
    UNRELIABLE_PRICES[canonicalBrand(brand) ?? ''] ?? {};
  return year >= from && year <= to;
};

const VAT = 1.21;
/** Margen para el redondeo. Una rebaja comercial no coincide con el IVA hasta el último euro. */
const SAME_EUR = 2;

/** Descarta el precio que equivale, sin el IVA, al que tenía la misma moto en un año anterior. */
export const dropNetPrices = <T extends Observation>(rows: T[]): T[] =>
  rows.map((row) => {
    const { priceEur = 0, ...clean } = row;
    const isNet = rows.some(
      (other) =>
        other.year < row.year &&
        other.displacementCc === row.displacementCc &&
        Math.abs((other.priceEur ?? 0) / VAT - priceEur) <= SAME_EUR,
    );
    return priceEur && isNet ? (clean as T) : row;
  });

/**
 * Una errata en miles de matriculaciones dividiría la generación en dos, por lo que se elimina
 * antes de agrupar.
 */
export function dropRowTypos(row: Observation): Observation {
  const clean = { ...row };
  const { year, displacementCc: cc = 0, weightKg = 0, wheelbaseMm = 0 } = row;
  // La moto de serie con mayor cilindrada es la Rocket 3, de 2458 cc. «3496» se debe a una coma
  // perdida.
  if (cc > 2500) delete clean.displacementCc;
  const is125 = cc > 0 && cc <= 130;
  // El peso incluye al conductor de 75 kg, o la casilla contiene la cilindrada.
  if ((is125 && weightKg > 195) || (cc >= 300 && Math.abs(weightKg - cc) <= 1))
    delete clean.weightKg;
  // La Monkey, la moto más corta que se matricula, ronda los 900 mm.
  if (wheelbaseMm > 2000 || wheelbaseMm < (cc >= 600 ? 1300 : 800))
    delete clean.wheelbaseMm;
  // El carnet A1 limita las motos de 125 a 11 kW. El valor 15 corresponde a los caballos.
  if (is125 && year >= 2013 && (row.powerKw ?? 0) > 11.5) delete clean.powerKw;
  if (hasUnreliablePrice(row) || (row.priceEur ?? 0) < cc * MIN_EUR_PER_CC)
    delete clean.priceEur;
  if (row.electric) {
    // La masa homologada no incluye las baterías y la potencia es la continua.
    delete clean.weightKg;
    delete clean.powerKw;
  }
  return clean;
}

const COMBUSTION = new Set([
  'displacementCc',
  'cylinders',
  'engineLayout',
  'tankL',
  'co2GKm',
  'consumptionL100Km',
]);

/**
 * Litros a los 100 km por cada gramo de CO2 por kilómetro. Es la mediana de las 1.542
 * motos de la RDW que declaran ambos datos y coincide con la fórmula de la gasolina E5
 * del Reglamento (UE) 134/2014, anexo VII, apéndice 1, 1.4.3.1.
 */
const LITRES_PER_CO2 = 0.0434;

/** Ninguna moto matriculable alcanza estas cifras ni se vendió nueva a un precio tan bajo. */
const MAX_KW_PER_CC = 0.2;
const MAX_SPEED = 320;
const MIN_EUR_PER_CC = 6;
const isPlausibleCo2 = (co2: number, cc: number) =>
  co2 >= 25 + Math.min(cc, 750) * 0.07 && co2 <= 65 + cc * 0.2;

/**
 * Una enduro de 450 se homologa con 10 kW para superar la prueba y se vende con 40. Las motos de
 * calle de 600 tienen menos potencia por centímetro cúbico.
 */
export const OFF_ROAD = new Set(['enduro', 'cross', 'supermoto', 'trial']);
export const isRestricted = (
  category: Bike['category'],
  kw: number,
  cc: number,
) =>
  OFF_ROAD.has(category ?? '')
    ? cc >= 100 && kw < cc * (cc < 350 ? 0.06 : cc < 600 ? 0.05 : 0.04)
    : cc >= 100 && cc <= 700 && kw < cc * 0.03;

/**
 * Resistencia al aire (superficie por coeficiente, en m²) que explicaría que esa
 * potencia no alcanzara más velocidad, con un 10 % de pérdidas en la transmisión.
 */
const dragArea = (kw: number, kmh: number) =>
  (kw * 0.9 * 1000) / (0.5 * 1.2 * (kmh / 3.6) ** 3);
/** Por encima de este valor, la velocidad es la de una versión limitada para otro carnet. */
const MAX_DRAG = 2;
/** Una custom o una trail no bajan de este valor. Solo lo consigue una deportiva carenada. */
const MIN_UPRIGHT_DRAG = 0.43;
const UPRIGHT = new Set(['custom', 'adventure']);
const isPlausibleSpeed = (
  kmh: number,
  kw: number,
  category: Bike['category'],
) =>
  kmh <= MAX_SPEED &&
  (!kw ||
    (dragArea(kw, kmh) <= MAX_DRAG &&
      (!UPRIGHT.has(category ?? '') || dragArea(kw, kmh) >= MIN_UPRIGHT_DRAG)));

/** Con un peso mayor, el dato de una enduro incluye al conductor. */
const isRidden = (category: Bike['category'], kg: number, cc: number) =>
  OFF_ROAD.has(category ?? '') &&
  cc > 0 &&
  cc <= 500 &&
  kg > (cc <= 300 ? 150 : 180) &&
  kg < Infinity;

/**
 * La diferencia entre el peso en orden de marcha y el peso en seco es, como mínimo, la del
 * combustible, que pesa unos 0,75 kg por litro.
 */
const FUEL_KG_PER_L = 0.6;

/**
 * Una bicilíndrica de 700 tiene 67 Nm. Un valor diez veces mayor o menor se debe a una coma mal
 * puesta o está en kgf·m.
 */
const isPlausibleTorque = (nm: number, cc: number) =>
  nm >= cc * 0.03 && nm <= cc * 0.2;

/** Descarta los datos que el esquema no admite o que son erratas de la fuente. */
export function plausible(
  raw: Specs,
  electric = false,
  category?: Bike['category'],
): Specs {
  const { shape } = bikeSchema.shape.specs;
  const specs: Specs = Object.fromEntries(
    Object.entries(raw).filter(
      ([name, value]) =>
        shape[name as keyof Specs]?.safeParse(value).success &&
        !(electric && COMBUSTION.has(name)),
    ),
  );
  const {
    displacementCc: cc = 0,
    powerKw = 0,
    priceEur = 0,
    co2GKm,
    dryWeightKg = 0,
    weightKg = Infinity,
    tankL = 0,
    torqueNm,
  } = specs;
  if (specs.cylinders === 1) delete specs.engineLayout;
  // Si no se conoce el depósito, se supone al menos el de la moto más pequeña de su cilindrada.
  if (weightKg - dryWeightKg <= (tankL || cc / 100) * FUEL_KG_PER_L)
    delete specs.dryWeightKg;
  if (cc) {
    if (powerKw > cc * MAX_KW_PER_CC || isRestricted(category, powerKw, cc))
      delete specs.powerKw;
    if (isRidden(category, weightKg, cc)) delete specs.weightKg;
    if (cc >= 600 && tankL < 7) delete specs.tankL;
    if (torqueNm && !isPlausibleTorque(torqueNm, cc)) delete specs.torqueNm;
    if (priceEur < cc * MIN_EUR_PER_CC) delete specs.priceEur;
    if (co2GKm && isPlausibleCo2(co2GKm, cc))
      specs.consumptionL100Km = Math.round(co2GKm * LITRES_PER_CO2 * 10) / 10;
    else delete specs.co2GKm;
  }
  // Se comprueba al final para que una potencia errónea no invalide la velocidad.
  const { topSpeedKmh } = specs;
  // La ley limita los ciclomotores a 45 km/h, con independencia de su potencia.
  const kw = cc && cc <= 50 ? 0 : (specs.powerKw ?? 0);
  if (topSpeedKmh && !isPlausibleSpeed(topSpeedKmh, kw, category))
    delete specs.topSpeedKmh;
  return specs;
}
