import { fullName, yearRange } from '~/catalog/names';
import type { Category, IndexedBike } from '~/catalog/schema';
import { formatNumber, withRange } from '~/catalog/specs';
import { demandFor, isOnSale, withEstimates } from './bikes';
import { winners } from './compare';
import { type Criterion, factOf, popular, usesA2 } from './criteria';
import type { Request } from './interpret';
import { isOfBrands, modelKey } from './names';
import { joinList } from './text';

/** Las motos que se tienen en cuenta para redactar el resumen. */
const SUMMARIZED = 12;
/** Si hay menos resultados exactos que este número, la lista se completa con los que se acercan. */
const ENOUGH = 6;

interface Candidate {
  bike: IndexedBike;
  /** Datos de la moto que responden a la búsqueda. */
  facts: string[];
  /** Requisitos que la moto no cumple o que no se pueden comprobar. */
  misses: string[];
}

export interface Recommendation {
  kind: 'recommendation';
  /** Interpretación de la búsqueda. */
  criteria: string[];
  /** Número de motos que cumplen todos los requisitos, aunque no quepan en la lista. */
  total: number;
  candidates: Candidate[];
  summary: string[];
  /** Frases del resumen que solo son ciertas si se enseñan todas las motos. */
  ofWhole: string[];
  /** Frases del resumen que solo son ciertas si las motos siguen en su orden. */
  ofOrder: string[];
}

interface Ranked {
  bike: IndexedBike;
  misses: string[];
  /**
   * Distancia hasta cumplir los requisitos. Un dato que falta cuenta algo más que no alcanzar el
   * límite por poco.
   */
  distance: number;
  score: number;
  /** Posición en los superlativos solicitados. El valor menor va primero. */
  place: number;
  demand: number;
}

/**
 * Valor de un dato que falta. Es algo mejor que un dato malo, pero sin favorecer a una ficha vacía.
 */
const UNKNOWN_SCORE = 0.1;

/** A partir de este valor, la moto se encuentra con facilidad y solo cuenta el encaje. */
const EASY_TO_FIND = 500;
const DEMAND_WEIGHT = 2;

/** Con `demand`, las motos difíciles de encontrar bajan en la lista aunque encajen. */
function rank(
  bike: IndexedBike,
  criteria: Criterion[],
  demand?: number,
): Ranked {
  const misses: string[] = [];
  let distance = 0;
  let points = 0;
  let weights = 0;
  if (demand !== undefined) {
    const ease = Math.log(1 + demand) / Math.log(1 + EASY_TO_FIND);
    points = DEMAND_WEIGHT * Math.min(1, ease);
    weights = DEMAND_WEIGHT;
  }
  for (const criterion of criteria) {
    const { label, required, weight, score, guess } = criterion;
    const value = score(bike);
    // La etiqueta ya incluye los dos puntos.
    const asked = label.replace(/: (.+)/, ' ($1)');
    if (value === undefined) misses.push(`Sin dato: ${asked}`);
    else if (required && value !== 1) misses.push(`No cumple: ${asked}`);
    if (required) distance += 1 - (value ?? 0.4);
    const guessed = guess?.score(bike);
    // Una estimación orienta, pero vale menos que un dato.
    const assumed = guessed === undefined ? UNKNOWN_SCORE : guessed / 2;
    // La raíz favorece el equilibrio: "potente y que gaste poco" no debe dar como resultado una 125
    // de consumo mínimo.
    points += weight * Math.sqrt(value ?? assumed);
    weights += weight;
  }
  // El redondeo permite que la popularidad decida entre motos con un encaje casi igual.
  const score = weights ? Math.round((points / weights) * 20) : 0;
  return { bike, misses, distance, score, place: 0, demand: demand ?? 0 };
}

/**
 * Suma la posición en cada superlativo, para que en "la más potente y más ligera" se tengan en
 * cuenta los dos.
 */
