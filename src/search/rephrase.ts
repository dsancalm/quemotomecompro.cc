import type { IndexedBike } from '~/catalog/schema';
import { THIS_YEAR } from './bikes';
import { brandPattern, brandsIn } from './names';
import { MAX, MIN, YEAR } from './reader';
import { CATEGORY_WORDS } from './vocabulary';

/** Los 15, 16 y 17 años de quien conduce dicen qué carnet puede tener; los de carnet o los de la moto, no. */
const YOUNG_AGE =
  '(?<=(?:^|[,.|] ?|\\b(?:tengo|tiene|cumpl[a-z]*|con|para|(?<!motos? )de) ))1[567] anos\\b(?! (?:de (?:carnet|experiencia|antiguedad)|sin|con|conduciendo|montando|llevando)\\b)';
const AGE = new RegExp(`(?!${YOUNG_AGE})\\b\\d{1,2} anos\\b`, 'g');

const LAST_LIMIT = new RegExp(
  `\\b(\\d+) ?(cc|cv|caballos|kw|kg|kilos|euros|€)((?: como minimo| o mas)?,? ?(?:(?:y|pero|e) )?(?:que )?(?:${MAX}|${MIN}) ?)(\\d+)(?![\\d.]| ?[a-z€])`,
  'g',
);

const FIRST_LIMIT = new RegExp(
  `\\b((?:${MIN}) (?!${YEAR} )(\\d+))( (?:y|pero) (?:${MAX}) (\\d+) ?(cc|cv|caballos|kw|kg|kilos|euros|€)(?![a-z]))`,
  'g',
);

/** "Al menos 70 cv pero no más de 100": el segundo límite va en la misma unidad, salvo que parezca un precio o un año. */
const repeatUnits = (text: string) =>
  text
    .replace(FIRST_LIMIT, (all, first, value, rest, limit, unit) =>
      Number(limit) > Number(value) * 4 || Number(limit) * 4 < Number(value)
        ? all
        : `${first} ${unit}${rest}`,
    )
    .replace(LAST_LIMIT, (all, value, unit, link, limit) => {
      const isPrice = Number(limit) > 1500 && !/€|euros/.test(unit);
      const isYear = new RegExp(`^${YEAR}$`).test(limit);
      return isPrice ||
        isYear ||
        Number(limit) > Number(value) * 4 ||
        Number(limit) * 4 < Number(value)
        ? all
        : `${value} ${unit}${link}${limit} ${unit}`;
    });

/** "Que tenga menos de 5 años" y "de hace 10 años" hablan de cuándo se fabricó. */
const datedByAge = (text: string) =>
  text
    // "Entre 5 y 10 años" y "más de 5 años y menos de 10".
    .replace(
      /\bentre (\d\d?)(?: anos)? y (\d\d?) anos\b(?! de (?:carnet|experiencia))/g,
      (_, a, b) => `entre ${THIS_YEAR - b} y ${THIS_YEAR - a}`,
    )
    .replace(
      /\b(mas|menos) de (\d\d?)(?: anos)? y (mas|menos) de (\d\d?)(?: anos)?\b(?<=anos.*)/g,
      'tenga $1 de $2 anos y tenga $3 de $4 anos',
    )
    .replace(
      /\b(?:(?:tenga|con|de(?: hace)?) )?(\d\d?) anos (?:como mucho|como maximo|maximo|o menos)\b/g,
      'tenga hasta $1 anos',
    )
    .replace(
      /(?:(?:^|(?<=[,;|]) ?)|\b(?:(?:tenga|y|pero)(?: ni)?|con|de(?: hace)?|de los) )(?:menos de|como mucho|maximo|hasta|ultimos) (\d\d?) anos\b(?! de (?:carnet|experiencia))/g,
      (_, age) => `desde ${THIS_YEAR - age}`,
    )
    .replace(
      /\b(?:tenga|de hace) (?:mas de|desde) (\d\d?) anos\b/g,
      (_, age) => `hasta ${THIS_YEAR - age}`,
    )
    .replace(
      /\bde hace (?:unos )?(\d\d?) anos\b/g,
      (_, age) => `de ${THIS_YEAR - age}`,
    );

