import type { Category, IndexedBike } from '~/catalog/schema';
import { formatNumber, withRange } from '~/catalog/specs';
import { demandFor, fullName, withEstimates, yearRange } from './bikes';
import { winners } from './compare';
import { type Criterion, factOf, popular } from './criteria';
import type { Request } from './interpret';
import { isOfBrands, modelKey } from './names';
import { joinList } from './text';

const MAX_RESULTS = 12;
/** Con menos resultados exactos que estos, se completa con los que se acercan. */
const ENOUGH = 6;

interface Candidate {
  bike: IndexedBike;
  /** Datos de la moto que responden a lo pedido. */
  facts: string[];
  /** Requisitos que no cumple o que no se pueden comprobar. */
  misses: string[];
}

export interface Recommendation {
  kind: 'recommendation';
  /** Cómo se ha entendido la búsqueda. */
  criteria: string[];
  /** Cuántas motos cumplen todos los requisitos, aunque no quepan en la lista. */
  total: number;
  candidates: Candidate[];
  summary: string[];
}

interface Ranked {
  bike: IndexedBike;
  misses: string[];
  /** Lo que falta para cumplir los requisitos; un dato que falta, algo más que quedarse a las puertas. */
  distance: number;
  score: number;
  /** Puesto en los superlativos pedidos: el menor, primero. */
  place: number;
  demand: number;
}

/** Lo que vale un dato que falta: algo más que uno malo, para no premiar la ficha vacía. */
const UNKNOWN_SCORE = 0.1;

/** A partir de aquí una moto se encuentra sin problema y solo decide el encaje. */
const EASY_TO_FIND = 500;
const DEMAND_WEIGHT = 2;

/** Con `demand`, las motos difíciles de encontrar bajan aunque encajen. */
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
    if (value === undefined) misses.push(`Sin dato: ${label}`);
    else if (required && value !== 1) misses.push(`No cumple: ${label}`);
    if (required) distance += 1 - (value ?? 0.4);
    const guessed = guess?.score(bike);
    // Una estimación orienta, pero no llega a valer lo que un dato.
    const assumed = guessed === undefined ? UNKNOWN_SCORE : guessed / 2;
    // La raíz premia el equilibrio: "potente y que gaste poco" no es una 125 que gasta poquísimo.
    points += weight * Math.sqrt(value ?? assumed);
    weights += weight;
  }
  // Redondear deja que la popularidad decida entre motos casi igual de adecuadas.
  const score = weights ? Math.round((points / weights) * 20) : 0;
  return { bike, misses, distance, score, place: 0, demand: demand ?? 0 };
}