function addPlaces(ranked: Ranked[], criteria: Criterion[]): void {
  for (const { isExtreme, metric, score } of criteria) {
    if (!isExtreme || !metric) continue;
    const figureOf = ({ bike }: Ranked) =>
      score(bike) && withRange(bike.specs)[metric.spec];
    const values = [...new Set(ranked.map(figureOf))]
      .filter((value) => value !== undefined)
      .sort((a, b) => (metric.higherIsBetter ? b - a : a - b));
    const places = new Map<number | undefined, number>(
      values.map((value, place) => [value, place]),
    );
    for (const item of ranked)
      item.place += places.get(figureOf(item)) ?? values.length;
  }
}

const OFF_ROAD: (Category | undefined)[] = ['trial', 'cross', 'enduro'];

/**
 * Una moto de monte solo aparece en primer lugar si se piden el tipo, la marca, un uso por campo o
 * un superlativo.
 */
function sinkOffRoad(
  ranked: Ranked[],
  { criteria, brands, named }: Request,
): void {
  const isAsked = criteria.some(
    ({ isFilter, isRejection, isExtreme, isOffRoad }) =>
      (isFilter && !isRejection) || isExtreme || isOffRoad,
  );
  if (named || brands.length || isAsked) return;
  for (const item of ranked)
    if (OFF_ROAD.includes(item.bike.category)) item.place += 1;
}

const byFit = (a: Ranked, b: Ranked) =>
  a.distance - b.distance ||
  a.place - b.place ||
  b.score - a.score ||
  // A igual encaje, va antes la moto que tiene los datos que lo demuestran.
  a.misses.length - b.misses.length ||
  b.demand - a.demand ||
  b.bike.yearTo - a.bike.yearTo;

/**
 * "Moto A2" no pide un scooter, aunque alguno llegue a la potencia del carnet. En las comparativas no
 * se aplica, porque ahí se dice cuál aprovecha mejor el A2.
 */
function demoteScooters(criteria: Criterion[]): Criterion[] {
  const isAsked = criteria.some(
    ({ label, isRejection }) => !isRejection && label.includes('scooter'),
  );
  if (isAsked) return criteria;
  return criteria.map((criterion) =>
    criterion === usesA2
      ? {
          ...usesA2,
          score: (bike) => {
            const score = usesA2.score(bike);
            return score && bike.category === 'scooter' ? score / 2 : score;
          },
        }
      : criterion,
  );
}

/** Motos entre las que se elige: las citadas o las de la marca, y solo las del tipo solicitado. */
function choosePool(
  { criteria, brands, excludedBrands, named }: Request,
  catalog: IndexedBike[],
): IndexedBike[] {
  const isExcluded = isOfBrands(excludedBrands);
  // Ni la marca ni el tipo descartan una moto citada, porque "multistrada enduro" es un nombre.
  if (named) return named.filter((bike) => !isExcluded(bike));
  const filters = criteria.filter(({ isFilter }) => isFilter);
  const isWanted = isOfBrands(brands);
  return catalog.filter(
    (bike) =>
      (!brands.length || isWanted(bike)) &&
      !isExcluded(bike) &&
      filters.every(({ score }) => score(bike) === 1),
  );
}

const isInName = (label: string, model: string) =>
  model.toLowerCase().includes(label.replace('Tipo: ', ''));

/**
 * En "Me ofrecen una R1 pero no quiero deportivas", la moto citada no es del tipo solicitado, por
 * lo que no es la que se busca.
 */
function withoutMisfit(request: Request, catalog: IndexedBike[]): Request {
  const { criteria, named = [], name } = request;
  const filters = criteria.filter(({ isFilter }) => isFilter);
  const isMisfit =
    named.length > 0 &&
    filters.length > 0 &&
    named.every((bike) => filters.some(({ score }) => score(bike) === 0));
  if (!isMisfit) return request;
  // "Multistrada Enduro" es un nombre, aunque la moto sea una trail.
  const namesake = filters.find(({ label }) =>
    named.some(({ model }) => isInName(label, model)),
  );
  if (namesake)
    return {
      ...request,
      named: named.filter(({ model }) => isInName(namesake.label, model)),
      criteria: criteria.filter((criterion) => criterion !== namesake),
    };
  const others = { ...request, named: undefined, name: undefined };
  return choosePool(others, catalog).length
    ? { ...others, misfit: name }
    : request;
}

