import { type Bike, bikeSchema, type Specs } from '../src/catalog/schema.ts';
import type { Observation } from './observations.ts';

/**
 * De 2010 a 2016, Kawasaki declaró en Países Bajos unas motos con impuestos y
 * otras sin ellos: la Z800, a 9.148 y a 7.057 €. No se sabe cuál es cada precio.
 */
const isMaybeNetPrice = ({ brand, year }: Observation) =>
  /^KAWASAKI/i.test(brand) && year >= 2010 && year <= 2016;

/** Una errata en miles de altas partiría la generación en dos: se quita antes de agrupar. */
export function dropRowTypos(row: Observation): Observation {
  const clean = { ...row };
  const { year, displacementCc: cc = 0, weightKg = 0, wheelbaseMm = 0 } = row;
  // La mayor de serie es la Rocket 3, de 2458: «3496» es una coma perdida.
  if (cc > 2500) delete clean.displacementCc;
  const is125 = cc > 0 && cc <= 130;
  // Con el conductor de 75 kg incluido, o con la cilindrada en la casilla del peso.
  if ((is125 && weightKg > 195) || (cc >= 300 && Math.abs(weightKg - cc) <= 1))
    delete clean.weightKg;
  // La Monkey, la más corta que se matricula, ronda los 900.
  if (wheelbaseMm > 2000 || wheelbaseMm < (cc >= 600 ? 1300 : 800))
    delete clean.wheelbaseMm;
  // El carnet A1 limita las de 125 a 11 kW: 15 son los caballos.
  if (is125 && year >= 2013 && (row.powerKw ?? 0) > 11.5) delete clean.powerKw;
  if (isMaybeNetPrice(row)) delete clean.priceEur;
  if (row.electric) {
    // La masa homologada no cuenta las baterías y la potencia es la continua.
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
 * Litros a los 100 km por cada gramo de CO2 por kilómetro. Es la mediana de las
 * 1.542 motos de la RDW que declaran ambos, y coincide con la fórmula de la
 * gasolina E5 del Reglamento (UE) 134/2014, anexo VII, apéndice 1, 1.4.3.1.
 */
const LITRES_PER_CO2 = 0.0434;

/** Ninguna moto matriculable llega a estas cifras ni se vendió nueva tan barata. */
const MAX_KW_PER_CC = 0.2;
const MAX_SPEED = 320;
const MIN_EUR_PER_CC = 6;
const isPlausibleCo2 = (co2: number, cc: number) =>
  co2 >= 25 + Math.min(cc, 750) * 0.07 && co2 <= 65 + cc * 0.2;

/** Una enduro de 450 se homologa con 10 kW para pasar la prueba y se vende con 40. Las de calle de 600 dan menos por centímetro. */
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
 * El aire que habría que frenar (superficie por coeficiente, en m²) para que esa
 * potencia no diera más velocidad, con un 10 % de pérdidas en la transmisión.
 */
const dragArea = (kw: number, kmh: number) =>
  (kw * 0.9 * 1000) / (0.5 * 1.2 * (kmh / 3.6) ** 3);
/** Con más, la velocidad es la limitada para otro carnet. */
const MAX_DRAG = 2;
/** Una custom o una trail no bajan de aquí: solo una deportiva carenada lo hace. */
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

/** Con más peso, una enduro lleva anotado al conductor. */
const isRidden = (category: Bike['category'], kg: number, cc: number) =>
  OFF_ROAD.has(category ?? '') &&
  cc > 0 &&
  cc <= 500 &&
  kg > (cc <= 300 ? 150 : 180) &&
  kg < Infinity;

/** Entre lleno y en seco hay al menos el combustible, que pesa unos 0,75 kg por litro. */
const FUEL_KG_PER_L = 0.6;

/** Una bicilíndrica de 700 da 67 Nm. Diez veces más o menos es una coma mal puesta o son kgf·m. */
const isPlausibleTorque = (nm: number, cc: number) =>
  nm >= cc * 0.03 && nm <= cc * 0.2;

/** Sin los datos que el esquema no admite o que son erratas de la fuente. */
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
  // Sin depósito conocido, al menos el que lleva la menor de su cilindrada.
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
  // Al final: una potencia que era una errata no desmiente la velocidad.
  const { topSpeedKmh } = specs;
  // A un ciclomotor lo para la ley a 45 km/h, con la potencia que tenga.
  const kw = cc && cc <= 50 ? 0 : (specs.powerKw ?? 0);
  if (topSpeedKmh && !isPlausibleSpeed(topSpeedKmh, kw, category))
    delete specs.topSpeedKmh;
  return specs;
}
