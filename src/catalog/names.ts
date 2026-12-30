import type { Bike } from './schema.ts';
import { formatSpec } from './specs.ts';

export const brandSlug = (brand: string) =>
  brand
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Ignora acentos, espacios y guiones: «harley davidson» encuentra Harley-Davidson. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[^\p{L}\d]/gu, '')
    .toLowerCase();

export const fullName = ({ brand, model }: Pick<Bike, 'brand' | 'model'>) =>
  `${brand} ${model}`;

export const yearRange = ({
  yearFrom,
  yearTo,
}: Pick<Bike, 'yearFrom' | 'yearTo'>) =>
  yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}-${yearTo}`;

/** Nombre con los años, que distinguen las generaciones de un mismo modelo. */
export const datedName = (
  bike: Pick<Bike, 'brand' | 'model' | 'yearFrom' | 'yearTo'>,
) => `${fullName(bike)}, ${yearRange(bike)}`;

/** Identificador y nombre, que es lo que lleva la dirección de una comparativa. */
export const named = (
  bike: Pick<Bike, 'id'> & Parameters<typeof datedName>[0],
) => ({
  id: bike.id,
  name: datedName(bike),
});

/** Años y cilindrada, que permiten distinguir dos fichas del mismo modelo. */
export const versionOf = (bike: Pick<Bike, 'yearFrom' | 'yearTo' | 'specs'>) =>
  [yearRange(bike), formatSpec('displacementCc', bike.specs)]
    .filter(Boolean)
    .join(', ');

/** Título de la obra, que las licencias CC anteriores a la 4.0 exigen citar. */
export const photoTitle = (sourceUrl: string) =>
  decodeURIComponent(sourceUrl)
    .replace(/^.*\/wiki\/File:/, '')
    .replace(/\.\w+$/, '')
    .replaceAll('_', ' ');

/** En lugar del nombre del autor, Commons guarda a veces su página o su firma con enlaces. */
export const photoAuthor = (author: string) =>
  author
    .replace(/^[^(]*(?:User|Benutzer):/, '')
    .replace(/\s*\(\s*(?:talk|uploads)\s*\)/gi, '');