/**
 * Las motos más vendidas se calculan igual que en la portada, con todas las generaciones del
 * modelo.
 */
export function withAllSales(bikes: IndexedBike[], catalog: IndexedBike[]) {
  const models = Map.groupBy(catalog, modelKey);
  return bikes.map((bike) => ({
    ...bike,
    registrations: (models.get(modelKey(bike)) ?? []).reduce(
      (sum, { registrations = 0 }) => sum + registrations,
      0,
    ),
  }));
}

export function recommend(
  asked: Request,
  catalog: IndexedBike[],
): Recommendation {
  const request = withoutMisfit(asked, catalog);
  const { brands, excludedBrands, named, name } = request;
  // Quien pide una época ya sabe que la moto será antigua.
  const isDated = request.criteria.some(({ isPeriod }) => isPeriod);
  const criteria = demoteScooters(request.criteria).map((criterion) =>
    // «La más barata de 2010» no se sigue vendiendo, y se decide por la tarifa de entonces.
    isDated && criterion.isExtreme && criterion.metric?.spec === 'priceEur'
      ? {
          ...criterion,
          score: ({ specs }: IndexedBike) => specs.priceEur && 1,
        }
      : criterion,
  );
  const labels = [
    ...(brands.length ? [`Marca: ${brands.join(' o ')}`] : []),
    // Sin este aviso no se sabría que solo se ha consultado ese modelo.
    ...(name ? [`Modelo: «${name}»`] : []),
    ...(excludedBrands.length
      ? [`Que no sea ${excludedBrands.join(' ni ')}`]
      : []),
    ...criteria.map(({ label }) => label),
  ];
  if (!labels.length && !named)
    return {
      kind: 'recommendation',
      criteria: [],
      total: 0,
      candidates: [],
      summary: [explainNothingUnderstood(request)],
      ofWhole: [],
      ofOrder: [],
    };

  const pool = choosePool(request, catalog);
  const isSummed = criteria.includes(popular) && !isDated && !named;
  const ranked = (isSummed ? withAllSales(pool, catalog) : pool).map((bike) =>
    rank(bike, criteria, isDated ? (bike.registrations ?? 0) : demandFor(bike)),
  );
  addPlaces(ranked, criteria);
  sinkOffRoad(ranked, request);
  // Cuando se cita un nombre, el orden de coincidencia ya es el adecuado.
  if (criteria.length || !named) ranked.sort(byFit);
  const distinct = named ? ranked : onePerModel(ranked);
  const fits = distinct.filter(({ distance }) => !distance).length;
  const isEnough = fits >= ENOUGH;
  const tolerated = isEnough ? 0 : Math.max(1, distinct[0]?.distance ?? 0);
  const chosen = distinct
    .filter(({ distance }) => distance <= tolerated)
    .slice(0, isEnough ? undefined : fits ? ENOUGH : SUMMARIZED);
  // Primero va una generación de cada modelo. Las demás que también cumplen van detrás de ellas.
  const isShown = new Set(distinct);
  const others = ranked.filter((item) => !item.distance && !isShown.has(item));
  const total = fits + others.length;
  const list = [...chosen.slice(0, fits), ...others, ...chosen.slice(fits)];
  const explain = ({ bike, misses }: Ranked) => ({
    bike,
    facts: criteria.length ? factsFor(bike, criteria) : describe(bike),
    misses,
  });
  return {
    kind: 'recommendation',
    criteria: labels,
    total,
    candidates: list.map(explain),
    ...summarize(
      request,
      list.slice(0, SUMMARIZED).map(explain),
      list.length > SUMMARIZED,
      total,
      // Es posible que cumplan los requisitos, pero falta el dato que lo confirma.
      ranked.filter(
        ({ distance, misses }) =>
          distance && !misses.some((miss) => miss.startsWith('No cumple')),
      ).length,
      explainUnranked(
        criteria,
        ranked.filter(({ distance }) => !distance),
        isDated,
      ),
      isSummed,
    ),
  };
}

