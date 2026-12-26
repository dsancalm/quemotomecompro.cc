import type { Category, IndexedBike } from '~/catalog/schema';
import {
  type Criterion,
  isElectric,
  isNoneOf,
  isNotNamed,
  isOneOf,
  not,
} from './criteria';
import { isFiller } from './filler';
import { brandPattern, findBrands, findModel, isRejected } from './names';
import {
  readBareNumbers,
  readQuantities,
  readRejectedNumbers,
  readYears,
} from './quantities';
import { Reader } from './reader';
import { rephrase } from './rephrase';
import { readRider } from './rider';
import {
  CATEGORY_WORDS,
  LICENCE_RULES,
  RULES,
  UNSUPPORTED,
} from './vocabulary';

export interface Request {
  criteria: Criterion[];
  brands: string[];
  excludedBrands: string[];
  /** Motos con el nombre citado, si se cita alguno. */
  named: IndexedBike[] | undefined;
  /** Lo que pide el usuario y ninguna ficha trae. */
  unsupported: string[];
  /** Lo que no se ha entendido. */
  ignored: string[];
}

function readCategories(reader: Reader): Criterion[] {
  const wanted: Category[] = [];
  const excluded: Category[] = [];
  for (const [category, words] of CATEGORY_WORDS) {
    const wish = reader.takeWish(`\\b(?:${words})\\b`);
    if (wish === 'wanted') wanted.push(category);
    if (wish === 'rejected') excluded.push(category);
  }
  return [
    ...(wanted.length ? [isOneOf(wanted)] : []),
    ...(excluded.length ? [isNoneOf(excluded)] : []),
  ];
}

function readRules(reader: Reader): Criterion[] {
  const criteria: Criterion[] = [];
  const electric = reader.takeWish('(?<!arranque )\\belectric[ao]s?\\b');
  if (electric)
    criteria.push(electric === 'wanted' ? isElectric : not(isElectric));
  for (const [pattern, wanted] of LICENCE_RULES)
    if (reader.takeWish(pattern) === 'wanted') criteria.push(...wanted);
  for (const [pattern, wanted] of RULES) {
    const wish = reader.takeWish(pattern);
    if (wish === 'wanted') criteria.push(...wanted);
    // Rechazar una preferencia no dice qué se prefiere; rechazar un dato concreto, sí.
    if (wish === 'rejected')
      criteria.push(...wanted.filter(({ required }) => required).map(not));
  }
  return criteria;
}

/** Un número corto tras el nombre es parte de él, salvo que cuente algo. */
const OTHER_NUMBER = /^\d\d?\b(?! ?(?:plazas|cilindros|velocidades|marchas)\b)/;

/** Las marcas y los modelos citados, para pedirlos o para rechazarlos. */
function readNames(reader: Reader, catalog: IndexedBike[]) {
  const brands: string[] = [];
  const excludedBrands: string[] = [];
  for (const brand of findBrands(reader.rest, catalog)) {
    const wish = reader.takeWish(brandPattern(brand));
    (wish === 'rejected' ? excludedBrands : brands).push(brand);
  }
  const criteria: Criterion[] = [];
  let named: IndexedBike[] | undefined;
  while (!named) {
    const model = findModel(reader.rest, catalog, { brands });
    if (!model) break;
    const { name, bikes, before, after } = model;
    // "MT-08" no es una MT cualquiera: si no está, se dice.
    const isOther = OTHER_NUMBER.test(after);
    reader.rest = `${before} | ${isOther ? `${name}${after}` : after}`;
    if (isOther) break;
    if (
      isRejected(before) ||
      bikes.some(({ brand }) => excludedBrands.includes(brand))
    )
      criteria.push(isNotNamed(name, bikes));
    else named = bikes;
  }
  return { brands, excludedBrands, named, criteria };
}

/** Los trozos del texto que dicen algo y no se han usado, sin las palabras de relleno. */
const meaningful = (rest: string) =>
  rest
    .split(/[^a-z\d ]+/)
    .map((part) =>
      part
        .split(' ')
        .filter((word) => word.length > 2 && !isFiller(word))
        .join(' '),
    )
    .filter(Boolean);

/**
 * Traduce el texto ya normalizado a criterios. `catalog` hace falta para reconocer
 * marcas y modelos. El orden importa: cada paso lee lo que han dejado los anteriores.
 */
export function interpret(text: string, catalog: IndexedBike[]): Request {
  const reader = new Reader(rephrase(text, catalog));
  const rejected = readRejectedNumbers(reader);
  const criteria = [
    ...readQuantities(reader),
    ...rejected,
    ...readCategories(reader),
    ...readRules(reader),
    ...readRider(reader),
  ];
  const unsupported = UNSUPPORTED.filter(([pattern]) =>
    reader.take(pattern),
  ).map(([, name]) => name);
  const { criteria: unwanted, ...names } = readNames(reader, catalog);
  criteria.push(...unwanted, ...readYears(reader));
  criteria.push(...readBareNumbers(reader, criteria));
  const labels = criteria.map(({ label }) => label);
  return {
    ...names,
    criteria: criteria.filter(({ label }, i) => labels.indexOf(label) === i),
    unsupported,
    ignored: meaningful(reader.rest),
  };
}
