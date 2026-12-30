import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import {
  CATEGORY_NAMES,
  formatSpec,
  isInapplicable,
  type NumericSpec,
  SPEC_KEYS,
  specLabel,
} from '~/catalog/specs';
import { isOnSale, withEstimates } from './bikes';
import type { Criterion } from './criteria';
import { describeLicence, LICENCES, licenceFor } from './licence';
import { joinList } from './text';

interface Row {
  label: string;
  /** Un valor por moto, en el mismo orden. Es `undefined` si falta el dato. */
  values: (string | undefined)[];
  /** Posiciones de las motos que destacan en este dato. */
  best: number[];
  /** Tamaño de cada cifra respecto a la mayor, de 0 a 1, para dibujarla. */
  shares?: (number | undefined)[];
}

export interface Comparison {
  kind: 'comparison';
  bikes: IndexedBike[];
  rows: Row[];
  summary: string[];
  /** Frases del resumen que se destacan: la respuesta a lo que se pregunta y qué moto elegir. */
  verdict: string[];
  /** Frase del resumen que repite las cifras de la tabla. */
  prose: string;
}

type Figure = NonNullable<Criterion['metric']>;

interface Metric extends Figure {
  /** Nombre con artículo, como "la potencia". */
  name: string;
  /** Texto que completa "es la ...", como "más potente". */
  best: string;
  /** Texto que completa "si buscas ...", como "más potencia". */
  reason: string;
}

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
    higherIsBetter: false,
  },
  {
    spec: 'dryWeightKg',
    name: 'el peso en seco',
    best: 'más ligera en seco',
    reason: 'menos peso',
    higherIsBetter: false,
  },
  {
    spec: 'seatHeightMm',
    name: 'la altura del asiento',
    best: 'de asiento más bajo',
    reason: 'llegar mejor al suelo',
    higherIsBetter: false,
  },
  {
    spec: 'consumptionL100Km',
    name: 'el consumo',
    best: 'que menos gasta',
    reason: 'gastar menos gasolina',
    higherIsBetter: false,
  },
  {
    spec: 'rangeKm',
    name: 'la autonomía',
    best: 'que más autonomía tiene',
    reason: 'más autonomía',
    higherIsBetter: true,
  },
  {
    spec: 'priceEur',
    name: 'el precio de tarifa',
    best: 'que menos costaba nueva en Países Bajos',
    reason: 'una tarifa más baja',
    higherIsBetter: false,
  },
];

