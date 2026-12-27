import type { Category, Specs } from '../../src/catalog/schema.ts';
import { getJson } from '../http.ts';
import { brandInName } from '../names/brands.ts';
import { LAST_YEAR } from '../observations.ts';
import { infoboxes, measure, plainText, withPoint } from './wikitext.ts';

/** Plantilla de la ficha de moto de cada Wikipedia y nombre de sus parámetros. */
const EDITIONS = {
  en: {
    template: 'Template:Infobox motorcycle',
    name: ['name', 'aka'],
    production: ['production'],
    displacement: ['engine'],
    engine: ['engine'],
    drive: ['transmission', 'final_drive'],
    class: ['class'],
    seat: ['seat_height'],
    tank: ['fuel_capacity'],
    torque: ['torque'],
    wet: ['wet_weight'],
    dry: ['dry_weight'],
  },
  fr: {
    template: 'Modèle:Infobox Motocyclette',
    name: ['nom'],
    production: ['années de production'],
    displacement: ['cylindrée'],
    engine: ['moteurs'],
    drive: ['transmission'],
    seat: ['hauteur de selle'],
    tank: ['réservoir'],
    dry: ['poids à sec'],
  },
  de: {
    template: 'Vorlage:Infobox Motorrad',
    name: ['modell'],
    production: ['produktion von', 'produktion bis'],
    displacement: ['hubraum', 'hubraum1'],
    engine: ['motor'],
    drive: ['antrieb'],
    seat: ['sitzhöhe'],
  },
  es: {
    template: 'Plantilla:Ficha de motocicleta',
    name: ['nombre', 'alias'],
    production: ['producción', 'año_modelo'],
    displacement: ['cilindrada', 'motor'],
    engine: ['motor', 'refrigeración'],
    drive: ['transmisión'],
    seat: ['altura_asiento'],
    tank: ['capacidad_combustible'],
    dry: ['peso_seco'],
  },
  ja: {
    template: 'Template:Infobox オートバイのスペック表',
    name: ['車名'],
    production: ['製造期間'],
    displacement: ['総排気量'],
    engine: ['エンジン'],
    drive: ['駆動方式'],
    seat: ['シート高'],
    tank: ['燃料タンク容量'],
    torque: ['最大トルク'],
    wet: ['車両重量'],
    dry: ['乾燥車両重量'],
  },
} satisfies Record<
  string,
  { template: string } & Record<string, string | string[]>
>;
type Language = keyof typeof EDITIONS;
type Field = Exclude<keyof (typeof EDITIONS)['en'], 'template'>;

/** Datos que aporta una ficha de moto de Wikipedia. */
export interface Article {
  language: Language;
  title: string;
  brand?: string;
  names: string[];
  /** Otros títulos que llevan a este artículo, a veces de otra moto. */
  redirects?: string[];
  yearFrom?: number;
  yearTo?: number;
  displacementCc?: number;
  electric?: true;
  category?: Category;
  specs: Specs;
}

const CATEGORIES: [RegExp, Category][] = [
  [/scooter|step-?through/i, 'scooter'],
  [/sport[- ]?tour/i, 'sport-touring'],
  [/super ?moto|motard/i, 'supermoto'],
  [/motocross|off-?road competition/i, 'cross'],
  [/trials?\b/i, 'trial'],
  [/enduro|dirt|off-?road/i, 'enduro'],
  [/adventure|dual[- ]?(sport|purpose)|on-?off/i, 'adventure'],
  [/cruiser|custom|chopper|bobber|muscle/i, 'custom'],
  [/tour/i, 'touring'],
  [/naked|streetfighter|roadster|standard/i, 'naked'],
  [/sport|superbike|race|racing/i, 'sport'],
  [/retro|classic|café|cafe|scrambler/i, 'classic'],
];

const COOLING: [RegExp, NonNullable<Specs['cooling']>][] = [
  [
    /(liquid|water)[- ]?cool|liquide|líquid|agua|wassergek|flüssigk|水冷/i,
    'liquid',
  ],
  [
    /oil[- ]?(\/air[- ]?)?cool|air[-/ ]?(and |& ?)?oil|air.{1,6}huile|ölgekühlt|aire y aceite|油冷/i,
    'oil',
  ],
  [/air[- ]?cool|par air|\baire\b|luftgek|空冷/i, 'air'],
];

const LAYOUT: [RegExp, NonNullable<Specs['engineLayout']>][] = [
  [
    /bóxer|boxer|flat[- ](twin|four|six)|horizontally opposed|水平対向/i,
    'boxer',
  ],
  [/\bV[- ]?(twin|2|4|four|6)\b|L-twin|V型/i, 'v'],
  [/inline|parallel|straight|en l[ií]gne|en línea|reihen|直列|並列/i, 'inline'],
];