/**
 * Posiciones de las motos que mejor responden a un criterio. La lista queda vacía si están
 * igualadas.
 */
function bestAt(criterion: Criterion, bikes: IndexedBike[]): number[] {
  const { metric, required, isExtreme, score } = criterion;
  // A partir de cierta potencia, para la carretera da igual tener más.
  if (
    metric?.spec === 'powerKw' &&
    !required &&
    !isExtreme &&
    bikes.every((bike) => score(bike) === 1)
  )
    return [];
  // «¿Cuál pesa menos?» se contesta aunque la diferencia sea pequeña.
  if (metric) return winners(metric, bikes, isExtreme && 0);
  const scores = bikes.map((bike) =>
    criterion === popular ? (bike.registrations ?? 0) : (score(bike) ?? 0),
  );
  // Entre un tipo de moto y otro solo se tienen en cuenta las diferencias claras.
  const lowest = Math.max(...scores) - (required ? 0 : 0.1);
  const best = scores.flatMap((value, i) => (value >= lowest ? i : []));
  return best.length < bikes.length ? best : [];
}

/**
 * Indica cuál de las motos comparadas responde mejor a los demás criterios, solo con los datos que
 * se conocen de todas.
 */
export function chooseFor(
  criteria: Criterion[],
  cited: IndexedBike[],
): { verdict: string; details: string } {
  const bikes = cited.map(withEstimates);
  const outdated = bikes.every(isOnSale)
    ? []
    : criteria.filter(({ metric }) => metric?.spec === 'priceEur');
  const known = criteria.filter(
    (criterion) =>
      !outdated.includes(criterion) &&
      bikes.every(
        (bike) =>
          (criterion.metric
            ? bike.specs[criterion.metric.spec]
            : criterion.score(bike)) !== undefined,
      ),
  );
  const unknown = criteria.filter(
    (criterion) => !known.includes(criterion) && !outdated.includes(criterion),
  );
  const list = (items: Criterion[], link?: 'ni') =>
    joinList(
      items.map(({ label }) => `«${label}»`),
      link,
    );
  const nameOf = (bike: IndexedBike) =>
    bikes.filter((other) => fullName(other) === fullName(bike)).length > 1
      ? `${fullName(bike)} de ${yearRange(bike)}`
      : fullName(bike);
  // Si todos los criterios son cifras, destaca la misma moto que en la tabla.
  const isNumeric = known.every(({ metric }) => metric);
  const ranked = bikes
    .map((bike, index) => {
      const fit = rank(bike, known);
      const won = known.filter(
        ({ metric }) => metric && winners(metric, bikes).includes(index),
      );
      return {
        ...fit,
        place: -won.filter(({ isExtreme }) => isExtreme).length,
        score: isNumeric
          ? won.reduce((sum, { weight }) => sum + weight, 0)
          : fit.score,
      };
    })
    .sort(byFit);
  const [first, second] = ranked;
  const isTie =
    first?.distance === second?.distance &&
    first?.place === second?.place &&
    first?.score === second?.score;
  const sentences = ranked.flatMap(({ bike }) => {
    const missed = known.filter(
      ({ required, score }) => required && score(bike) !== 1,
    );
    if (!missed.length) return [];
    const others = missed.filter(({ need }) => !need?.(bike));
    const facts = joinList(factsFor(bike, others));
    return `La ${nameOf(bike)} ${[
      ...missed.flatMap(({ need }) => need?.(bike) ?? []),
      ...(others.length
        ? [`no cumple ${list(others, 'ni')}${facts && `, con ${facts}`}`]
        : []),
    ].join(', y ')}.`;
  });
  if (outdated.length)
    sentences.push(
      `Para ${list(outdated)} no se puede elegir porque alguna ya no se vende nueva.`,
    );
  if (unknown.length)
    sentences.push(
      `Para ${list(unknown)} no se puede elegir porque falta el dato de alguna.`,
    );
  const bests = known.map((criterion) => bestAt(criterion, bikes).join());
  const winning = [...new Set(bests)];
  const verdicts: string[] = [];
  // Lo que cumplen todas o no distingue a ninguna no ayuda a elegir.
  const even: string[] = [];
  for (const best of winning) {
    const items = known.filter((_, i) => bests[i] === best);
    if (!best) {
      const met = items.filter(
        ({ required, score }) =>
          required && bikes.every((bike) => score(bike) === 1),
      );
      const tied = items.filter((item) => !met.includes(item));
      if (met.length)
        even.push(
          `${bikes.length > 2 ? 'Todas' : 'Las dos'} cumplen ${list(met)}.`,
        );
      if (tied.length) even.push(`Para ${list(tied)} no destaca ninguna.`);
      continue;
    }
    const names = best
      .split(',')
      .flatMap((index) => bikes[Number(index)] ?? [])
      .map((bike) => `la ${nameOf(bike)}`);
    const isShort = items.some(
      ({ required, score }) =>
        required && bikes.every((bike) => score(bike) !== 1),
    );
    const verb = isShort ? 'se acerca' : 'encaja';
    const isClose = items.every(
      ({ metric, isExtreme }) =>
        isExtreme && metric && winners(metric, bikes).join() !== best,
    );
    verdicts.push(
      `Para ${list(items)} ${verb}${names.length > 1 ? 'n' : ''} ${isShort ? 'más' : 'mejor'}${isClose ? ', por poco,' : ''} ${joinList(names)}.`,
    );
  }
  const details = [...even, ...sentences];
  if (first && !isTie && verdicts.length > 1)
    return {
      verdict: `En conjunto, ${first.misses.length ? 'se acerca más' : 'encaja mejor'} la ${nameOf(first.bike)}.`,
      details: [...verdicts, ...details].join(' '),
    };
  return { verdict: verdicts.join(' '), details: details.join(' ') };
}