/** Suma el puesto en cada superlativo, para que en "la más potente y más ligera" cuenten los dos. */
function addPlaces(ranked: Ranked[], criteria: Criterion[]): void {
  for (const { isExtreme, metric } of criteria) {
    if (!isExtreme || !metric) continue;
    const figureOf = ({ bike }: Ranked) => withRange(bike.specs)[metric.spec];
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

/** Una moto de monte solo va delante si se pide el tipo, la marca, ir por campo o un superlativo. */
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
  // A igual encaje, mejor la que tiene los datos que lo demuestran.
  a.misses.length - b.misses.length ||
  b.demand - a.demand ||
  b.bike.yearTo - a.bike.yearTo;

/** Las motos entre las que elegir: las citadas o las de la marca, y solo del tipo pedido. */
function choosePool(
  { criteria, brands, excludedBrands, named }: Request,
  catalog: IndexedBike[],
): IndexedBike[] {
  const isExcluded = isOfBrands(excludedBrands);
  // Ni la marca ni el tipo descartan una moto citada: "multistrada enduro" es un nombre.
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

/** Lo que no trae ninguna ficha se dice una vez, no como un fallo de cada moto. */
function withoutUnknown(request: Request, catalog: IndexedBike[]): Request {
  const isKnown = ({ score, guess }: Criterion) =>
    guess ||
    !catalog.length ||
    catalog.some((bike) => score(bike) !== undefined);
  return {
    ...request,
    criteria: request.criteria.filter(isKnown),
    unsupported: [
      ...request.unsupported,
      ...request.criteria
        .filter((criterion) => !isKnown(criterion))
        .map(({ label }) => `«${label}»`),
    ],
  };
}

const isInName = (label: string, model: string) =>
  model.toLowerCase().includes(label.replace('Tipo: ', ''));

/** "Me ofrecen una R1 pero no quiero deportivas": si la moto citada no es del tipo que se pide, no es la que se busca. */
function withoutMisfit(request: Request, catalog: IndexedBike[]): Request {
  const { criteria, named = [], name } = request;
  const filters = criteria.filter(({ isFilter }) => isFilter);
  const isMisfit =
    named.length > 0 &&
    filters.length > 0 &&
    named.every((bike) => filters.some(({ score }) => score(bike) === 0));
  if (!isMisfit) return request;
  // "Multistrada Enduro" es un nombre, aunque sea una trail.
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

export function recommend(
  asked: Request,
  catalog: IndexedBike[],
): Recommendation {
  const request = withoutMisfit(withoutUnknown(asked, catalog), catalog);
  const { criteria, brands, excludedBrands, named, name } = request;
  const labels = [
    ...(brands.length ? [`Marca: ${brands.join(' o ')}`] : []),
    // Sin esto no se sabría que solo se ha mirado ese modelo.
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
    };

  // Quien pide una época ya cuenta con que la moto sea antigua.
  const isDated = criteria.some(({ isPeriod }) => isPeriod);
  const ranked = choosePool(request, catalog).map((bike) =>
    rank(bike, criteria, isDated ? (bike.registrations ?? 0) : demandFor(bike)),
  );
  addPlaces(ranked, criteria);
  sinkOffRoad(ranked, request);
  // Con nombre propio, el orden de coincidencia del nombre ya es el bueno.
  if (criteria.length || !named) ranked.sort(byFit);
  const distinct = named ? ranked : onePerModel(ranked);
  const total = distinct.filter(({ distance }) => !distance).length;
  const isEnough = total >= ENOUGH;
  const tolerated = isEnough ? 0 : Math.max(1, distinct[0]?.distance ?? 0);
  const candidates = distinct
    .filter(({ distance }) => distance <= tolerated)
    .slice(0, isEnough || !total ? MAX_RESULTS : ENOUGH)
    .map(({ bike, misses }) => ({
      bike,
      facts: criteria.length ? factsFor(bike, criteria) : describe(bike),
      misses,
    }));
  return {
    kind: 'recommendation',
    criteria: labels,
    total,
    candidates,
    summary: summarize(
      request,
      candidates,
      total,
      // Puede que cumplan, pero falta el dato que lo dice.
      distinct.filter(
        ({ distance, misses }) =>
          distance && !misses.some((miss) => miss.startsWith('No cumple')),
      ).length,
      explainUnranked(
        criteria,
        distinct.filter(({ distance }) => !distance),
      ),
    ),
  };
}

/** Las que mejor responden a algo, por su posición; ninguna si están a la par. */
function bestAt(
  { metric, required, score }: Criterion,
  bikes: IndexedBike[],
): number[] {
  if (metric) return winners(metric, bikes);
  const scores = bikes.map((bike) => score(bike) ?? 0);
  // Entre un tipo de moto y otro solo cuentan las diferencias claras.
  const lowest = Math.max(...scores) - (required ? 0 : 0.1);
  const best = scores.flatMap((value, i) => (value >= lowest ? i : []));
  return best.length < bikes.length ? best : [];
}

/** La que gana por tan poco que en la tabla es un empate: "¿cuál pesa menos?" merece respuesta. */
function narrowly(
  criterion: Criterion | undefined,
  bikes: IndexedBike[],
): IndexedBike[] {
  const { metric, isExtreme } = criterion ?? {};
  if (criterion !== popular && !(metric && isExtreme)) return [];
  const figureOf = ({ specs, registrations }: IndexedBike) =>
    (metric ? specs[metric.spec] : registrations) ?? 0;
  const best = Math[!metric || metric.higherIsBetter ? 'max' : 'min'](
    ...bikes.map(figureOf),
  );
  const leaders = bikes.filter((bike) => figureOf(bike) === best);
  return leaders.length === 1 ? leaders : [];
}

/** Cuál de las motos comparadas responde mejor a lo que además se pide, solo con lo que se sabe de todas. */
export function chooseFor(criteria: Criterion[], cited: IndexedBike[]): string {
  const bikes = cited.map(withEstimates);
  const known = criteria.filter(({ metric, score }) =>
    bikes.every(
      (bike) => (metric ? bike.specs[metric.spec] : score(bike)) !== undefined,
    ),
  );
  const unknown = criteria.filter((criterion) => !known.includes(criterion));
  const list = (items: Criterion[]) =>
    joinList(items.map(({ label }) => `«${label}»`));
  const nameOf = (bike: IndexedBike) =>
    bikes.filter((other) => fullName(other) === fullName(bike)).length > 1
      ? `${fullName(bike)} de ${yearRange(bike)}`
      : fullName(bike);
  // Si todo son cifras, gana la que gana en la tabla.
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
  const sentences = ranked.flatMap(({ bike, misses }) => {
    if (!misses.length) return [];
    const missed = known.filter(
      ({ required, score }) => required && score(bike) !== 1,
    );
    return `${nameOf(bike)}: ${[...misses, ...factsFor(bike, missed)].join('; ')}.`;
  });
  if (unknown.length)
    sentences.push(
      `Para ${list(unknown)} no puedo elegir: no tengo el dato de todas.`,
    );
  const bests = known.map((criterion) => bestAt(criterion, bikes).join());
  const winning = [...new Set(bests)];
  const verdicts = winning.map((best) => {
    const items = known.filter((_, i) => bests[i] === best);
    if (!best) {
      const met = items.filter(
        ({ required, score }) =>
          required && bikes.every((bike) => score(bike) === 1),
      );
      const even = items.filter((item) => !met.includes(item));
      return [
        ...(met.length
          ? [`${bikes.length > 2 ? 'Todas' : 'Las dos'} cumplen ${list(met)}.`]
          : []),
        ...(even.length
          ? [
              `Para ${list(even)} no hay una que destaque${
                even.length === 1
                  ? narrowly(even[0], bikes).map(
                      (bike) => `: por poco, la ${nameOf(bike)}`,
                    )
                  : ''
              }.`,
            ]
          : []),
      ].join(' ');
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
    return `Para ${list(items)} ${verb}${names.length > 1 ? 'n' : ''} ${isShort ? 'más' : 'mejor'} ${joinList(names)}.`;
  });
  if (first && !isTie && winning.filter(Boolean).length > 1)
    verdicts.push(
      `En conjunto, ${first.misses.length ? 'se acerca más' : 'encaja mejor'} la ${nameOf(first.bike)}.`,
    );
  sentences.unshift(...verdicts);
  return sentences.join(' ');
}

const factsFor = (bike: IndexedBike, criteria: Criterion[]) => [
  ...new Set(criteria.flatMap(({ fact }) => fact?.(bike) ?? [])),
];

/** Lo básico, para quien solo da el nombre: "¿qué tal es la MT-07?". */
const describe = (bike: IndexedBike) =>
  (['displacementCc', 'powerKw', 'weightKg', 'seatHeightMm'] as const).flatMap(
    (spec) => factOf(spec)(bike) ?? [],
  );

/** Deja solo la generación que mejor encaja de cada modelo. */
function onePerModel(ranked: Ranked[]): Ranked[] {
  const seen = new Set<string>();
  return ranked.filter(({ bike }) => {
    const key = modelKey(bike);
    return !seen.has(key) && seen.add(key);
  });
}

const explainNothingUnderstood = ({ unsupported }: Request) =>
  unsupported.length
    ? `El catálogo no tiene datos sobre ${joinList(unsupported)}. Prueba con la cilindrada, el tipo de moto, el uso o tu estatura.`
    : 'No he entendido qué buscas. Prueba con la cilindrada, el tipo de moto, el uso, tu estatura o el nombre de un modelo.';

/** La "más ligera" solo lo es entre las que tienen el dato. */
const explainUnranked = (criteria: Criterion[], ranked: Ranked[]) =>
  criteria.flatMap(({ isExtreme, label, score }) => {
    const count = ranked.filter(({ bike }) => score(bike) === undefined).length;
    return isExtreme && count
      ? `«${label}» es entre las que tienen el dato: falta en ${formatNumber(count)} de ${formatNumber(ranked.length)}.`
      : [];
  });

/** Avisa de los datos que faltan y de cuáles se han suplido con una estimación. */
function explainGaps(criteria: Criterion[], candidates: Candidate[]): string[] {
  const unknown: string[] = [];
  const guessed: string[] = [];
  for (const { label, required, isExtreme, score, guess } of criteria) {
    const missing = candidates.filter(({ bike }) => score(bike) === undefined);
    const gap = (count: number) =>
      `«${label}» en ${count} de ${candidates.length}`;
    const isGuessed = missing.filter(
      ({ bike }) => guess?.score(bike) !== undefined,
    ).length;
    if (guess && isGuessed)
      guessed.push(
        required && missing.length > isGuessed
          ? `${gap(missing.length)} (en ${isGuessed} me guío por ${guess.basis})`
          : `${gap(isGuessed)} (por ${guess.basis})`,
      );
    if (missing.length > isGuessed && !required && !isExtreme)
      unknown.push(gap(missing.length - isGuessed));
  }
  return [
    ...(guessed.length
      ? [
          `El dato no consta para ${joinList(guessed)}: ahí el orden es solo orientativo.`,
        ]
      : []),
    ...(unknown.length
      ? [`Me faltan datos para valorar ${joinList(unknown)}.`]
      : []),
  ];
}

/** Un rechazo sin entender puede volver la respuesta del revés: se avisa antes de darla. */
export const explainDoubts = ({ doubts }: Pick<Request, 'doubts'>) =>
  doubts.length
    ? [
        `Ojo, no he entendido ${joinList(doubts.map((words) => `«${words}»`))}: comprueba que lo que te propongo lo respeta.`,
      ]
    : [];

/** Lo que se pide y no se puede responder, para no callarlo. */
export const explainLimits = ({
  unsupported,
  refused,
  ignored,
}: Pick<Request, 'unsupported' | 'refused' | 'ignored'>): string[] => [
  ...(refused.length
    ? [
        `No sé descartar motos por ${joinList(refused.map((label) => `«${label}»`))}: compruébalo en cada una.`,
      ]
    : []),
  ...(unsupported.length
    ? [
        `No puedo tener en cuenta ${joinList(unsupported)}: el catálogo no lo recoge.`,
      ]
    : []),
  ...(ignored.length
    ? [`No he entendido ${joinList(ignored.map((words) => `«${words}»`))}.`]
    : []),
];

function summarize(
  request: Request,
  candidates: Candidate[],
  total: number,
  uncertain: number,
  unranked: string[],
): string[] {
  const { criteria, named } = request;
  const [first, ...others] = candidates;
  if (!first)
    return [
      `No hay en el catálogo ninguna moto así: ${joinList([
        ...request.brands,
        ...(named && request.name ? [`«${request.name}»`] : []),
        ...criteria.flatMap(({ isFilter, label }) => (isFilter ? label : [])),
        ...request.excludedBrands.map((brand) => `que no sea ${brand}`),
      ])}.`,
      ...explainLimits(request),
    ];
  const summary = explainDoubts(request);
  if (request.misfit)
    summary.push(
      `La «${request.misfit}» no es del tipo que pides: busco otras que sí.`,
    );
  const isWhole = ![
    request.doubts,
    request.ignored,
    request.unsupported,
    request.refused,
  ].some(({ length }) => length);
  const noun = named ? 'moto' : 'modelo';
  // Las preferencias no descartan: decir que todas "cumplen" sería falso.
  const wishes = criteria.filter(({ required, weight, isExtreme }) =>
    Boolean(!required && (weight || isExtreme)),
  );
  if (criteria.some(({ required }) => required)) {
    const met = wishes.length
      ? `los requisitos${isWhole ? '' : ' que he entendido'}`
      : isWhole
        ? 'todo lo que pides'
        : 'lo que he entendido';
    summary.push(
      total
        ? `${formatNumber(total)} ${total === 1 ? `${noun} cumple` : `${noun}s cumplen`} ${met}.`
        : 'Ninguna moto cumple todo lo que pides con los datos que tengo. Estas son las que más se acercan.',
    );
    if (total && uncertain)
      summary.push(
        `De ${formatNumber(uncertain)} más me falta algún dato para saberlo.`,
      );
    if (total > 1 && wishes.length)
      summary.push(
        `${joinList(wishes.map(({ label }) => `«${label}»`))} no ${wishes.length > 1 ? 'descartan' : 'descarta'} ninguna moto: solo ${wishes.length > 1 ? 'deciden' : 'decide'} el orden.`,
      );
  }
  if (named && !criteria.some(({ required }) => required))
    summary.push(
      `${formatNumber(total)} ${total === 1 ? 'moto coincide' : 'motos coinciden'} con ese nombre.`,
    );

  if (total > candidates.length)
    summary.push(
      `Muestro ${candidates.length} de ${formatNumber(total)}: primero, las que mejor encajan y más fáciles son de encontrar.`,
    );

  const facts = first.facts.length ? `: ${joinList(first.facts)}` : '';
  summary.push(
    `La que mejor encaja es la ${fullName(first.bike)} (${yearRange(first.bike)})${facts}.`,
  );
  // Las que cumplen todo van delante: si las hay, solo se citan esas.
  const next = others
    .slice(0, total ? Math.min(2, total - 1) : 2)
    .map(({ bike }) => `la ${fullName(bike)}`);
  if (next.length && !named) summary.push(`Después, ${joinList(next)}.`);

  summary.push(...unranked, ...explainGaps(criteria, candidates));
  summary.push(...explainLimits(request));
  return summary;
}
