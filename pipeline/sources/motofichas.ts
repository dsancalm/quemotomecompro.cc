import { get } from '../http.ts';
import { canonicalBrand, squash } from '../names/brands.ts';
import { resolveModel } from '../names/models.ts';
import { LAST_YEAR } from '../observations.ts';

const SITEMAP =
  'https://www.motofichas.com/index.php?option=com_jmap&view=sitemap&format=xml';

/** Página de una versión de un modelo. */
export interface SheetPage {
  brand: string;
  /** Claves con las que puede casar: su nombre tal cual y el comercial. */
  names: string[];
  /** Año de la versión; la vigente no lo lleva en la dirección. */
  year?: number;
  url: string;
}

/** «sh-mode-125» y «sh-125-mode» son la misma. */
export const sortedWords = (name: string) =>
  name
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .sort()
    .join('');

export function toSheetPages(sitemap: string): SheetPage[] {
  const urls = sitemap.matchAll(
    /<loc>(https:\/\/www\.motofichas\.com\/marcas\/([a-z0-9-]+)\/([a-z0-9-]+?)(?:-((?:19|20)\d\d))?)<\/loc>/g,
  );
  return [...urls].flatMap(([, url = '', brandSlug = '', slug = '', year]) => {
    const brand =
      canonicalBrand(brandSlug) ??
      canonicalBrand(brandSlug.replace(/-(motorcycles|moto|mbp)$/, ''));
    if (!brand) return [];
    const name = slug.replaceAll('-', ' ');
    const resolved = resolveModel(brand, name, Number(year ?? LAST_YEAR)).name;
    return {
      brand,
      names: [...new Set([squash(name), squash(resolved), sortedWords(name)])],
      ...(year && { year: Number(year) }),
      url,
    };
  });
}

export async function fetchSheetPages(): Promise<SheetPage[]> {
  const pages = toSheetPages(await (await get(SITEMAP)).text());
  if (!pages.length) throw new Error('El índice de Motofichas ha cambiado');
  return pages;
}

export interface Sheet {
  year?: number;
  displacementCc?: number;
  seatHeightMm?: number;
}

/** Dos alturas distintas son versiones o ajustes distintos: no se elige una. */
export function toSheet(html: string): Sheet {
  const row = (label: string) =>
    html
      .split(new RegExp(`>${label}:?\\s*</div>`))[1]
      ?.match(/<div class="rd">([^<]*)/)?.[1]
      ?.replace(/(\d)\.(\d{3})\b/g, '$1$2') ?? '';
  const number = (text: string) => Number(text.match(/\d+(\.\d+)?/)?.[0]) || 0;
  const heights = new Set(
    row('Altura de asiento').match(/\b([4-9]\d\d|1[01]\d\d)\b/g),
  );
  const [seat] = heights.size === 1 ? heights : [];
  const year = number(row('Año'));
  const cc = number(row('Cilindrada exacta'));
  return {
    ...(year && { year }),
    ...(cc && { displacementCc: cc }),
    ...(seat && { seatHeightMm: Number(seat) }),
  };
}

export async function fetchSheet(url: string): Promise<Sheet> {
  const html = await (await get(url)).text();
  // Sin esto, un cambio de diseño contaría como que ninguna moto trae el dato.
  if (!html.includes('class="rd"'))
    throw new Error(`${url} ya no tiene el formato de una ficha`);
  return toSheet(html);
}
