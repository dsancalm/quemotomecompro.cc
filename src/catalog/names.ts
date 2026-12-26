import type { Bike } from './schema.ts';
import { formatSpec } from './specs.ts';

export const brandSlug = (brand: string) =>
  brand
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Años y cilindrada: lo que distingue dos fichas del mismo modelo. */
export function versionOf({
  yearFrom,
  yearTo,
  specs,
}: Pick<Bike, 'yearFrom' | 'yearTo' | 'specs'>): string {
  const years = yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}-${yearTo}`;
  return [years, formatSpec('displacementCc', specs)]
    .filter(Boolean)
    .join(', ');
}

/** Título de la obra, que las licencias CC anteriores a la 4.0 piden citar. */
export const photoTitle = (sourceUrl: string) =>
  decodeURIComponent(sourceUrl)
    .replace(/^.*\/wiki\/File:/, '')
    .replace(/\.\w+$/, '')
    .replaceAll('_', ' ');

/** Commons guarda a veces la página del autor, o su firma con enlaces, en vez de su nombre. */
export const photoAuthor = (author: string) =>
  author
    .replace(/^(?:https:\/\/commons\.wikimedia\.org\/wiki\/)?User:/, '')
    .replace(/\s*\(\s*(?:talk|uploads)\s*\)/gi, '');
