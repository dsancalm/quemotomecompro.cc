import { brandSlug } from '../src/catalog/names.ts';
import type { Bike, Specs } from '../src/catalog/schema.ts';
import { SPEC_KEYS } from '../src/catalog/specs.ts';
import {
  type ArticleIndex,
  articlesFor,
  dataFor,
  indexArticles,
} from './articles.ts';
import {
  type Generation,
  RESTYLED,
  sameEngine,
  toGenerations,
} from './generations.ts';
import {
  groupModels,
  isNominal,
  type Model,
  type Registry,
} from './grouping.ts';
import { squash } from './names/brands.ts';
import { resolveModel, withoutBrand } from './names/models.ts';
import { FIRST_YEAR, LAST_YEAR, type Observation } from './observations.ts';
import { plausible } from './plausible.ts';
import type { Article } from './sources/wikipedia.ts';

const sum = (generations: Generation[]) =>
  generations.reduce((total, { units }) => total + units, 0);

/**
 * Número mínimo de matriculaciones. Por debajo, una denominación sin regla suele ser una errata o
 * un ejemplar único.
 */
const MIN_UNITS = { known: 3, unknown: 10 };

const DGT = {
  name: 'DGT, microdatos de matriculaciones',
  url: 'https://datos.gob.es/es/catalogo/e00003801-microdatos-de-matriculaciones-de-vehiculos-mensual',
  license: 'CC-BY-4.0',
};
const RDW = {
  name: 'RDW Open Data',
  url: 'https://opendata.rdw.nl/d/m9d7-ebf2',
  license: 'PDM-1.0',
};
const wikipedia = ({ language, title }: Article) => ({
  name: `Wikipedia (${language}): ${title}`,
  url: `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`,
  license: 'CC-BY-SA-4.0',
});

const slugify = (text: string) => brandSlug(text.replaceAll('+', ' plus '));

/**
 * En las motos anteriores a este año, el registro neerlandés anota unas veces el peso en seco y
 * otras el peso en orden de marcha.
 */
const RELIABLE_WEIGHT = 2005;

/**
 * Proporción mínima de unidades. Por debajo, un motor que no corresponde al nombre se considera una
 * errata.
 */
const ODD_ENGINE = 0.1;
/**
 * Con tan pocas unidades basta con que el nombre no corresponda, aunque la moto también sea rara.
 */
const ODD_UNITS = 9;
/** Peso que añade el conductor cuando el registro lo incluye. */
const RIDER_KG = { min: 65, max: 90 };
/**
 * En las motos grandes solo se aceptan los 75 kg de la norma, porque otra versión también puede
 * pesar más.
 */
const HEAVY_RIDER_KG = { min: 74, max: 76 };

/**
 * Una «Versys 650» con 1043 cc es otra moto mal registrada, y con 325 cc es la versión de un solo
 * cilindro.
 */
function withoutOddities(
  name: string,
  generations: Generation[],
): Generation[] {
  const number = name.match(/\d{2,4}/)?.[0];
  // El nombre de las BMW antiguas indica la décima parte de la cilindrada: «R 80» es de 800.
  const nominal =
    Number(number) *
    (/^R \d{2,3}\b/.test(name) && Number(number) <= 100 ? 10 : 1);
  const units = Map.groupBy(generations, (g) => g.measures.displacementCc ?? 0);
  const [main = 0, most = []] =
    [...units].sort(([, a], [, b]) => sum(b) - sum(a))[0] ?? [];
  const isOdd = ({ measures, units }: Generation) => {
    const cc = measures.displacementCc;
    if (!cc || !main) return false;
    const isFew = units <= sum(most) * ODD_ENGINE;
    const isHalf = Math.abs(cc * 2 - main) <= main * 0.015;
    if (isHalf && isFew) return true;
    const isMisnamed = isNominal(nominal, main) && !isNominal(nominal, cc);
    return isMisnamed && (isFew || units <= ODD_UNITS);
  };
  const kept = generations.filter((generation) => !isOdd(generation));
  return kept.map((generation) => {
    const { weightKg = 0, displacementCc } = generation.measures;
    const rider = (displacementCc ?? 0) > 300 ? HEAVY_RIDER_KG : RIDER_KG;
    const isRidden = kept.some(({ measures }) => {
      const extra = weightKg - (measures.weightKg ?? Infinity);
      return (
        sameEngine(displacementCc, measures.displacementCc) &&
        extra >= rider.min &&
        extra <= rider.max
      );
    });
    if (!isRidden) return generation;
    const { weightKg: _, ...measures } = generation.measures;
    return { ...generation, measures };
  });
}