/** Quita las cifras que hablan de otra cosa: aceleración, trayectos, edad, peso del conductor o porcentajes. */
const withoutOtherNumbers = (text: string) =>
  text
    .replace(
      /\b(?:teng[oa]|tiene|cumpl[a-z]*|(?:hij|niet|sobrin|herman|chic|nin)[oa]s? (?:de|con)) (?:[4-9]|1[0-4]) anos\b(?! (?:de|con|sin)\b)/g,
      'infantil',
    )
    // "Mi hijo de 16".
    .replace(
      /\b(?:(?:hij|niet|sobrin|herman|chic)[oa] (?:de|con)|teng[oa]|tiene|cumpl[eo]) 1[567]\b(?= *(?:y\b|que\b|[,.;|]|$)|(?<=[oa] (?:de|con) \d\d)(?! anos))/g,
      '$& anos',
    )
    // La autonomía sí habla de la moto: se marca para no quitarla.
    .replace(
      /(?<=\d ?)(?:km|kms|kilometros) (?:sin (?:repostar|parar)|(?:con|por) (?:(?:un|el|cada) )?deposito|del? (?:un )?tiron)\b/g,
      'km de autonomia',
    )
    // Los que lleva hechos una moto usada: el catálogo no sabe de unidades sueltas.
    .replace(
      /\b(?<!\b(?:hago|hacer) )\d{4,} ?(?:km|kms|kilometros)\b(?! (?:al|por|anuales))/g,
      'kilometraje',
    )
    .replace(/\b(?:(?:del?|el) )?0 ?(?:a|-) ?(?:los )?100\b/g, 'aceleracion')
    .replace(
      /(?<!autonomia[^|\d,]*)\b\d+ ?(?:km|kms|kilometros)\b(?! ?\/| por hora| de autonomia)/g,
      '|',
    )
    // Lo que se paga cada mes o por el seguro no es el precio de la moto.
    .replace(
      /\b\d+ ?(?:€|euros)? (?=(?:al|por|cada) (?:mes|ano|semana)\b)|(?<=\b(?:seguro|mantenimiento|cuotas?)(?: (?:que|no|de|hasta|menos|mas|maximo|cueste))* )\d+ ?(?:€|euros)/g,
      '| ',
    )
    .replace(AGE, '|')
    .replace(
      /\b(?:pes[oa]|mi (?:mujer|marido|novi[oa]|pareja|hij[oa])|(?:persona|alguien|hombre|mujer|chic[oa]|ti[oa]|piloto) de)(?: (?:unos|casi|mas de))? (?:[3-9]\d|1[0-3]\d)\b(?! anos)(?: ?(?:kg|kilos))?|\b\d+(?:\.\d+)? ?(?:%|(?:(?<!\d{3} ?)s|segundos?|min|minutos?|horas?|dias?|semanas?|mes(?:es)?|veces)\b)/g,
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

/** La moto que ya se tiene o que sirve de referencia no es la que se busca. */
const withoutOtherBikes = (text: string) =>
  text
    .replace(
      /(?<=\b(?:mejor|(?:mas|menos|poco)(?: [a-z]+)?)) que (?:una?|la|mi) (?!anterior)[^,.;|]*/g,
      ' | parecido ',
    )
    .replace(
      /\bme (?:gusta|encanta) (?:la|el) [^,.;|]*?,?(?= pero (?:busco|quiero|necesito|prefiero) (?:algo|una) (?:mas|menos|poco)\b)/g,
      '| parecido',
    )
    .replace(
      /\b(?:pas|salt|sub|cambi)(?:o|ar|ir) (?:de )?(?:una |mi |la )?(?:\d+(?: ?cc)?|scooter|naked|custom|deportiva|trail) (?=a |por )/g,
      '| ',
    )
    .replace(
      /\b(?:tengo|tenia|tuve|vend(?:o|er)|conduzco|mi (?:primera |ultima )?moto (?:actual |anterior |de ahora )?(?:es|fue|era)|dej(?:o|ar)|vengo de|paso de|cambi(?:ar|o)(?: de)?|como|parecid[oa]s? a|similar(?:es)? a|alternativas? a|llevo|(?<!\b(?:que|cual|cuant[oa]s?)\b[^,.;|]*)tiene) (?:una?|mi|la) (?!altura|estatura|presupuesto|carnet?\b|licencia|permiso|edad|(?:maximo|minimo|limite|tope)\b|(?:(?! (?:y|pero|quiero|busco)\b)[^,.;|])*(?:€|euros))(?:(?!\b(?:y|pero|por|para|a (?:una?|la)|quiero|busco|ahora|necesito|quisiera|prefiero|me gustaria)\b)[^,.;|])*/g,
      (words) =>
        /^(?:como|parecid|similar|alternativ)/.test(words)
          ? '| parecido '
          : '| ',
    );

/** "No quiero una 125 o una 250" rechaza las dos. */
const spreadToNumbers = (text: string) =>
  text.replace(
    /(\b(?:no (?:quiero|busco|sea|me gustan?)|ni)(?: (?!(?:y|o|pero|desde|hasta)\b)[a-z]+){0,3} \d{2,4}(?: ?cc)?)(?:,| (?:o|y)) (?=(?:una?|las?|de) \d)/g,
    '$1 ni ',
  );

/** Reparte la negación: "no quiero scooter, custom ni enduro" rechaza los tres. */
function spreadNegation(text: string, names: string, last: string): string {
  const list = new RegExp(
    `\\b(?:no|sin|ni|ningun[oa]?|salvo|menos)\\b[^|,\\d]*?\\b(?:${names})(?:(?:, ?| (?:ni|y|o) )(?:las? |los |una? )?(?:${names}))+\\b`,
    'g',
  );
  // Sin conjunción final no es una lista: "no quiero scooter, custom".
  const isList = new RegExp(` (?:${last}) [^,]*$`);
  return text.replace(list, (items) =>
    isList.test(items) ? items.replace(/, ?| (?:y|o) /g, ' ni ') : items,
  );
}

/** "Prefiero una naked a una deportiva" rechaza la deportiva. */
function rejectWorse(text: string, names: string): string {
  const name = `(?:(?:una?|las?|los|el) )?(?:${names})`;
  const preference = new RegExp(
    `(\\b(?:(?<!\\bes )mejor|prefier[oea]|gustan?(?: mas)?) ${name}(?: [a-z\\d]+){0,2}?)(?: mas)? (?:que|a) (?=${name}\\b)`,
    'g',
  );
  return text.replace(preference, '$1 | no ');
}

/** Reescribe el texto para que cada regla se pueda leer por separado. */
export function rephrase(text: string, catalog: IndexedBike[]): string {
  const steps = [
    repeatUnits,
    datedByAge,
    withoutOtherNumbers,
    spellOutDisplacement,
    withoutOtherBikes,
    spreadToNumbers,
  ];
  const types = CATEGORY_WORDS.map(([, words]) => words).join('|');
  const brands = brandsIn(catalog).map(brandPattern).join('|');
  const names = `${types}|${brands}`;
  const readable = rejectWorse(
    steps.reduce((written, step) => step(written), text),
    names,
  );
  // "No quiero custom y una Yamaha" pide la Yamaha: con "y", la lista es de una sola cosa.
  return [
    [types, 'ni|y|o'],
    [brands, 'ni|y|o'],
    [names, 'ni'],
  ].reduce(
    (written, [items = '', last = '']) => spreadNegation(written, items, last),
    readable,
  );
}