const FINAL_DRIVE: [RegExp, NonNullable<Specs['finalDrive']>][] = [
  [/shaft|kardan|cardan|cardán|シャフト/i, 'shaft'],
  [/belt|courroie|correa|riemen|ベルト/i, 'belt'],
  [/chain|chaîne|cadena|kette|チェーン/i, 'chain'],
];

const ELECTRIC =
  /electric (hub )?motor|hub motor|\bBLDC\b|brushless|permanent[- ]magnet|\bPMSM\b|induction motor|elektromotor|moteur électrique|motor eléctrico|電動機/i;

/**
 * Se acepta solo si el texto apunta a una opción, porque varias corresponden a versiones distintas.
 */
function only<T>(text: string, options: [RegExp, T][]): T | undefined {
  const found = options.filter(([pattern]) => pattern.test(text));
  return found.length === 1 ? found[0]?.[1] : undefined;
}

/** «Aire (2004-2012), líquida (desde 2013)» no indica cuál lleva cada moto. */
function cooling(engine: string): Specs['cooling'] {
  const found = first(engine, COOLING);
  const others = COOLING.slice(1).some(([pattern]) => pattern.test(engine));
  return found === 'liquid' && others ? undefined : found;
}

function first<T>(text: string, options: [RegExp, T][]): T | undefined {
  return options.find(([pattern]) => pattern.test(text))?.[1];
}

/** «1994–2003 VT250C» y «Second Generation WR426F» nombran la moto junto con su época. */
const PERIOD =
  /^((19|20)\d\d(\s*[-–—]\s*((19|20)?\d\d|present))?|\w+ generation)\s*|[-\s]*\w+ generation$|\s*\([^)]*\)$/gi;

function years(production: string): (number | undefined)[] {
  const text = plainText(production);
  const found = text.match(/\b(19|20)\d{2}\b/g)?.map(Number) ?? [];
  if (!found.length) return [];
  const open =
    /present|current|since|actual|heute|seit|depuis|en cours|現在|(19|20)\d{2}年?\s*[-–—+]\s*($|\(|\))/i.test(
      text,
    );
  return [Math.min(...found), open ? undefined : Math.max(...found)];
}

