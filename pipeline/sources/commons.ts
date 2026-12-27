import { getJson } from '../http.ts';

const API = 'https://commons.wikimedia.org/w/api.php';
/** Es uno de los anchos que Wikimedia ya tiene generados y sirve desde la caché. */
const WIDTH = 960;
const MIN_WIDTH = 800;

export interface CommonsImage {
  title: string;
  author: string;
  license: string;
  sourceUrl: string;
  thumbUrl: string;
}

interface Page {
  title: string;
  /** Posición en los resultados de la búsqueda. */
  index?: number;
  imageinfo?: {
    thumburl: string;
    descriptionurl: string;
    width: number;
    height: number;
    mime: string;
    extmetadata: Partial<Record<string, { value: string }>>;
  }[];
}
interface Reply {
  query?: { pages: Page[] };
}

async function query(params: Record<string, string>) {
  const search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    ...params,
  });
  const reply = await getJson<Reply>(`${API}?${search}`);
  return reply.query ?? { pages: [] };
}

/** Códigos, al estilo SPDX, de las licencias que permiten publicar y adaptar la foto. */
export function toSpdx(name: string): string | undefined {
  if (/^public domain$/i.test(name)) return 'PDM-1.0';
  if (/^cc0( 1\.0)?$/i.test(name)) return 'CC0-1.0';
  const cc = name.match(
    /^cc[ -](by(?:-sa)?)[ -](\d\.\d)(?:[ -]([a-z]{2,3}))?$/i,
  );
  if (!cc) return undefined;
  return ['CC', cc[1], cc[2], cc[3]].filter(Boolean).join('-').toUpperCase();
}

const stripHtml = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>|<[^>]*>/g, ' ')
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;|\s+/g, ' ')
    .trim();

/** «Ana <ana@x.es>» se reduce a «Ana», porque el correo no es necesario para la atribución. */
function toAuthor(html: string): string {
  const text = stripHtml(html);
  const assumed = text.match(/^No machine-readable author.*?\. (.+) assumed/);
  const author = (assumed?.[1] ?? text)
    .replace(/[<(]?\s*(mailto:)?[\w.+-]+@[\w-]+\.[\w.]+\s*[>)]?/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '')
    .replace(/^\((.+)[)}]$/, '$1');
  return /unknown author/i.test(author) ? '' : author;
}

export function toImage(page: Page): CommonsImage | undefined {
  const info = page.imageinfo?.[0];
  if (!info || !/jpeg|png|webp/.test(info.mime)) return undefined;
  if (info.width < MIN_WIDTH || info.height > info.width) return undefined;
  const license = toSpdx(info.extmetadata.LicenseShortName?.value ?? '');
  const author = toAuthor(info.extmetadata.Artist?.value ?? '');
  if (/personality/i.test(info.extmetadata.Restrictions?.value ?? ''))
    return undefined;
  // Sin el autor no se puede cumplir la atribución que exige CC BY.
  if (!license || !author || author.length > 200) return undefined;
  return {
    title: page.title.replace(/^File:|\.\w+$/g, ''),
    author,
    license,
    sourceUrl: info.descriptionurl,
    thumbUrl: info.thumburl,
  };
}

const IMAGE_INFO = {
  prop: 'imageinfo',
  iiprop: 'url|size|mime|extmetadata',
  iiextmetadatafilter: 'Artist|LicenseShortName|Restrictions',
  iiurlwidth: String(WIDTH),
};

/** Devuelve las fotos cuyo título contiene todas las palabras, ordenadas por relevancia. */
export async function searchImages(name: string): Promise<CommonsImage[]> {
  const words = name.split(/[^\p{L}\p{N}.-]+/u).filter(Boolean);
  const { pages } = await query({
    ...IMAGE_INFO,
    generator: 'search',
    gsrsearch: `${words.map((word) => `intitle:"${word}"`).join(' ')} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '30',
  });
  return pages
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .flatMap((page) => toImage(page) ?? []);
}
