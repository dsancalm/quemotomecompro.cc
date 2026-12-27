import type { Bike } from '../../src/catalog/schema.ts';
import { squash } from './brands.ts';
import { categoryOf } from './categories.ts';
import { european } from './european.ts';
import { honda } from './honda.ts';
import { kawasakiSuzuki } from './kawasaki-suzuki.ts';
import { others } from './others.ts';
import { scooters } from './scooters.ts';
import { yamaha } from './yamaha.ts';

type Category = NonNullable<Bike['category']>;

/**
 * Qué nombre comercial y qué tipo de moto hay detrás de una denominación de
 * registro. `$1` copia el primer grupo; los años acotan un nombre que cambió, y
 * la cilindrada, uno que el registro da a varias motos.
 */
export type ModelRule = [
  pattern: RegExp,
  name: string,
  category?: Category | undefined,
  years?: [from: number, to: number] | undefined,
  displacementCc?: [from: number, to: number],
];
/** Por marca. Gana la primera regla que coincide: las concretas van antes. */
export type ModelRules = Record<string, ModelRule[]>;

const RULES: ModelRules = {
  ...honda,
  ...yamaha,
  ...kawasakiSuzuki,
  ...european,
  ...scooters,
  ...others,
};

interface ModelName {
  name: string;
  category?: Category;
  /** Reconocido por una regla y no solo limpiado. */
  known: boolean;
}

const VARIANTS =
  /\b(ABS|CBS|A2|EURO ?\d|E[3-6]|\d+ ?KW|LIMITED VERSION|DE LIMITACION)\b/g;

/** La denominación sin la marca repetida delante y con un solo espacio entre palabras. */
export function withoutBrand(brand: string, raw: string): string {
  const text = raw
    .replace(/["'´`*]/g, '')
    .replace(/[\s_]+/g, ' ')
    .trim();
  const words = text.split(' ');
  const prefix = words.findIndex(
    (_, i) => squash(words.slice(0, i + 1).join('')) === squash(brand),
  );
  return words.slice(prefix + 1).join(' ') || text;
}

export function resolveModel(
  brand: string,
  raw: string,
  year: number,
  displacementCc = 0,
): ModelName {
  const model = withoutBrand(brand, raw).toUpperCase();
  const named = (name: string, known: boolean, own?: Category): ModelName => {
    const category = own ?? categoryOf(brand, name);
    return { name, known, ...(category && { category }) };
  };
  const isWithin = (value: number, range?: [from: number, to: number]) =>
    !range || (value >= range[0] && value <= range[1]);
  for (const [pattern, name, category, years, cc] of RULES[brand] ?? []) {
    const match = model.match(pattern);
    if (!match || !isWithin(year, years) || !isWithin(displacementCc, cc))
      continue;
    const full = name
      .replace(/\$(\d)/g, (_, group) => match[group] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    return named(full, true, category);
  }
  const name = model
    .replace(VARIANTS, ' ')
    .replace(/[\s,;.-]+/g, (s) => s.trim()[0] ?? ' ')
    .trim();
  return named(name || model, false);
}

export const modelKey = (brand: string, name: string) =>
  `${squash(brand)}/${squash(name)}`;

/** «PCX125» y «Vespa GTS 300» son de las familias PCX y Vespa GTS. */
export const familyName = (name: string) => name.replace(/\s*\d{2,4}i?$/, '');
