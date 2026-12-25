import type { IndexedBike } from '~/catalog/schema';
import {
  formatNumber,
  formatSpec,
  SPEC_KEYS,
  specLabel,
} from '~/catalog/specs';
import { CATEGORY_NAMES, type NumericSpec } from './criteria';
import { licenceFor } from './licence';
import { fullName, yearRange } from './names';
import { joinList } from './text';

export interface Row {
  label: string;
  /** Un valor por moto, en el mismo orden; `undefined` si falta el dato. */
  values: (string | undefined)[];
  /** Posiciones de las motos que ganan en este dato. */
  best: number[];
}

export interface Comparison {
  kind: 'comparison';
  bikes: IndexedBike[];
  rows: Row[];
  summary: string[];
}

interface Metric {
  /** Sin `spec`, la métrica es la autonomía, que se calcula. */
  spec?: NumericSpec;
  /** Nombre con artículo: "la potencia". */
  name: string;
  /** Completa "es la ...": "más potente". */
  best: string;
  /** Completa "si buscas ...": "más potencia". */
  reason: string;
  higherIsBetter?: true;
}

const RANGE: Metric = {
  name: 'la autonomía estimada',
  best: 'que más autonomía estimada tiene',
  reason: 'más autonomía',
  higherIsBetter: true,
};

const METRICS: Metric[] = [
  {
    spec: 'powerKw',
    name: 'la potencia',
    best: 'más potente',
    reason: 'más potencia',
    higherIsBetter: true,
  },
  {
    spec: 'torqueNm',
    name: 'el par motor',
    best: 'que más par tiene',
    reason: 'más par motor',
    higherIsBetter: true,
  },
  {
    spec: 'topSpeedKmh',
    name: 'la velocidad máxima',
    best: 'más rápida',
    reason: 'más velocidad punta',
    higherIsBetter: true,
  },
  {
    spec: 'weightKg',
    name: 'el peso en orden de marcha',
    best: 'más ligera',
    reason: 'menos peso',
  },
  {
    spec: 'dryWeightKg',
    name: 'el peso en seco',
    best: 'más ligera en seco',
    reason: 'menos peso',
  },
  {
    spec: 'seatHeightMm',
    name: 'la altura del asiento',
    best: 'de asiento más bajo',
    reason: 'llegar mejor al suelo',
  },
  {
    spec: 'consumptionL100Km',
    name: 'el consumo',
    best: 'que menos gasta',
    reason: 'gastar menos gasolina',
  },
  RANGE,
  {
    spec: 'priceEur',
    name: 'el precio de tarifa',
    best: 'que menos costaba nueva',
    reason: 'una tarifa más baja',
  },
];

function measure({ spec }: Metric, { specs }: IndexedBike) {
  if (spec) return specs[spec];
  const { tankL, consumptionL100Km } = specs;
  return tankL && consumptionL100Km
    ? (tankL / consumptionL100Km) * 100
    : undefined;
}

