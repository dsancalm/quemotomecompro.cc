import type { Bike } from './schema.ts';
import { formatSpec } from './specs.ts';

export const brandSlug = (brand: string) =>
  brand
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const fullName = ({ brand, model }: Pick<Bike, 'brand' | 'model'>) =>
  `${brand} ${model}`;

export const yearRange = ({
  yearFrom,
  yearTo,
}: Pick<Bike, 'yearFrom' | 'yearTo'>) =>
  yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}-${yearTo}`;

/** Años y cilindrada: lo que distingue dos fichas del mismo modelo. */
export const versionOf = (bike: Pick<Bike, 'yearFrom' | 'yearTo' | 'specs'>) =>
  [yearRange(bike), formatSpec('displacementCc', bike.specs)]
    .filter(Boolean)
    .join(', ');

/** Título de la obra, que las licencias CC anteriores a la 4.0 piden citar. */
export const photoTitle = (sourceUrl: string) =>
  decodeURIComponent(sourceUrl)
    .replace(/^.*\/wiki\/File:/, '')
    .replace(/\.\w+$/, '')
    .replaceAll('_', ' ');

/** Commons guarda a veces la página del autor, o su firma con enlaces, en vez de su nombre. */
export const photoAuthor = (author: string) =>
  author
    .replace(/^[^(]*(?:User|Benutzer):/, '')
    .replace(/\s*\(\s*(?:talk|uploads)\s*\)/gi, '');
