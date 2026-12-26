import type { IndexedBike } from '~/catalog/schema';
import { brandPattern, brandsIn } from './names';
import { CATEGORY_WORDS } from './vocabulary';

/** "No pese más de" es un tope; en "no quiero scooter por menos de" se niega otra cosa. */
const NEGATED_LIMIT = new RegExp(
  `\\b(?:no|nada)((?: (?!(?:por|con|para|y|pero|electric[ao]s?|${CATEGORY_WORDS.map(([, words]) => words).join('|')})\\b)[a-z]+){0,3}?) (mas|menos) de\\b`,
  'g',
);

/** Deshace las negaciones que cambian el sentido de un límite. */
const resolveNegatedLimits = (text: string) =>
  text.replace(
    NEGATED_LIMIT,
    (_, words, limit) => `${words} ${limit === 'mas' ? 'hasta' : 'desde'}`,
  );

/** Quita las cifras que hablan de otra cosa: aceleración, uso diario, edad o porcentajes. */
const withoutOtherNumbers = (text: string) =>
  text
    // La autonomía sí habla de la moto: se marca para no quitarla.
    .replace(
      /\b(?:km|kms|kilometros) sin (?:repostar|parar)\b/g,
      'km de autonomia',
    )
    .replace(
      /\b(?:de )?0 a 100\b|(?<!autonomia[^|\d,]*)\b\d+ ?(?:km|kms|kilometros)\b(?! ?\/| por hora| de autonomia)/g,
      '|',
    )
    // Los 15, 16 y 17 años dicen qué carnet se puede tener.
    .replace(/\b(?:(?!1[567]\b)\d{1,2} anos\b|\d+ ?%)/g, '|');

/** Pone en cifras la cilindrada que se dice con palabras. */
const spellOutDisplacement = (text: string) =>
  text
    .replace(
      /(?<!\b(?:no|sin|ni|ningun[oa]?|odio)\b[^|,]*)\b(?:maxi ?(?:trail|scooter)|(?:trail|scooter) (?:grande|gord[ao]))s?\b(?!(?: de)? \d)/g,
      (words) =>
        words.includes('trail') ? 'trail desde 900 cc' : 'scooter desde 250 cc',
    )
    // Más de 125 excluye las de 125: son las que piden otro carnet.
    .replace(
      /\b(?:mas de|superior a) 125(?!\d| ?(?:cv|hp|caballos|kw|kg|kilos|km|nm)\b)/g,
      'desde 126',
    )
    .replace(
      /\b(?:una?|de) mil\b(?! euros)|\bde (?:un|1) litro\b/g,
      'de 1000 cc',
    );

/** La moto que ya se tiene o que sirve de referencia no es la que se busca. */
const withoutOtherBikes = (text: string) =>
  text.replace(
    /\b(?:tengo|tenia|tuve|vendo|vengo de|paso de|cambi(?:ar|o)(?: de)?|como|parecid[oa]s? a|alternativas? a|llevo) (?:una?|mi|la) (?!altura|estatura|presupuesto|carnet)(?:(?!\b(?:y|pero|por|para|a una?|quiero|busco|ahora|necesito|quisiera|prefiero|me gustaria)\b)[^,.;|])*/g,
    (words) =>
      /^(?:como|parecid|alternativ)/.test(words) ? '| parecido ' : '| ',
  );

/** Reparte la negación: "no quiero scooter, custom ni enduro" rechaza los tres. */
function spreadNegation(text: string, catalog: IndexedBike[]): string {
  const names = [
    ...CATEGORY_WORDS.map(([, words]) => words),
    ...brandsIn(catalog).map(brandPattern),
  ].join('|');
  const list = new RegExp(
    `\\b(?:no|sin|ni|ningun[oa]?|odio)\\b[^|,\\d]*?\\b(?:${names})(?:(?:, ?| (?:ni|y|o) )(?:las? |los |una? )?(?:${names}))+\\b`,
    'g',
  );
  return text.replace(list, (items) =>
    // Sin conjunción final no es una lista: "no quiero scooter, custom".
    / (?:ni|y|o) [^,]*$/.test(items)
      ? items.replace(/, ?| (?:y|o) /g, ' ni ')
      : items,
  );
}

/** Reescribe el texto para que cada regla se pueda leer por separado. */
export function rephrase(text: string, catalog: IndexedBike[]): string {
  return spreadNegation(
    withoutOtherBikes(
      spellOutDisplacement(withoutOtherNumbers(resolveNegatedLimits(text))),
    ),
    catalog,
  );
}