const factsFor = (bike: IndexedBike, criteria: Criterion[]) => [
  ...new Set(criteria.flatMap(({ fact }) => fact?.(bike) ?? [])),
];

/** Datos básicos para quien solo indica el nombre: "¿qué tal es la MT-07?". */
const describe = (bike: IndexedBike) =>
  (['displacementCc', 'powerKw', 'weightKg', 'seatHeightMm'] as const).flatMap(
    (spec) => factOf(spec)(bike) ?? [],
  );

/** Conserva solo la generación de cada modelo que mejor encaja. */
function onePerModel(ranked: Ranked[]): Ranked[] {
  const seen = new Set<string>();
  return ranked.filter(({ bike }) => {
    const key = modelKey(bike);
    return !seen.has(key) && seen.add(key);
  });
}

const explainNothingUnderstood = ({ unsupported }: Request) =>
  unsupported.length
    ? `El catálogo no tiene datos sobre ${joinList(unsupported)}. Puedes indicar la cilindrada, el tipo de moto, el uso o tu estatura.`
    : 'No se ha entendido la búsqueda. Puedes indicar la cilindrada, el tipo de moto, el uso, tu estatura o el nombre de un modelo.';

/** La "más ligera" se determina solo entre las motos que tienen el dato. */
const explainUnranked = (
  criteria: Criterion[],
  ranked: Ranked[],
  isDated: boolean,
) =>
  criteria.flatMap(({ isExtreme, label, score, metric }) => {
    const count = ranked.filter(({ bike }) => score(bike) === undefined).length;
    if (isExtreme && count && metric?.spec === 'priceEur' && !isDated)
      return count === ranked.length
        ? `«${label}» no se puede decidir porque no consta el precio de ninguna que siga a la venta, y la tarifa de hace años no dice cuánto cuesta ahora.`
        : `«${label}» se decide por la tarifa de nueva en Países Bajos, solo entre las motos que siguen a la venta y tienen el dato: ${formatNumber(ranked.length - count)} de ${formatNumber(ranked.length)}.`;
    return isExtreme && count
      ? `«${label}» se decide entre las motos que tienen el dato, que falta en ${formatNumber(count)} de ${formatNumber(ranked.length)}.`
      : [];
  });