/** Sin los kW entre paréntesis, que en una frase estorban. */
function textOf(metric: Metric, bike: IndexedBike | undefined) {
  if (!bike) return undefined;
  if (metric.spec)
    return formatSpec(metric.spec, bike.specs)?.replace(/ \(.*/, '');
  const km = measure(metric, bike);
  return km === undefined ? undefined : `${formatNumber(Math.round(km))} km`;
}

/** Por debajo de esta diferencia relativa, dos motos empatan. */
const TIE = 0.02;

/** Posiciones de las motos que destacan entre las que tienen el dato; vacío si empatan. */
function leaders(metric: Metric, bikes: IndexedBike[]): number[] {
  const values = bikes.map((bike) => measure(metric, bike));
  const known = values.filter((value) => value !== undefined);
  const top = metric.higherIsBetter ? Math.max(...known) : Math.min(...known);
  const topText = textOf(metric, bikes[values.indexOf(top)]);
  const best = bikes.flatMap((bike, index) => {
    const value = values[index];
    const isTied =
      value !== undefined &&
      (Math.abs(value - top) <= top * TIE || textOf(metric, bike) === topText);
    return isTied ? [index] : [];
  });
  return best.length < known.length ? best : [];
}

/** Sin el dato de todas no se puede decir cuál es la mejor. */
const winners = (metric: Metric, bikes: IndexedBike[]) =>
  bikes.every((bike) => measure(metric, bike) !== undefined)
    ? leaders(metric, bikes)
    : [];

function buildRows(bikes: IndexedBike[]): Row[] {
  const rows: Row[] = [
    {
      label: 'Tipo',
      values: bikes.map(({ category }) => category && CATEGORY_NAMES[category]),
      best: [],
    },
    ...SPEC_KEYS.map((key) => {
      const metric = METRICS.find(({ spec }) => spec === key);
      return {
        label: specLabel(key),
        values: bikes.map(({ specs }) => formatSpec(key, specs)),
        best: metric ? winners(metric, bikes) : [],
      };
    }),
    {
      label: 'Autonomía estimada',
      values: bikes.map((bike) => textOf(RANGE, bike)),
      best: winners(RANGE, bikes),
    },
    { label: 'Carnet mínimo', values: bikes.map(licenceFor), best: [] },
  ];
  return rows.filter(({ values }) => values.some(Boolean));
}

/** Solo el modelo; con los años si se comparan dos generaciones del mismo. */
function shortNames(bikes: IndexedBike[]): string[] {
  return bikes.map((bike) =>
    bikes.filter(({ model }) => model === bike.model).length > 1
      ? `la ${fullName(bike)} de ${yearRange(bike)}`
      : `la ${bike.model}`,
  );
}

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

function describeMetric(
  metric: Metric,
  bikes: IndexedBike[],
  names: string[],
): string | undefined {
  const known = bikes.flatMap((bike, index) => {
    const text = textOf(metric, bike);
    return text === undefined
      ? []
      : [{ index, name: names[index] ?? '', text }];
  });
  if (known.length < 2) return undefined;
  const best = leaders(metric, bikes);
  const list = (items: typeof known) =>
    joinList(items.map(({ name, text }) => `${text} de ${name}`));
  const topic = metric.name.replace(/^(la|el) /, '');
  if (!best.length) return `En ${topic} están a la par: ${list(known)}.`;
  const won = known.filter(({ index }) => best.includes(index));
  const lost = known.filter(({ index }) => !best.includes(index));
  const [only] = won;
  const scope =
    known.length < bikes.length ? 'De las que tienen el dato, ' : '';
  const sentence =
    won.length === 1 && only
      ? `${only.name} es la ${metric.best}, con ${only.text}, frente a ${list(lost)}.`
      : `en ${topic} destacan ${joinList(won.map(({ name, text }) => `${name} (${text})`))}, frente a ${list(lost)}.`;
  return capitalize(scope + sentence);
}

function verdict(bikes: IndexedBike[], names: string[]): string | undefined {
  const reasons = bikes.map((_, index) =>
    METRICS.filter((metric) => {
      const best = winners(metric, bikes);
      return best.length === 1 && best[0] === index;
    }).map(({ reason }) => reason),
  );
  const choices = names.flatMap((name, index) => {
    const own = reasons[index] ?? [];
    return own.length
      ? [`${name} si buscas ${joinList([...new Set(own)])}`]
      : [];
  });
  return choices.length ? `Elige ${choices.join('; ')}.` : undefined;
}

/** No cuenta lo que no aplica: gasolina en una eléctrica o el peso en seco si ya hay otro. */
function lacks(bike: IndexedBike, metric: Metric): boolean {
  if (metric.spec === 'dryWeightKg') return false;
  if (metric.spec === 'weightKg' && bike.specs.dryWeightKg) return false;
  if (metric.spec === 'consumptionL100Km' && bike.fuel === 'electric')
    return false;
  return measure(metric, bike) === undefined;
}

function describeGaps(bikes: IndexedBike[], names: string[]): string[] {
  const missing = METRICS.map((metric) => ({
    name: metric.name,
    from: names.filter(
      (_, index) => bikes[index] && lacks(bikes[index], metric),
    ),
  }));
  const everywhere = missing.filter(({ from }) => from.length === names.length);
  const gaps = everywhere.length
    ? [`Sin datos de ninguna: ${joinList(everywhere.map(({ name }) => name))}.`]
    : [];
  for (const name of names) {
    const own = missing.filter(
      ({ from }) => from.length < names.length && from.includes(name),
    );
    if (own.length)
      gaps.push(
        `Sin datos de ${name}: ${joinList(own.map((gap) => gap.name))}.`,
      );
  }
  return gaps;
}

function introduce(bike: IndexedBike): string {
  const details = [
    bike.category && CATEGORY_NAMES[bike.category],
    bike.fuel === 'electric' && 'eléctrica',
    formatSpec('displacementCc', bike.specs),
    yearRange(bike),
  ].filter(Boolean);
  return `la ${fullName(bike)} (${details.join(', ')})`;
}

export function compare(bikes: IndexedBike[]): Comparison {
  const names = shortNames(bikes);
  const summary: string[] = [];
  if (bikes.length > 1) {
    const paragraph = METRICS.map((metric) =>
      describeMetric(metric, bikes, names),
    ).filter(Boolean);
    summary.push(`Comparo ${joinList(bikes.map(introduce))}.`);
    if (paragraph.length) summary.push(paragraph.join(' '));
    const choice = verdict(bikes, names);
    if (choice) summary.push(choice);
    summary.push(...describeGaps(bikes, names));
  }
  return {
    kind: 'comparison',
    bikes,
    rows: buildRows(bikes),
    summary,
  };
}
