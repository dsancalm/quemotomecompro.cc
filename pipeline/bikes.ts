import type { Bike, Specs } from '../src/catalog/schema.ts';
import {
  type ArticleIndex,
  articlesFor,
  dataFor,
  indexArticles,
  LASTING,
} from './articles.ts';
import { type Generation, sameEngine, toGenerations } from './generations.ts';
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

/** Con menos matriculaciones, una denominación sin regla suele ser una errata o un ejemplar único. */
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

const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** El registro neerlandés anota en las antiguas unas veces el peso en seco y otras el lleno. */
const RELIABLE_WEIGHT = 2005;

/** Con menos parte de las unidades, un motor que no cuadra con el nombre es una errata. */
const ODD_ENGINE = 0.1;
/** Lo que suma el conductor en un peso anotado con él encima. */
const RIDER_KG = { min: 65, max: 90 };
/** En una grande, solo los 75 kg de la norma: otra versión también puede pesar más. */
const HEAVY_RIDER_KG = { min: 74, max: 76 };

/** «Versys 650» con 1043 cc es otra moto mal escrita, y con 325 cc, la de un solo cilindro. */
function withoutOddities(
  name: string,
  generations: Generation[],
): Generation[] {
  const nominal = Number(name.match(/\d{2,4}/)?.[0]);
  const units = Map.groupBy(generations, (g) => g.measures.displacementCc ?? 0);
  const [main = 0, most = []] =
    [...units].sort(([, a], [, b]) => sum(b) - sum(a))[0] ?? [];
  const isOdd = ({ measures, units }: Generation) => {
    const cc = measures.displacementCc;
    if (!cc || !main || units > sum(most) * ODD_ENGINE) return false;
    const isHalf = Math.abs(cc * 2 - main) <= main * 0.015;
    return isHalf || (isNominal(nominal, main) && !isNominal(nominal, cc));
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

function fromRegistries(model: Model, index: ArticleIndex): Bike[] {
  const minimum = model.known ? MIN_UNITS.known : MIN_UNITS.unknown;
  const articles = articlesFor(index, model);
  return withoutOddities(model.name, toGenerations(model.rows, model.category))
    .filter(({ units }) => units >= minimum)
    .map(({ yearFrom, yearTo, units, electric, measures }) => {
      const matching = dataFor({ yearFrom, yearTo, specs: measures }, articles);
      const categorized = matching.find(({ article }) => article.category);
      const category = model.category ?? categorized?.article.category;
      const described: Specs = Object.assign(
        {},
        ...matching.toReversed().map(({ specs }) => specs),
      );
      // Si dos idiomas se contradicen, ninguno es de fiar.
      for (const name of LASTING)
        if (
          new Set(matching.flatMap(({ specs }) => specs[name] ?? [])).size > 1
        )
          delete described[name];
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

/** Modelos que no se matricularon ni en España ni en Países Bajos. */
function fromArticle(article: Article): Bike[] {
  const { brand, yearFrom, yearTo = LAST_YEAR, displacementCc } = article;
  const [title] = article.names;
  if (article.language !== 'en') return [];
  if (!brand || !title || !yearFrom || yearTo < FIRST_YEAR) return [];
  if (yearFrom > LAST_YEAR) return [];
  const model = resolveModel(brand, title, yearFrom);
  // Los nombres sin regla quedan en mayúsculas; el artículo sabe cómo se escriben.
  const nominal = Number(model.name.match(/\b\d{3,4}$/)?.[0]);
  const contradicts =
    nominal && displacementCc && !isNominal(nominal, displacementCc);
  const name =
    model.known && !contradicts ? model.name : withoutBrand(brand, title);
  // «Shadow V-twin/ NC26 200cc/ Steed» son varias motos en una ficha.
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

/** El mismo nombre y año con otro motor: la cilindrada distingue la página. Gana la primera. */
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
  // «Gold Wing» y «V-Strom series» son familias de motos que ya están.
  const isRegistered = (bike: Bike) => {
    const family = squash(bike.model.replace(/\b(series|range)\b/i, ''));
    return byBrand.get(bike.brand)?.some(
      ({ model, yearFrom, yearTo, specs }) =>
        squash(model).includes(family) &&
        // Un modelo se presenta el año anterior al que se matricula.
        yearFrom - 1 <= bike.yearTo &&
        yearTo + 1 >= bike.yearFrom &&
        sameEngine(specs.displacementCc, bike.specs.displacementCc),
    );
  };
  const elsewhere = articles
    .flatMap(fromArticle)
    .filter((bike) => !isRegistered(bike));
  return withUniqueIds(
    [...registered, ...elsewhere].filter(
      ({ specs }) => Object.keys(specs).length,
    ),
  );
}