/**
 * Diferencia admitida entre dos medidas de la misma moto, debida al redondeo o a las unidades. En
 * el asiento equivale a 8 mm.
 */
const SAME_VALUE = 1.02;
const SAME_SEAT = 1.01;
const isSame = (name: keyof Specs, a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number'
    ? Math.max(a, b) <=
      Math.min(a, b) * (name === 'seatHeightMm' ? SAME_SEAT : SAME_VALUE)
    : a === b;

/**
 * Reúne los datos de los idiomas que los mencionan. Si dos se contradicen, ninguno se considera
 * fiable.
 */
function agreed(descriptions: Specs[]): Specs {
  return Object.fromEntries(
    SPEC_KEYS.flatMap((name) => {
      const values = descriptions.flatMap((specs) => specs[name] ?? []);
      const [value] = values;
      const isAgreed = values.every((other) => isSame(name, value, other));
      return value !== undefined && isAgreed ? [[name, value]] : [];
    }),
  );
}

function fromRegistries(model: Model, index: ArticleIndex): Bike[] {
  const minimum = model.known ? MIN_UNITS.known : MIN_UNITS.unknown;
  const articles = articlesFor(index, model);
  const generations = toGenerations(
    model.rows,
    model.category,
    RESTYLED[`${model.brand} ${model.name}`],
  );
  return withoutOddities(model.name, generations)
    .filter(({ units }) => units >= minimum)
    .map(({ yearFrom, yearTo, units, electric, measures }) => {
      const matching = dataFor({ yearFrom, yearTo, specs: measures }, articles);
      const categorized = matching.find(({ article }) => article.category);
      const category = model.category ?? categorized?.article.category;
      // La Wikipedia japonesa describe la versión de su mercado, con otro asiento y otro depósito,
      // por lo que solo se usa si las demás no incluyen el dato.
      const inEurope = matching.filter(
        ({ article }) => article.language !== 'ja',
      );
      const described = {
        ...agreed(matching.map(({ specs }) => specs)),
        ...agreed(inEurope.map(({ specs }) => specs)),
      };
      if (described.weightKg && yearFrom < RELIABLE_WEIGHT)
        delete measures.weightKg;
      const registries = new Set(
        model.rows
          .filter(
            ({ year, displacementCc }) =>
              year >= yearFrom &&
              year <= yearTo &&
              sameEngine(displacementCc, measures.displacementCc),
          )
          .map(({ registry }) => registry),
      );
      const cited = matching.filter(
        (match) =>
          Object.keys(match.specs).length ||
          (!model.category && match === categorized),
      );
      const id = slugify(`${model.brand} ${model.name} ${yearFrom}`);
      return {
        id,
        brand: model.brand,
        model: model.name,
        yearFrom,
        yearTo,
        ...(category && { category }),
        fuel: electric ? 'electric' : 'gasoline',
        specs: plausible({ ...described, ...measures }, electric, category),
        registrations: units,
        sources: [
          ...(registries.has('dgt') ? [DGT] : []),
          ...(registries.has('rdw') ? [RDW] : []),
          ...cited.map(({ article }) => wikipedia(article)),
        ],
      };
    });
}

/** Los nombres sin regla quedan en mayúsculas. El artículo permite saber cómo se escriben. */
function nameOf(brand: string, text: string, year: number, cc?: number) {
  const { name, known, category } = resolveModel(brand, text, year, cc);
  const nominal = Number(name.match(/\b\d{3,4}$/)?.[0]);
  const contradicts = nominal && cc && !isNominal(nominal, cc);
  return {
    name: known && !contradicts ? name : withoutBrand(brand, text),
    category,
  };
}

/** Modelos que no se matricularon ni en España ni en Países Bajos. */
function fromArticle(article: Article): Bike[] {
  const { brand, yearFrom, yearTo = LAST_YEAR, displacementCc } = article;
  const [title] = article.names;
  if (article.language !== 'en') return [];
  if (!brand || !title || !yearFrom || yearTo < FIRST_YEAR) return [];
  if (yearFrom > LAST_YEAR) return [];
  // La ficha «SR400 & SR500» con 499 cc describe la segunda. La cilindrada indica a qué nombre
  // corresponde.
  const model = [...article.names, ...title.split(' & ')]
    .map((text) => nameOf(brand, text, yearFrom, displacementCc))
    .find(({ name }, i) => {
      const nominal = Number(name.match(/\d{3,4}(?=\D*$)/)?.[0]);
      if (!nominal || !displacementCc) return i === 0;
      return (
        isNominal(nominal, displacementCc) ||
        sameEngine(nominal, displacementCc)
      );
    });
  if (!model) return [];
  const { name } = model;
  // «Shadow V-twin/ NC26 200cc/ Steed» reúne varias motos en una sola ficha.
  if (/\/ /.test(name)) return [];
  const category = model.category ?? article.category;
  return [
    {
      id: slugify(`${brand} ${name} ${yearFrom}`),
      brand,
      model: name,
      yearFrom,
      yearTo: Math.min(yearTo, LAST_YEAR),
      ...(category && { category }),
      fuel: article.electric ? 'electric' : 'gasoline',
      specs: plausible(
        { ...article.specs, ...(displacementCc && { displacementCc }) },
        article.electric,
        category,
      ),
      sources: [wikipedia(article)],
    },
  ];
}

/**
 * Cuando hay dos motos con el mismo nombre y año y distinto motor, la dirección se distingue por la
 * cilindrada. La primera conserva la dirección corta.
 */
export function withUniqueIds(bikes: Bike[]): Bike[] {
  const ids = new Set<string>();
  return bikes.map((bike) => {
    const cc = Math.round(bike.specs.displacementCc ?? 0);
    let { id } = bike;
    for (let n = 2; ids.has(id); n++)
      id = n === 2 && cc ? `${bike.id}-${cc}cc` : `${bike.id}-${n}`;
    ids.add(id);
    return { ...bike, id };
  });
}

export function toBikes(
  registries: Record<Registry, Observation[]>,
  articles: Article[],
): Bike[] {
  const index = indexArticles(articles);
  const registered = groupModels(registries).flatMap((model) =>
    fromRegistries(model, index),
  );

  const byBrand = Map.groupBy(registered, ({ brand }) => brand);
  // «Gold Wing» y «V-Strom series» son familias de motos que ya están en el catálogo.
  const isRegistered = (bike: Bike) => {
    const family = squash(bike.model.replace(/\b(series|range)\b/i, ''));
    return byBrand.get(bike.brand)?.some(
      ({ model, yearFrom, yearTo, specs }) =>
        squash(model).includes(family) &&
        // Un modelo se presenta el año anterior al de sus primeras matriculaciones.
        yearFrom - 1 <= bike.yearTo &&
        yearTo + 1 >= bike.yearFrom &&
        sameEngine(specs.displacementCc, bike.specs.displacementCc),
    );
  };
  // La Karizma ZMR tiene dos artículos con la misma ficha.
  const seen = new Set<string>();
  const isRepeated = ({ brand, yearFrom, yearTo, specs }: Bike) => {
    const key = JSON.stringify([brand, yearFrom, yearTo, specs]);
    // Si solo coincide la cilindrada, pueden ser dos motos distintas de las que hay pocos datos.
    if (Object.keys(specs).length < 2) return false;
    return seen.has(key) || !seen.add(key);
  };
  const elsewhere = articles
    .flatMap(fromArticle)
    .filter((bike) => !isRegistered(bike) && !isRepeated(bike));
  return withUniqueIds(
    [...registered, ...elsewhere].filter(
      ({ specs }) => Object.keys(specs).length,
    ),
  );
}