/** Avisa de los datos que faltan y de cuáles se han sustituido por una estimación. */
function explainGaps(
  criteria: Criterion[],
  candidates: Candidate[],
  isCut: boolean,
): string[] {
  const unknown: string[] = [];
  const guessed: string[] = [];
  for (const { label, required, isExtreme, score, guess } of criteria) {
    const missing = candidates.filter(({ bike }) => score(bike) === undefined);
    const gap = (count: number) =>
      `«${label}» en ${count} de ${isCut ? `las ${candidates.length} primeras` : candidates.length}`;
    const isGuessed = missing.filter(
      ({ bike }) => guess?.score(bike) !== undefined,
    ).length;
    if (guess && isGuessed)
      guessed.push(
        required && missing.length > isGuessed
          ? `${gap(missing.length)} (en ${isGuessed} se estima por ${guess.basis})`
          : `${gap(isGuessed)} (se estima por ${guess.basis})`,
      );
    if (missing.length > isGuessed && !required && !isExtreme)
      unknown.push(gap(missing.length - isGuessed));
  }
  return [
    ...(guessed.length
      ? [
          `Falta el dato de ${joinList(guessed)}. En esos casos, el orden es orientativo.`,
        ]
      : []),
    ...(unknown.length
      ? [`Faltan datos para valorar ${joinList(unknown)}.`]
      : []),
  ];
}

/**
 * Un rechazo que no se ha entendido puede invertir la respuesta, por lo que se avisa antes de
 * mostrarla.
 */
export const explainDoubts = ({ doubts }: Pick<Request, 'doubts'>) =>
  doubts.length
    ? [
        `No se ha entendido ${joinList(doubts.map((words) => `«${words}»`))}. Comprueba que los resultados lo respetan.`,
      ]
    : [];

/** Peticiones que no se pueden responder y que se indican en un aviso. */
export const explainLimits = ({
  unsupported,
  refused,
  ignored,
}: Pick<Request, 'unsupported' | 'refused' | 'ignored'>): string[] => [
  ...(refused.length
    ? [
        `No se pueden descartar motos por ${joinList(refused.map((label) => `«${label}»`))}. Compruébalo en cada una.`,
      ]
    : []),
  ...(unsupported.length
    ? [
        `El catálogo no permite valorar ${joinList(unsupported)}, por lo que la respuesta no tiene en cuenta esa parte de la búsqueda.`,
      ]
    : []),
  ...(ignored.length
    ? [
        `No se ha entendido ${joinList([...new Set(ignored)].map((words) => `«${words}»`))}.`,
      ]
    : []),
];

