import type { IndexedBike } from '~/catalog/schema';
import { capitalize, formatNumber, type NumericSpec } from '~/catalog/specs';
import { withEstimates } from '~/search/bikes';
import { shortNames, winners } from '~/search/compare';
import { joinList } from '~/search/text';
import { shownOf } from './figures';

interface Edge {
  spec: NumericSpec;
  higherIsBetter: boolean;
  /** Para decir en qué están a la par. */
  name: string;
  /** Lo que gana una moto respecto a otra. */
  tell: (difference: number) => string;
}

/** El asiento y el consumo se dicen en centímetros y en litros cada 10.000 km, que se imaginan mejor. */
const EDGES: Edge[] = [
  {
    spec: 'powerKw',
    higherIsBetter: true,
    name: 'potencia',
    tell: (cv) => `da ${formatNumber(cv)} CV más`,
  },
  {
    spec: 'torqueNm',
    higherIsBetter: true,
    name: 'par motor',
    tell: (nm) => `empuja con ${formatNumber(nm)} Nm más de par`,
  },
  {
    spec: 'topSpeedKmh',
    higherIsBetter: true,
    name: 'velocidad máxima',
    tell: (kmh) => `corre ${formatNumber(kmh)} km/h más`,
  },
  {
    spec: 'weightKg',
    higherIsBetter: false,
    name: 'peso',
    tell: (kg) => `pesa ${formatNumber(kg)} kg menos`,
  },
  {
    spec: 'dryWeightKg',
    higherIsBetter: false,
    name: 'peso en seco',
    tell: (kg) => `pesa en seco ${formatNumber(kg)} kg menos`,
  },
  {
    spec: 'seatHeightMm',
    higherIsBetter: false,
    name: 'altura del asiento',
    tell: (mm) => `tiene el asiento ${formatNumber(mm / 10)} cm más bajo`,
  },
  {
    spec: 'consumptionL100Km',
    higherIsBetter: false,
    name: 'consumo',
    tell: (liters) =>
      `gasta unos ${formatNumber(Math.round(liters * 100))} litros menos cada 10.000 km`,
  },
  {
    spec: 'rangeKm',
    higherIsBetter: true,
    name: 'autonomía',
    tell: (km) => `recorre unos ${formatNumber(km)} km más sin parar`,
  },
  {
    spec: 'priceEur',
    higherIsBetter: false,
    name: 'precio de tarifa',
    tell: (euros) =>
      `es ${formatNumber(euros)} € más barata en la tarifa de Países Bajos`,
  },
];

const namesOf = (edges: Edge[]) => joinList(edges.map(({ name }) => name));

/**
 * Resumen escrito de una comparativa: qué gana cada moto al elegirla y cuánto. La tabla da las cifras,
 * y aquí solo salen las diferencias. Queda vacío si no hay ningún dato que conste de todas.
 */
export function briefOf(cited: IndexedBike[]): string[] {
  const bikes = cited.map(withEstimates);
  const names = shortNames(bikes);
  const isMany = bikes.length > 2;
  const known = EDGES.filter(
    ({ spec }) =>
      bikes.every(({ specs }) => specs[spec] !== undefined) &&
      // El peso en seco solo se usa si falta el otro, porque ambos pueden contradecirse.
      !(
        spec === 'dryWeightKg' &&
        bikes.every(({ specs }) => specs.weightKg !== undefined)
      ),
  ).map((edge) => ({ ...edge, best: winners(edge, bikes) }));
  if (bikes.length < 2 || !known.length) return [];

  /** La potencia se resta en CV ya redondeados, para que cuadre con la tabla. */
  const figureIn = (spec: NumericSpec, bike: IndexedBike) =>
    (spec === 'powerKw' ? shownOf(spec, bike) : bike.specs[spec]) as number;
  /** Cuánto le saca a la que va detrás, y cuál es. */
  const lead = ({ spec, higherIsBetter, tell }: Edge, index: number) => {
    const values = bikes.map((bike) => figureIn(spec, bike));
    const rest = values.filter((_, other) => other !== index);
    const next = higherIsBetter ? Math.max(...rest) : Math.min(...rest);
    return {
      text: tell(Math.abs((values[index] as number) - next)),
      rival: joinList(
        names.filter((_, other) => other !== index && values[other] === next),
      ),
    };
  };

  const sentences = names.flatMap((name, index) => {
    const won = known.filter(({ best }) => best.join() === `${index}`);
    if (!won.length) return [];
    const leads = Map.groupBy(
      won.map((edge) => lead(edge, index)),
      ({ rival }) => rival,
    );
    const claims = [...leads].map(
      ([rival, edges]) =>
        `${joinList(edges.map(({ text }) => text))}${isMany ? ` que ${rival}` : ''}`,
    );
    return `${name} ${claims.join('; ')}.`;
  });

  // Los empates solo se cuentan si son lo mejor que tiene alguna moto, para que el texto sea corto.
  const plain = names.flatMap((_, index) =>
    known.some(({ best }) => best.join() === `${index}`) ? [] : [index],
  );
  const shared = Map.groupBy(
    known.filter(({ best }) => best.some((index) => plain.includes(index))),
    ({ best }) => joinList(best.map((index) => names[index] as string)),
  );
  for (const [owners, edges] of shared)
    sentences.push(
      `en ${namesOf(edges)} las mejores son ${owners}, que empatan.`,
    );

  const even = known.filter(({ best }) => !best.length);
  const losers = plain.filter(
    (index) => !known.some(({ best }) => best.includes(index)),
  );
  if (losers.length < bikes.length && losers.length)
    sentences.push(
      `${joinList(losers.map((index) => names[index] as string))} no destaca${losers.length > 1 ? 'n' : ''} en nada frente a ${isMany ? 'las demás' : 'la otra'}.`,
    );
  if (even.length) sentences.push(`están a la par en ${namesOf(even)}.`);
  if (new Set(bikes.map(({ fuel }) => fuel)).size > 1)
    sentences.push(
      'el consumo no se compara, porque hay motos eléctricas y de gasolina.',
    );
  return sentences.map(capitalize);
}
