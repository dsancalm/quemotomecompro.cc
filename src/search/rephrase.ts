import type { IndexedBike } from '~/catalog/schema';
import { THIS_YEAR } from './bikes';
import { brandPattern, brandsIn } from './names';
import { MAX, MIN, YEAR } from './reader';
import { CATEGORY_WORDS } from './vocabulary';

/** "No pese más de" es un tope; en "no quiero scooter por menos de" se niega otra cosa. */
const NEGATED_LIMIT = new RegExp(
  `\\b(?:no|nada|sin|ni)((?: (?!(?:por|con|para|y|pero|electric[ao]s?|${CATEGORY_WORDS.map(([, words]) => words).join('|')})\\b)[a-z]+){0,3}?) (mas|menos) de\\b`,
  'g',
);

/** Dudar no es rechazar, y lo que da igual no se pide: "no sé qué scooter comprar", "no hace falta que sea nueva". */
const withoutDoubts = (text: string) =>
  text
    .replace(
      /\b(?:no (?:lo )?(?:se(?= (?:que|cual|si|bien|muy|nada|exactamente)\b| *[,.;]|$)|tengo (?:nada |muy |del todo )?(?:claro|decidid[oa]|idea|ni idea)|estoy (?:nada |muy |del todo )?(?:segur[oa]|decidid[oa])|me decido|hay duda)|sin (?:ninguna )?duda)\b(?: (?:de|que|cual|si|sea|entre|muy|bien|exactamente)\b)*/g,
      '|',
    )
    .replace(
      /\b(?:no (?:(?:me )?(?:hace falta|importa(?:ria)?)|necesito)|(?:me )?da (?:igual|lo mismo)|sin importar(?:me)?)\b(?! (?:mucha|tanta|mas|menos)\b)(?: (?:que|sea|tenga|el|la|los|las|una?|muy|con|de))*(?:(?: ni)? (?!(?:y|pero|para|con|quiero|busco)\b)[a-z\d]+)?(?: ni [a-z\d]+)*/g,
      '|',
    );

/** Deshace las negaciones que cambian el sentido de un límite. */
const resolveNegatedLimits = (text: string) =>
  text
    .replace(NEGATED_LIMIT, (_, words, limit) =>
      `${words} ${limit === 'mas' ? 'hasta' : 'desde'}`.trimStart(),
    )
    .replace(
      /\bno (?:(?:quiero|busco|que|sea|una?|de) )*(?:(anterior(?:es)? a|antes de)|posterior(?:es)? a|despues de)/g,
      (_, before) => (before ? 'desde' : 'hasta'),
    );

/** Los 15, 16 y 17 años de quien conduce dicen qué carnet puede tener; los de carnet o los de la moto, no. */
const YOUNG_AGE =
  '(?<=(?:^|[,.|] ?|\\b(?:tengo|tiene|cumpl[a-z]*|con|para|(?<!motos? )de) ))1[567] anos\\b(?! (?:de (?:carnet|experiencia|antiguedad)|sin|con|conduciendo|montando|llevando)\\b)';
const AGE = new RegExp(`(?!${YOUNG_AGE})\\b\\d{1,2} anos\\b`, 'g');

const LAST_LIMIT = new RegExp(
  `\\b(\\d+) ?(cc|cv|caballos|kw|kg|kilos|euros|€)((?: como minimo| o mas)?,? ?(?:(?:y|pero|e) )?(?:que )?(?:${MAX}|${MIN}) ?)(\\d+)(?![\\d.]| ?[a-z€])`,
  'g',
);

/** "Al menos 70 cv pero no más de 100": el segundo límite va en la misma unidad, salvo que parezca un precio o un año. */
const repeatUnits = (text: string) =>
  text.replace(LAST_LIMIT, (all, value, unit, link, limit) => {
    const isPrice = Number(limit) > 1500 && !/€|euros/.test(unit);
    const isYear = new RegExp(`^${YEAR}$`).test(limit);
    return isPrice ||
      isYear ||
      Number(limit) > Number(value) * 4 ||
      Number(limit) * 4 < Number(value)
      ? all
      : `${value} ${unit}${link}${limit} ${unit}`;
  });

/** "Que tenga menos de 5 años" habla de cuándo se fabricó. */
const datedByAge = (text: string) =>
  text.replace(
    /\b(?:(?:tenga|con|de) (?:menos de|como mucho|maximo|hasta)|de los ultimos) (\d\d?) anos\b(?! de (?:carnet|experiencia))/g,
    (_, age) => `desde ${THIS_YEAR - age}`,
  );