function summarize(
  request: Request,
  candidates: Candidate[],
  isCut: boolean,
  total: number,
  uncertain: number,
  unranked: string[],
  isSummed: boolean,
): Pick<Recommendation, 'summary' | 'ofWhole' | 'ofOrder'> {
  const { criteria, named } = request;
  const [first, ...others] = candidates;
  const ofWhole: string[] = [];
  const ofOrder: string[] = [];
  if (!first) {
    const summary = [
      `Ninguna moto del catálogo cumple ${joinList(
        [
          ...(request.brands.length
            ? [`Marca: ${request.brands.join(' o ')}`]
            : []),
          ...(named && request.name ? [`Modelo: ${request.name}`] : []),
          ...criteria.flatMap(({ isFilter, label }) => (isFilter ? label : [])),
          ...request.excludedBrands.map((brand) => `Que no sea ${brand}`),
        ].map((label) => `«${label}»`),
      )}.`,
      ...explainLimits(request),
    ];
    return { summary, ofWhole, ofOrder };
  }
  const summary = [
    ...explainDoubts(request),
    ...criteria.flatMap(({ note }) => note ?? []),
  ];
  if (request.misfit)
    summary.push(
      `La «${request.misfit}» no es del tipo que pides, así que se muestran otras que sí lo son.`,
    );
  const isWhole = ![
    request.doubts,
    request.ignored,
    request.unsupported,
    request.refused,
  ].some(({ length }) => length);
  // Las preferencias no descartan motos. Indicar que todas las "cumplen" no sería correcto.
  const wishes = criteria.filter(({ required, weight, isExtreme }) =>
    Boolean(!required && (weight || isExtreme)),
  );
  if (criteria.some(({ required }) => required)) {
    const met = wishes.length
      ? `los requisitos${isWhole ? '' : ' que se han entendido'}`
      : isWhole
        ? 'todo lo que pides'
        : 'los criterios que se han entendido';
    if (total)
      ofWhole.push(
        `${formatNumber(total)} ${total === 1 ? 'moto cumple' : 'motos cumplen'} ${met}.`,
        ...(uncertain
          ? [
              `En ${formatNumber(uncertain)} más no se puede comprobar porque falta algún dato.`,
            ]
          : []),
      );
    else {
      summary.push(
        uncertain
          ? 'No se puede saber si alguna moto cumple todo lo que pides.'
          : 'Con los datos disponibles, ninguna moto cumple todo lo que pides.',
      );
      ofWhole.push(
        `${uncertain ? `En ${formatNumber(uncertain)} falta algún dato. ` : ''}Estas son las que más se acercan.`,
      );
    }
    summary.push(...ofWhole);
    if (total > 1 && wishes.length)
      ofOrder.push(
        `${joinList(wishes.map(({ label }) => `«${label}»`))} no ${wishes.length > 1 ? 'descartan' : 'descarta'} ninguna moto y solo ${wishes.length > 1 ? 'influyen' : 'influye'} en el orden.`,
      );
    summary.push(...ofOrder);
  }
  if (named && !criteria.some(({ required }) => required)) {
    ofWhole.push(
      `${formatNumber(total)} ${total === 1 ? 'moto coincide' : 'motos coinciden'} con ese nombre.`,
    );
    summary.push(...ofWhole);
  }

  const facts = first.facts.length ? `: ${joinList(first.facts)}` : '';
  summary.push(
    `La que mejor encaja es la ${fullName(first.bike)} (${yearRange(first.bike)})${facts}.`,
  );
  // Las motos que cumplen todos los requisitos van primero. Si las hay, solo se citan esas.
  // Otra generación de una moto ya citada no añade nada, porque se escribiría igual.
  const next = [
    ...new Set(
      others
        .slice(0, total ? total - 1 : undefined)
        .map(({ bike }) => fullName(bike)),
    ),
  ]
    .filter((name) => name !== fullName(first.bike))
    .slice(0, 2)
    .map((name) => `la ${name}`);
  if (next.length && !named) summary.push(`Después, ${joinList(next)}.`);

  if (isSummed)
    summary.push(
      'Las matriculaciones suman las de España y Países Bajos y todas las generaciones de cada modelo.',
    );
  const gaps = [...unranked, ...explainGaps(criteria, candidates, isCut)];
  ofWhole.push(...gaps);
  ofOrder.push(...gaps);
  summary.push(...gaps, ...explainLimits(request));
  return { summary, ofWhole, ofOrder };
}
