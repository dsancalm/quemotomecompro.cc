import type { IndexedBike, Specs } from '~/catalog/schema';
import { CV_PER_KW, formatSpec, SPEC_KEYS, specLabel } from '~/catalog/specs';
import { CATEGORY_NAMES } from './criteria';
import { licenceFor } from './licence';
import { fullName, yearRange } from './names';
import { formatNumber, joinList } from './text';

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
  /** Nombres que no corresponden a ninguna moto del catálogo. */
  notFound: string[];
  summary: string[];
}

interface Metric {
  /** Fila de la tabla en la que se marca el ganador. */
  spec?: keyof Specs;
  /** Nombre con artículo: "la potencia". */
  name: string;
  /** Completa "es la ...": "más potente". */
  best: string;
  /** Completa "si buscas ...": "más potencia". */
  reason: string;
  higherIsBetter: boolean;
  value: (bike: IndexedBike) => number | undefined;
  format: (value: number) => string;
}

const unit = (symbol: string) => (value: number) =>
  `${formatNumber(value)} ${symbol}`;
const rounded = (symbol: string) => (value: number) =>
  `${formatNumber(Math.round(value))} ${symbol}`;

const RANGE: Metric = {
  name: 'la autonomía',
  best: 'que más autonomía tiene',
  reason: 'más autonomía',
  higherIsBetter: true,
  value: ({ specs: { tankL, consumptionL100Km } }) =>
    tankL && consumptionL100Km ? (tankL / consumptionL100Km) * 100 : undefined,
  format: rounded('km'),
};

const METRICS: Metric[] = [
  {
    spec: 'powerKw',
    name: 'la potencia',
    best: 'más potente',
    reason: 'más potencia',
    higherIsBetter: true,
    value: ({ specs }) => specs.powerKw && specs.powerKw * CV_PER_KW,
    format: rounded('CV'),
  },
  {
    spec: 'torqueNm',
    name: 'el par motor',
    best: 'que más par tiene',
    reason: 'más par motor',
    higherIsBetter: true,
    value: ({ specs }) => specs.torqueNm,
    format: unit('Nm'),
  },
  {
    spec: 'topSpeedKmh',
    name: 'la velocidad máxima',
    best: 'más rápida',
    reason: 'más velocidad punta',
    higherIsBetter: true,
    value: ({ specs }) => specs.topSpeedKmh,
    format: unit('km/h'),
  },
  {
    spec: 'weightKg',
    name: 'el peso',
    best: 'más ligera',
    reason: 'menos peso',
    higherIsBetter: false,
    value: ({ specs }) => specs.weightKg,
    format: unit('kg'),
  },
  {
    spec: 'seatHeightMm',
    name: 'la altura del asiento',
    best: 'de asiento más bajo',
    reason: 'llegar mejor al suelo',
    higherIsBetter: false,
    value: ({ specs }) => specs.seatHeightMm,
    format: unit('mm'),
  },
  {
    spec: 'consumptionL100Km',
    name: 'el consumo',
    best: 'que menos gasta',
    reason: 'gastar menos gasolina',
    higherIsBetter: false,
    value: ({ specs }) => specs.consumptionL100Km,
    format: unit('l/100 km'),
  },
  RANGE,
  {
    spec: 'priceEur',
    name: 'el precio',
    best: 'más barata',
    reason: 'pagar menos',
    higherIsBetter: false,
    value: ({ specs }) => specs.priceEur,
    format: unit('€'),
  },
];

/** Por debajo de esta diferencia relativa, dos motos empatan. */
const TIE = 0.02;

/** Posiciones de las motos que ganan; vacío si empatan todas o no hay con qué comparar. */
function winners(metric: Metric, bikes: IndexedBike[]): number[] {
  const values = bikes.map(metric.value);
  const known = values.filter((value) => value !== undefined);
  if (known.length < 2) return [];
  const top = metric.higherIsBetter ? Math.max(...known) : Math.min(...known);
  const best = values.flatMap((value, index) =>
    value !== undefined && Math.abs(value - top) <= top * TIE ? [index] : [],
  );
  return best.length < known.length ? best : [];
}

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
      values: bikes.map((bike) => {
        const km = RANGE.value(bike);
        return km === undefined ? undefined : RANGE.format(km);
      }),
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
    const value = metric.value(bike);
    return value === undefined
      ? []
      : [{ index, name: names[index] ?? '', text: metric.format(value) }];
  });
  if (known.length < 2) return undefined;
  const best = winners(metric, bikes);
  const list = (items: typeof known) =>
    joinList(items.map(({ name, text }) => `${text} de ${name}`));
  if (!best.length)
    return `En ${metric.name.replace(/^(la|el) /, '')} están a la par: ${list(known)}.`;
  const won = known.filter(({ index }) => best.includes(index));
  const lost = known.filter(({ index }) => !best.includes(index));
  const [only] = won;
  return won.length === 1 && only
    ? `${capitalize(only.name)} es la ${metric.best}, con ${only.text}, frente a ${list(lost)}.`
    : `En ${metric.name.replace(/^(la|el) /, '')} destacan ${joinList(won.map(({ name, text }) => `${name} (${text})`))}, frente a ${list(lost)}.`;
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
    return own.length ? [`${name} si buscas ${joinList(own)}`] : [];
  });
  return choices.length ? `Elige ${choices.join('; ')}.` : undefined;
}

function describeGaps(bikes: IndexedBike[], names: string[]): string[] {
  const missing = METRICS.map((metric) => ({
    name: metric.name,
    from: names.filter(
      (_, index) => bikes[index] && metric.value(bikes[index]) === undefined,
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
    formatSpec('displacementCc', bike.specs),
    yearRange(bike),
  ].filter(Boolean);
  return `la ${fullName(bike)} (${details.join(', ')})`;
}

export function compare(bikes: IndexedBike[], notFound: string[]): Comparison {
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
  if (notFound.length)
    summary.push(
      `No encuentro ${joinList(notFound.map((name) => `«${name}»`))} en el catálogo. Revisa el nombre o escribe también la marca.`,
    );
  if (bikes.length === 1)
    summary.push('Hacen falta al menos dos motos para comparar.');
  return {
    kind: 'comparison',
    bikes,
    rows: buildRows(bikes),
    notFound,
    summary,
  };
}
