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
import {
  brandPattern,
  findBrands,
  findModel,
  isRejected,
  isRejectedAfter,
} from './names';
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

function readRules(reader: Reader) {
  const criteria: Criterion[] = [];
  const unsupported: string[] = [];
  const electric = reader.takeWish('(?<!arranque )\\belectric[ao]s?\\b');
  if (electric)
    criteria.push(electric === 'wanted' ? isElectric : not(isElectric));
  for (const [pattern, wanted] of LICENCE_RULES)
    if (reader.takeWish(pattern) === 'wanted') criteria.push(...wanted);
  for (const [pattern, wanted] of RULES) {
    const wish = reader.takeWish(pattern);
    if (wish === 'wanted') criteria.push(...wanted);
    if (wish !== 'rejected') continue;
    // Rechazar una preferencia no dice qué se prefiere; rechazar un dato concreto, sí.
    const facts = wanted.filter(({ required }) => required);
    criteria.push(...facts.map(not));
    if (!facts.length) unsupported.push(`el rechazo de «${wanted[0]?.label}»`);
  }
  return { criteria, unsupported };
}

/** Un número corto tras el nombre es parte de él, salvo que cuente algo. */
const OTHER_NUMBER = /^\d\d?\b(?! ?(?:plazas|cilindros|velocidades|marchas)\b)/;

/** El nombre va justo detrás de otro que se rechaza: "no me gustan la MT-07 y la Z900". */
const SAME_LIST = /\|(?: (?:y|o|ni))?(?: (?:las?|una?))?$/;

/** "Que no sea la Yamaha MT-07" rechaza ese modelo, no la marca. */
function unbrandRejected(
  text: string,
  brand: string,
  catalog: IndexedBike[],
): string {
  const [before = '', ...after] = text.split(new RegExp(brandPattern(brand)));
  if (!isRejected(before.trimEnd())) return text;
  // Solo si va pegado a la marca: "ni Yamaha, max 5000" no es una "Max".
  const [next = ''] = after.join(brand).split(/[,.;|]/);
  const model = findModel(next, catalog, { brands: [brand] });
  return model && !model.before ? before.trimEnd() + after.join(brand) : text;
}

/** Las marcas y los modelos citados, para pedirlos o para rechazarlos. */
function readNames(reader: Reader, catalog: IndexedBike[]) {
  const brands: string[] = [];
  const excludedBrands: string[] = [];
  for (const brand of findBrands(reader.rest, catalog)) {
    reader.rest = unbrandRejected(reader.rest, brand, catalog);
    const wish = reader.takeWish(brandPattern(brand));
    if (wish === 'wanted') brands.push(brand);
    if (wish === 'rejected') excludedBrands.push(brand);
  }
  const criteria: Criterion[] = [];
  let named: IndexedBike[] | undefined;
  let isList = false;
  while (!named) {
    const model = findModel(reader.rest, catalog, { brands });
    if (!model) break;
    const { name, bikes, before, after } = model;
    // "MT-08" no es una MT cualquiera: si no está, se dice.
    const isOther = OTHER_NUMBER.test(after);
    const isRejectedHere = isRejectedAfter(after);
    const isWantedHere = /^si *(?:[,.;|]|$)/.test(after);
    // El "no" de "la MT-09 no, la Z900 sí" ya está leído.
    const next = isRejectedHere ? after.replace(/^no\b[^,.;|]*/, '') : after;
    reader.rest = `${before} | ${isOther ? `${name}${after}` : next}`;
    if (isOther) break;
    if (
      !isWantedHere &&
      (isRejected(before) ||
        isRejectedHere ||
        (isList && SAME_LIST.test(before)) ||
        bikes.some(({ brand }) => excludedBrands.includes(brand)))
    ) {
      criteria.push(isNotNamed(name, bikes));
      isList = !isRejectedHere;
    } else named = bikes;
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
        .filter(
          (word) =>
            (word.length > 2 || /[a-z]\d|\d[a-z]/.test(word)) &&
            !isFiller(word),
        )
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
  ];
  const { criteria: ruled, unsupported } = readRules(reader);
  criteria.push(...ruled, ...readRider(reader));
  unsupported.push(
    ...UNSUPPORTED.filter(([pattern]) => reader.take(pattern)).map(
      ([, name]) => name,
    ),
  );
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