function displacement(engine: string): number | undefined {
  const cc = withPoint(engine).match(
    /(\d+(?:\.\d+)?)(?:\s|&nbsp;|\|)*(?:$|cc|cm3|cm³|cm\{\{3|cm\|3)/i,
  )?.[1];
  return cc ? Number(cc) : undefined;
}

const round = (value: number | undefined, digits = 0) =>
  value === undefined ? undefined : Number(value.toFixed(digits));

function compact<T extends object>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as { [K in keyof T]: Exclude<T[K], undefined> };
}

const JAPANESE_BRANDS: Record<string, string> = {
  アプリリア: 'Aprilia',
  カワサキ: 'Kawasaki',
  ジレラ: 'Gilera',
  スズキ: 'Suzuki',
  トライアンフ: 'Triumph',
  ドゥカティ: 'Ducati',
  ノートン: 'Norton',
  ハーレーダビッドソン: 'Harley-Davidson',
  ホンダ: 'Honda',
  ヤマハ: 'Yamaha',
};

/** «ホンダ・PCX» es la PCX. Un nombre en japonés no se puede relacionar con los registros. */
const latinOnly = (names: string[]) =>
  names
    .map((name) => name.replace(/^[ァ-ヶー]+・/, ''))
    .filter((name) => name && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(name));

/** El primer párrafo ofrece el nombre en alfabeto latino: «'''フォルツァ'''（''Forza''）». */
function latinName(wikitext: string, language: Language): string[] {
  if (language !== 'ja') return [];
  const [, name = '', original = ''] =
    wikitext.match(/'''(.+?)'''\s*[（(]([^）)、,]+)/) ?? [];
  const visible = original.replace(/\{\{lang[^|]*\|([^{}]*)\}\}/gi, '$1');
  return [plainText(name), plainText(visible)];
}

/** Motos de competición, prototipos y artículos que no tratan de una moto. */
const NOT_ON_SALE =
  /^(?!sport)(.*\b)?(motogp|grands? prix|rac(e|ing)|watercraft|atv|prototype|concept)\b/i;
/** Los mismos casos cuando la ficha no indica la clase, y artículos sobre familias o empresas. */
const EXCLUDED =
  /\b(NSR500V?|RS125R|RS250R|NSF250R|RC(\d+V|V1000R)|RGV500|YZR\d+|YZE \d+|LC4 660R|450 Rally|MuZ 500|Concept|engine|Znen|parallel-twin|standard and sport motorcycles|Piaggio Vespa LX|LiveWire \(motorcycle\))$|\bConcept\b/i;

export function toArticles(
  language: Language,
  title: string,
  redirects: string[],
  wikitext: string,
): Article[] {
  if (EXCLUDED.test(title)) return [];
  const boxes = infoboxes(wikitext).filter(
    (box) => !NOT_ON_SALE.test(plainText(box.get('class') ?? '')),
  );
  return boxes.map((box) => {
    const parameters: Partial<Record<Field, string[]>> = EDITIONS[language];
    const field = (name: Field) =>
      (parameters[name] ?? [])
        .flatMap((parameter) => box.get(parameter) ?? [])
        .join(' <br> ');
    const engine = plainText(field('engine'));
    const drive = plainText(field('drive'));
    const [yearFrom, lastYear] = years(field('production'));
    // La ficha alemana deja vacío el año final mientras la moto se fabrica. En una moto antigua se
    // debe a un olvido.
    const isCurrent =
      language === 'de' &&
      !box.get('produktion bis')?.trim() &&
      (yearFrom ?? 0) > LAST_YEAR - 10;
    const yearTo = isCurrent && yearFrom === lastYear ? undefined : lastYear;
    const readable = language === 'ja' ? latinOnly : (all: string[]) => all;
    const withoutPeriod = (all: string[]) => [
      ...new Set(readable(all.map((name) => name.replace(PERIOD, '')))),
    ];
    const names = readable(
      field('name')
        .replaceAll('&amp;', '&')
        .split(/<br[^>]*>|,|;|\n\*/i)
        .map(plainText)
        .filter(Boolean),
    );
    // Cuando hay varias fichas, el título y las redirecciones no indican a cuál corresponden.
    const shared = boxes.length === 1 || !names.length;
    const all = shared
      ? [title, ...names, ...latinName(wikitext, language)]
      : names;
    return compact({
      language,
      title,
      brand:
        [title, ...names].map(brandInName).find(Boolean) ??
        JAPANESE_BRANDS[title.split('・')[0] ?? ''],
      names: withoutPeriod(all),
      redirects:
        shared && redirects.length ? withoutPeriod(redirects) : undefined,
      yearFrom,
      yearTo,
      displacementCc: displacement(field('displacement')),
      electric: ELECTRIC.test(engine) || /\be:$/.test(title) || undefined,
      category: first(plainText(field('class')), CATEGORIES),
      specs: compact({
        seatHeightMm: round(measure(field('seat'), 'length')),
        tankL: round(measure(field('tank'), 'volume'), 1),
        torqueNm: round(measure(field('torque'), 'torque'), 1),
        weightKg: round(measure(field('wet'), 'mass')),
        dryWeightKg: round(measure(field('dry'), 'mass')),
        cooling: cooling(engine),
        engineLayout: only(engine, LAYOUT),
        finalDrive: only(drive, FINAL_DRIVE),
      }),
    }) as Article;
  });
}

interface Page {
  title: string;
  redirects?: { title: string }[];
  revisions?: { slots: { main: { content: string } } }[];
}
interface Reply {
  continue?: Record<string, string>;
  query?: { pages: Page[] };
}

/** Una respuesta puede incluir la página incompleta. */
async function fetchEdition(language: Language): Promise<Article[]> {
  const pages = new Map<string, { redirects: string[]; text: string }>();
  let next: Record<string, string> | undefined = {};
  while (next) {
    const params: URLSearchParams = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      generator: 'embeddedin',
      geititle: EDITIONS[language].template,
      geinamespace: '0',
      geilimit: '50',
      prop: 'revisions|redirects',
      rvprop: 'content',
      rvslots: 'main',
      rdlimit: 'max',
      ...next,
    });
    const reply: Reply = await getJson<Reply>(
      `https://${language}.wikipedia.org/w/api.php?${params}`,
    );
    for (const page of reply.query?.pages ?? []) {
      const known = pages.get(page.title) ?? { redirects: [], text: '' };
      known.redirects.push(...(page.redirects ?? []).map(({ title }) => title));
      known.text ||= page.revisions?.[0]?.slots.main.content ?? '';
      pages.set(page.title, known);
    }
    next = reply.continue;
  }
  if (!pages.size)
    throw new Error(
      `Wikipedia (${language}) ya no usa ${EDITIONS[language].template}`,
    );
  return [...pages].flatMap(([title, { redirects, text }]) =>
    toArticles(language, title, redirects, text),
  );
}

export async function fetchArticles(): Promise<Article[]> {
  const articles: Article[] = [];
  for (const language of Object.keys(EDITIONS) as Language[])
    articles.push(...(await fetchEdition(language)));
  return articles;
}