/** Quita las cifras que hablan de otra cosa: aceleración, trayectos, edad, peso del conductor o porcentajes. */
const withoutOtherNumbers = (text: string) =>
  text
    // "Mi hijo de 16".
    .replace(
      /\b(?:hij|niet|sobrin|herman|chic)[oa] (?:de|con) 1[567]\b(?! anos)/g,
      '$& anos',
    )
    // La autonomía sí habla de la moto: se marca para no quitarla.
    .replace(
      /\b(?:km|kms|kilometros) sin (?:repostar|parar)\b/g,
      'km de autonomia',
    )
    .replace(
      /\b(?:de )?0 a 100\b|(?<!autonomia[^|\d,]*)\b\d+ ?(?:km|kms|kilometros)\b(?! ?\/| por hora| de autonomia)/g,
      '|',
    )
    .replace(AGE, '|')
    .replace(
      /\bpeso (?:unos )?(?:[3-9]\d|1[0-2]\d)\b(?: ?(?:kg|kilos))?|\b\d+(?:\.\d+)? ?(?:%|(?:s|segundos?|min|minutos?|horas?|dias?|semanas?|mes(?:es)?|veces)\b)/g,
      '|',
    );

/** Pone en cifras la cilindrada que se dice con palabras. */
const spellOutDisplacement = (text: string) =>
  text
    .replace(/\bmedio litro\b/g, '500 cc')
    // "1,2 litros", salvo que sea lo que gasta.
    .replace(
      /(?<!(?:gast|consum)[^|,]*)\b([12]\.\d) ?(?:l|litros)\b(?! ?(?:\/|a |cada|por|de))/g,
      (_, litres) => `${litres * 1000} cc`,
    )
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
      /\b(?:una?|de) mil\b(?! euros)|\bde (?:un |1 )?litro\b/g,
      'de 1000 cc',
    );

/** "Una naked en vez de una scooter" rechaza la scooter. */
const withoutAlternatives = (text: string) =>
  text.replace(/\b(?:en (?:vez|lugar) de|antes que)\b/g, '| no');

/** La moto que ya se tiene o que sirve de referencia no es la que se busca. */
const withoutOtherBikes = (text: string) =>
  text
    .replace(
      /(?<=\b(?:mejor|(?:mas|menos) [a-z]+)) que (?:una?|la|mi) (?!anterior)[^,.;|]*/g,
      ' | parecido ',
    )
    .replace(
      /\b(?:pas|salt|sub|cambi)(?:o|ar|ir) de (?:una |mi )?\d+(?: ?cc)? (?=a |por )/g,
      '| ',
    )
    .replace(
      /\b(?:tengo|tenia|tuve|vendo|conduzco|mi moto (?:actual |de ahora )?es|vengo de|paso de|cambi(?:ar|o)(?: de)?|como|parecid[oa]s? a|alternativas? a|llevo|(?<!\b(?:que|cual|cuant[oa]s?)\b[^,.;|]*)tiene) (?:una?|mi|la) (?!altura|estatura|presupuesto|carnet?\b|licencia|permiso|edad|(?:maximo|minimo|limite|tope)\b|[^,.;|]*(?:€|euros))(?:(?!\b(?:y|pero|por|para|a una?|quiero|busco|ahora|necesito|quisiera|prefiero|me gustaria)\b)[^,.;|])*/g,
      (words) =>
        /^(?:como|parecid|alternativ)/.test(words) ? '| parecido ' : '| ',
    );

/** "No quiero una 125 o una 250" rechaza las dos. */
const spreadToNumbers = (text: string) =>
  text.replace(
    /(\b(?:no (?:quiero|busco|sea|me gustan?)|ni)(?: [a-z]+){0,3} \d{2,4}(?: ?cc)?)(?:,| (?:o|y)) (?=(?:una?|las?|de) \d)/g,
    '$1 ni ',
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
  const steps = [
    withoutDoubts,
    resolveNegatedLimits,
    repeatUnits,
    datedByAge,
    withoutOtherNumbers,
    spellOutDisplacement,
    withoutAlternatives,
    withoutOtherBikes,
    spreadToNumbers,
  ];
  return spreadNegation(
    steps.reduce((written, step) => step(written), text),
    catalog,
  );
}