/** Omite los kW entre paréntesis, que dificultan la lectura dentro de una frase. */
const textOf = ({ spec }: Figure, bike: IndexedBike | undefined) =>
  bike && formatSpec(spec, bike.specs)?.replace(/ \(.*/, '');

/**
 * Por debajo de esta diferencia relativa, dos motos se consideran empatadas. Una diferencia de un
 * centímetro y medio en el asiento sí se aprecia.
 */
const tieFor = ({ spec }: Figure) => (spec === 'seatHeightMm' ? 0.015 : 0.03);

/**
 * Posiciones de las motos que destacan entre las que tienen el dato. La lista queda vacía si
 * empatan.
 */
function leaders(
  metric: Figure,
  bikes: IndexedBike[],
  tie = tieFor(metric),
): number[] {
  const values = bikes.map(({ specs }) => specs[metric.spec]);
  const known = values.filter((value) => value !== undefined);
  const top = metric.higherIsBetter ? Math.max(...known) : Math.min(...known);
  const topText = textOf(metric, bikes[values.indexOf(top)]);
  const best = bikes.flatMap((bike, index) => {
    const value = values[index];
    const isTied =
      value !== undefined &&
      (Math.abs(value - top) <= top * tie || textOf(metric, bike) === topText);
    return isTied ? [index] : [];
  });
  return best.length < known.length ? best : [];
}

/** Si falta el dato de alguna moto, no se puede indicar cuál es la mejor. */
export const winners = (metric: Figure, bikes: IndexedBike[], tie?: number) =>
  bikes.every(({ specs }) => specs[metric.spec] !== undefined)
    ? leaders(metric, bikes, tie)
    : [];

/** Responde a "¿Cuál pesa más?", porque las cifras solo destacan la moto que menos pesa. */
export function answerMost(text: string, bikes: IndexedBike[]): string[] {
  const [, verb] =
    /\b(?:cual|moto).* que mas (pesa|gasta|consume)/.exec(text) ?? [];
  if (!verb || bikes.length < 2) return [];
  const isWeight = verb === 'pesa';
  const metric: Figure = {
    spec: isWeight ? 'weightKg' : 'consumptionL100Km',
    higherIsBetter: true,
  };
  const does = isWeight ? 'pesa' : 'gasta';
  const names = shortNames(bikes);
  if (bikes.some(({ fuel }) => isInapplicable(metric.spec, fuel))) return [];
  if (bikes.some(({ specs }) => specs[metric.spec] === undefined))
    return [
      `No se puede saber cuál ${does} más porque falta el dato de alguna.`,
    ];
  const [index, ...others] = winners(metric, bikes);
  if (index === undefined)
    return [
      `${isWeight ? 'Pesan' : 'Gastan'} casi lo mismo: ${joinList(bikes.map((bike, position) => `${textOf(metric, bike)} ${names[position]}`))}.`,
    ];
  if (others.length) return [];
  return [
    `La que más ${does} es ${names[index]}, con ${textOf(metric, bikes[index])}.`,
  ];
}

const NOT_APPLICABLE = 'No aplica';

function sharesOf(spec: NumericSpec, bikes: IndexedBike[]) {
  const values = bikes.map(({ specs }) => specs[spec]);
  const highest = Math.max(...values.map((value) => value ?? 0));
  return values.map((value) => value && value / highest);
}

function buildRows(bikes: IndexedBike[]): Row[] {
  const rows: Row[] = [
    {
      label: 'Tipo',
      values: bikes.map(({ category }) => category && CATEGORY_NAMES[category]),
      best: [],
    },
    { label: 'Carnet mínimo', values: bikes.map(describeLicence), best: [] },
    ...SPEC_KEYS.map((key) => {
      const metric = METRICS.find(({ spec }) => spec === key);
      return {
        label: specLabel(key),
        values: bikes.map(({ specs, fuel }) =>
          isInapplicable(key, fuel) ? NOT_APPLICABLE : formatSpec(key, specs),
        ),
        best: metric ? winners(metric, bikes) : [],
        ...(metric && { shares: sharesOf(metric.spec, bikes) }),
      };
    }),
  ];
  return rows.filter(({ values }) =>
    values.some((value) => value && value !== NOT_APPLICABLE),
  );
}

/** Nombre del modelo. Incluye los años cuando se comparan dos generaciones del mismo. */
function shortNames(bikes: IndexedBike[]): string[] {
  return bikes.map((bike) => {
    const namesakes = bikes.filter(({ model }) => model === bike.model);
    if (namesakes.length < 2) return `la ${bike.model}`;
    const isSamePeriod = namesakes.some(
      (one) => one !== bike && yearRange(one) === yearRange(bike),
    );
    return `la ${fullName(bike)} de ${isSamePeriod ? (formatSpec('displacementCc', bike.specs) ?? yearRange(bike)) : yearRange(bike)}`;
  });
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
  const won = known.filter(({ index }) => best.includes(index));
  const lost = known.filter(({ index }) => !best.includes(index));
  const [only] = won;
  const scope =
    known.length < bikes.length ? 'De las que tienen el dato, ' : '';
  if (!best.length)
    return capitalize(`${scope}en ${topic} están a la par: ${list(known)}.`);
  // Con tres o cuatro motos, repetir las cifras de la tabla dificultaría la lectura del resumen.
  const rest = bikes.length > 2 ? '' : `, frente a ${list(lost)}`;
  const sentence =
    won.length === 1 && only
      ? `${only.name} es la ${metric.best}, con ${only.text}${rest}.`
      : `en ${topic} las mejores son ${joinList(won.map(({ name, text }) => `${name} (${text})`))}${rest}.`;
  return capitalize(scope + sentence);
}

function choose(bikes: IndexedBike[], names: string[]): string[] {
  const isWeighed = bikes.every(({ specs }) => specs.weightKg !== undefined);
  const choices = new Map<string, string[]>();
  const others = new Map<
    string,
    { best: string; near: string; owners: string[] }
  >();
  names.forEach((name, index) => {
    const won = METRICS.filter(
      (metric) =>
        // El peso en seco solo se usa si falta el otro, porque ambos pueden contradecirse.
        !(metric.spec === 'dryWeightKg' && isWeighed) &&
        !(metric.spec === 'priceEur' && !bikes.every(isOnSale)) &&
        winners(metric, bikes).includes(index),
    );
    // Un motivo compartido con otra moto solo se menciona si no hay ninguno propio. Además, la
    // cifra debe ser la mejor, porque no se elige por el peso una moto que pesa 1 kg más que la otra.
    const own = won.filter((metric) => winners(metric, bikes).length === 1);
    const first = won.filter((metric) =>
      winners(metric, bikes, 0).includes(index),
    );
    const reasons = (own.length ? own : first).map(({ reason }) => reason);
    const text = joinList([...new Set(reasons)]);
    if (text) choices.set(text, [...(choices.get(text) ?? []), name]);
    else {
      const namesOf = (isIn: (metric: Metric) => boolean) =>
        joinList(METRICS.filter(isIn).map(({ name }) => name));
      // Las cifras casi iguales no cuentan, porque el resumen dice que están a la par.
      const isNear = (metric: Metric) => winners(metric, bikes).includes(index);
      const isFirst = (metric: Metric) =>
        isNear(metric) && winners(metric, bikes, 0).includes(index);
      // La moto puede ser la mejor en un dato que no se usa para elegir, como el precio cuando
      // alguna ya no se vende.
      const best = namesOf(isFirst);
      // La tabla también marca los empates. Si no se mencionan, el veredicto la contradice.
      const near = namesOf((metric) => isNear(metric) && !isFirst(metric));
      const key = `${best}|${near}`;
      const alike = others.get(key)?.owners ?? [];
      others.set(key, { best, near, owners: [...alike, name] });
    }
  });
  if (others.get('|')?.owners.length === bikes.length)
    return ['Ninguna destaca en los datos que se conocen de todas.'];
  return [
    // Las motos con las mismas ventajas se nombran juntas.
    ...(choices.size
      ? [
          `Elige ${[...choices].map(([reasons, owners]) => `${owners.join(' o ')} si buscas ${reasons}`).join('; ')}.`,
        ]
      : []),
    ...[...others.values()].map(({ best, near, owners }) => {
      const isMany = owners.length > 1;
      const are = isMany ? 'son las mejores' : 'es la mejor';
      const verdict =
        [
          best && `${near ? '' : 'solo '}${are} en ${best}`,
          near && `se acerca${isMany ? 'n' : ''} a la mejor en ${near}`,
        ]
          .filter(Boolean)
          .join(' y ') ||
        `no ${are} en ninguno de los datos que se conocen de todas`;
      return `${capitalize(joinList(owners))} ${verdict}.`;
    }),
  ];
}

/** Indica qué motos se pueden llevar con el carnet más bajo, salvo que todas exijan el mismo. */
function describeLicences(bikes: IndexedBike[], names: string[]): string[] {
  const described = bikes.map(describeLicence);
  if (described.includes(undefined) || new Set(described).size < 2) return [];
  const needed = bikes.map(licenceFor);
  const lowest = LICENCES.find((licence) => needed.includes(licence)) ?? 'A';
  const limited = names.filter(
    (_, index) => described[index] === 'A o A2 limitada',
  );
  const isMany = limited.length > 1 ? 'n' : '';
  if (lowest === 'A')
    return [
      `Con el A2 solo puedes llevar ${joinList(limited)}, si se limita${isMany}.`,
    ];
  return [
    `Con el ${lowest === 'A1' ? 'A1, o con el B desde hace tres años,' : lowest} solo puedes llevar ${joinList(names.filter((_, index) => needed[index] === lowest))}${lowest === 'A2' && limited.length ? `. ${capitalize(joinList(limited))} se puede${isMany} llevar si se limita${isMany}` : ''}.`,
  ];
}

/**
 * Excluye los datos que no se aplican, como la gasolina en una eléctrica o el peso en seco si ya
 * consta el otro.
 */
function lacks(bike: IndexedBike, metric: Metric): boolean {
  if (metric.spec === 'dryWeightKg') return false;
  if (metric.spec === 'weightKg' && bike.specs.dryWeightKg) return false;
  return (
    bike.specs[metric.spec] === undefined &&
    !isInapplicable(metric.spec, bike.fuel)
  );
}

/** Las motos a las que les faltan los mismos datos se agrupan en una sola frase. */
function describeGaps(bikes: IndexedBike[], names: string[]): string[] {
  const isMissingInAll = (metric: Metric) =>
    bikes.every((bike) => lacks(bike, metric));
  const owners = new Map<string, string[]>();
  const add = (owner: string, metrics: Metric[]) => {
    const missing = metrics.map(({ name }) => name);
    const gap = `consta${missing.length > 1 ? 'n' : ''} ${joinList(missing, 'ni')}`;
    if (missing.length) owners.set(gap, [...(owners.get(gap) ?? []), owner]);
  };
  add('ninguna', METRICS.filter(isMissingInAll));
  bikes.forEach((bike, index) => {
    add(
      names[index] ?? '',
      METRICS.filter(
        (metric) => lacks(bike, metric) && !isMissingInAll(metric),
      ),
    );
  });
  return [...owners].map(
    ([gap, whose]) =>
      `De ${joinList(whose)} ${whose.includes('ninguna') ? '' : 'no '}${gap}.`,
  );
}

export function compare(cited: IndexedBike[]): Comparison {
  const bikes = cited.map(withEstimates);
  const names = shortNames(bikes);
  const summary: string[] = [];
  const verdict = bikes.length > 1 ? choose(bikes, names) : [];
  const prose = METRICS.map((metric) => describeMetric(metric, bikes, names))
    .filter(Boolean)
    .join(' ');
  if (bikes.length > 1) {
    summary.push(...verdict);
    if (prose) summary.push(prose);
    summary.push(...describeLicences(bikes, names));
    if (bikes.some(({ specs }, i) => specs.rangeKm !== cited[i]?.specs.rangeKm))
      summary.push(
        'La autonomía de las motos de gasolina es una estimación que se obtiene al dividir el depósito entre el consumo.',
      );
    summary.push(...describeGaps(bikes, names));
  }
  return {
    kind: 'comparison',
    bikes: cited,
    rows: buildRows(bikes),
    summary,
    verdict,
    prose,
  };
}
