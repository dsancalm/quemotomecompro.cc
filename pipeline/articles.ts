import type { Bike, Specs } from '../src/catalog/schema.ts';
import { sameEngine } from './generations.ts';
import { familyName, modelKey, resolveModel } from './names/models.ts';
import type { Article } from './sources/wikipedia.ts';

interface Match {
  article: Article;
  /** Solo por una redirección: de otro modelo que menciona a este. */
  redirected: boolean;
}
export type ArticleIndex = Map<string, Match[]>;

/** Un artículo que no dice cuándo acaba describe la moto con la que empezó. */
const MAX_YEARS_LATER = 4;

/** Artículos por modelo, nombrados con las mismas reglas que los registros. */
export function indexArticles(articles: Article[]): ArticleIndex {
  const index: ArticleIndex = new Map();
  for (const article of articles) {
    const { brand, names, redirects = [], yearFrom = 0, yearTo } = article;
    if (!brand) continue;
    // Un nombre puede ser de otra versión según el año: «V-Strom 800» en 2023 es la 800DE.
    const keysOf = (name: string) =>
      [yearFrom, yearTo ?? yearFrom + MAX_YEARS_LATER].map((year) =>
        modelKey(brand, resolveModel(brand, name, year).name),
      );
    const own = new Set(names.flatMap(keysOf));
    const matches = [...own].map((key) => ({ key, redirected: false }));
    for (const key of new Set(redirects.flatMap(keysOf)))
      if (!own.has(key)) matches.push({ key, redirected: true });
    for (const { key, redirected } of matches)
      index.set(key, [...(index.get(key) ?? []), { article, redirected }]);
  }
  return index;
}

/** Un artículo suele tratar la familia: «Honda PCX» y no «PCX125». Entonces manda la cilindrada. */
export function articlesFor(
  index: ArticleIndex,
  { brand, name }: { brand: string; name: string },
): Match[] {
  const family = familyName(name);
  const ofFamily = index.get(modelKey(brand, family)) ?? [];
  return [
    ...(index.get(modelKey(brand, name)) ?? []),
    ...(family === name
      ? []
      : ofFamily.filter(({ article }) => article.displacementCc)),
  ];
}

interface Period {
  yearFrom: number;
  yearTo: number;
}
const span = ({ yearFrom, yearTo }: Period) => yearTo - yearFrom + 1;

/** Una ficha que abarca varias generaciones, o parte de una, no dice de cuál son sus cifras. */
const SAME_PERIOD = 0.4;
/** Lo que no suele cambiar mientras el motor es el mismo. */
export const LASTING = ['cooling', 'engineLayout', 'finalDrive'] as const;

interface Description {
  article: Article;
  specs: Specs;
}

/** El artículo que mejor encaja en cada idioma y lo que dice con seguridad de esa moto. */
export function dataFor(
  bike: Pick<Bike, 'yearFrom' | 'yearTo' | 'specs'>,
  matches: Match[],
): Description[] {
  const overlap = ({ yearFrom = 0, yearTo = bike.yearTo }: Article) =>
    span({
      yearFrom: Math.max(bike.yearFrom, yearFrom),
      yearTo: Math.min(bike.yearTo, yearTo),
    });
  const fitting = matches
    .filter(
      ({ article }) =>
        article.yearFrom &&
        overlap(article) > 0 &&
        sameEngine(bike.specs.displacementCc, article.displacementCc),
    )
    .sort(
      (a, b) =>
        Number(a.redirected) - Number(b.redirected) ||
        overlap(b.article) - overlap(a.article),
    );
  return [...Map.groupBy(fitting, ({ article }) => article.language).values()]
    .flatMap(([best]) => best ?? [])
    .sort((a, b) => matches.indexOf(a) - matches.indexOf(b))
    .map(({ article, redirected }) => {
      const { yearFrom = 0, yearTo = bike.yearTo, specs } = article;
      const longest = Math.max(span(bike), span({ yearFrom, yearTo }));
      if (redirected) return { article, specs: {} };
      const isLater =
        !article.yearTo && bike.yearFrom - yearFrom > MAX_YEARS_LATER;
      if (!isLater && overlap(article) >= longest * SAME_PERIOD)
        return { article, specs };
      return {
        article,
        specs: Object.fromEntries(
          Object.entries(specs).filter(([name]) =>
            (LASTING as readonly string[]).includes(name),
          ),
        ),
      };
    });
}
