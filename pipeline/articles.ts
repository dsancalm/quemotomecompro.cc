import type { Bike, Specs } from '../src/catalog/schema.ts';
import { sameEngine } from './generations.ts';
import { familyName, modelKey, resolveModel } from './names/models.ts';
import type { Article } from './sources/wikipedia.ts';

interface Match {
  article: Article;
  /**
   * El artículo se ha encontrado mediante una redirección, por lo que trata de otro modelo que
   * menciona a este.
   */
  redirected: boolean;
  /**
   * El artículo coincide con el nombre que las reglas dan al modelo en su último año. Se usa si no
   * hay otro mejor.
   */
  later?: boolean;
  /** El artículo trata del modelo del que deriva este. Se usa si no hay ninguno propio. */
  base?: boolean;
}
export type ArticleIndex = Map<string, Match[]>;

/** Un artículo que no indica el año final describe la moto con la que empezó. */
const MAX_YEARS_LATER = 4;

/** Nombres que el texto del artículo da a la misma moto y que no figuran en su ficha. */
const ALSO_SOLD_AS: Record<string, string[]> = {
  'Triumph Tiger Explorer': ['Triumph Tiger 1200'],
};

/**
 * Agrupa los artículos por modelo, con las mismas reglas de nombres que se aplican a los registros.
 */
export function indexArticles(articles: Article[]): ArticleIndex {
  const index: ArticleIndex = new Map();
  for (const article of articles) {
    const { brand, redirects = [], yearFrom = 0, yearTo } = article;
    if (!brand) continue;
    const names = [...article.names, ...(ALSO_SOLD_AS[article.title] ?? [])];
    const keysIn = (names: string[], year: number) =>
      names.map((name) =>
        modelKey(brand, resolveModel(brand, name, year).name),
      );
    // «V-Strom 800» en 2023 es la 800DE y, a partir de entonces, también la versión de asfalto.
    const lastYear = yearTo ?? yearFrom + MAX_YEARS_LATER;
    const matches = new Map<string, Omit<Match, 'article'>>();
    for (const [keys, match] of [
      [keysIn(names, yearFrom), { redirected: false }],
      [keysIn(names, lastYear), { redirected: false, later: true }],
      [keysIn(redirects, yearFrom), { redirected: true }],
    ] as const)
      for (const key of keys) if (!matches.has(key)) matches.set(key, match);
    for (const [key, match] of matches)
      index.set(key, [...(index.get(key) ?? []), { article, ...match }]);
  }
  return index;
}

/**
 * Un artículo suele tratar de toda la familia: «Honda PCX» en lugar de «PCX125». En ese caso decide
 * la cilindrada.
 */
export function articlesFor(
  index: ArticleIndex,
  { brand, name }: { brand: string; name: string },
): Match[] {
  const family = familyName(name);
  const ofFamily = index.get(modelKey(brand, family)) ?? [];
  const words = name.split(' ');
  const hasNumber = /\d/.test(name);
  // «Tiger 1200 GT Pro» deriva de «Tiger 1200 GT», que a su vez deriva de «Tiger 1200».
  const ofBase = words
    .slice(1)
    .map((_, i) => words.slice(0, -1 - i).join(' '))
    // «Multistrada», sin número, no indica si se trata de la 1000 de aire o de la V4.
    .filter((base) => /\d/.test(base) || !hasNumber)
    .map((base) =>
      (index.get(modelKey(brand, base)) ?? []).filter(
        ({ article, redirected }) => article.displacementCc && !redirected,
      ),
    )
    .find((matches) => matches.length);
  return [
    ...(index.get(modelKey(brand, name)) ?? []),
    ...(family === name
      ? []
      : ofFamily.filter(({ article }) => article.displacementCc)),
    ...(ofBase ?? []).map((match) => ({ ...match, base: true })),
  ];
}

interface Period {
  yearFrom: number;
  yearTo: number;
}
const span = ({ yearFrom, yearTo }: Period) => yearTo - yearFrom + 1;

/**
 * Una ficha que abarca varias generaciones, o parte de una, no indica a cuál corresponden sus
 * cifras.
 */
const SAME_PERIOD = 0.4;
/** Datos que no suelen cambiar mientras se mantiene el motor. */
const LASTING = ['cooling', 'engineLayout', 'finalDrive'] as const;

const lastingOf = (specs: Specs): Specs =>
  Object.fromEntries(
    Object.entries(specs).filter(([name]) =>
      (LASTING as readonly string[]).includes(name),
    ),
  );

/**
 * Cuando la ficha solo indica «2012», ese es el año de presentación y no se conoce el año final.
 */
const endOf = ({ yearFrom, yearTo }: Article) =>
  yearTo === yearFrom ? undefined : yearTo;

/**
 * Hasta julio de 2007, los fabricantes japoneses limitaban la potencia en su mercado y, con ella,
 * el par.
 */
const figuresOf = ({ language, yearFrom = 0, specs }: Article): Specs => {
  const { torqueNm: _, ...rest } = specs;
  return language === 'ja' && yearFrom < 2008 ? rest : specs;
};

interface Description {
  article: Article;
  specs: Specs;
}

/**
 * Devuelve el artículo que mejor encaja en cada idioma, junto con los datos que se pueden atribuir
 * con seguridad a esa moto.
 */
export function dataFor(
  bike: Pick<Bike, 'yearFrom' | 'yearTo' | 'specs'>,
  matches: Match[],
): Description[] {
  const periodOf = (article: Article) => ({
    yearFrom: article.yearFrom ?? 0,
    yearTo: endOf(article) ?? bike.yearTo,
  });
  /**
   * Proporción de años que comparten la moto y el artículo. Es negativa si no comparten ninguno.
   */
  const overlap = ({ yearFrom = 0, yearTo = bike.yearTo }: Article) => {
    const shared = span({
      yearFrom: Math.max(bike.yearFrom, yearFrom),
      yearTo: Math.min(bike.yearTo, yearTo),
    });
    return shared / Math.max(span(bike), span({ yearFrom, yearTo }));
  };
  const isLater = (article: Article) =>
    !endOf(article) &&
    bike.yearFrom - (article.yearFrom ?? 0) > MAX_YEARS_LATER;
  // Una moto posterior solo hereda los datos de una ficha de 1984 si el motor es idéntico.
  const sameSize = ({ displacementCc: cc = 0 }: Article) =>
    Math.abs((bike.specs.displacementCc ?? 0) - cc) <= cc * 0.01;
  const all = matches
    .filter(
      ({ article }) =>
        article.yearFrom &&
        periodOf(article).yearFrom <= bike.yearTo &&
        periodOf(article).yearTo >= bike.yearFrom &&
        sameEngine(bike.specs.displacementCc, article.displacementCc) &&
        (article.yearTo !== article.yearFrom ||
          !isLater(article) ||
          sameSize(article)),
    )
    .sort(
      (a, b) =>
        Number(a.redirected) - Number(b.redirected) ||
        Number(a.later ?? false) - Number(b.later ?? false) ||
        overlap(b.article) - overlap(a.article),
    );
  const own = all.filter(({ base }) => !base);
  const fitting = own.length ? own : all;
  return [...Map.groupBy(fitting, ({ article }) => article.language).values()]
    .flatMap(([best]) => best ?? [])
    .sort((a, b) => matches.indexOf(a) - matches.indexOf(b))
    .map(({ article, redirected, base }) => {
      if (redirected) return { article, specs: {} };
      // Ficha de toda la serie, cuando el mismo artículo incluye otra para estos años.
      const series = fitting.findLast(
        ({ article: other }) =>
          other.title === article.title &&
          other.language === article.language &&
          periodOf(other).yearFrom <= periodOf(article).yearFrom &&
          (other.yearTo ?? bike.yearTo) >= periodOf(article).yearTo,
      );
      const lasting = lastingOf({ ...series?.article.specs, ...article.specs });
      if (!base && !isLater(article) && overlap(article) >= SAME_PERIOD)
        return { article, specs: { ...lasting, ...figuresOf(article) } };
      return { article, specs: lasting };
    });
}
