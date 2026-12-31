/** Letras que admite el buscador. Lo que pase de ahí, también en la dirección, no se lee. */
export const MAX_QUERY_LENGTH = 200;

/** "De 5 a 7 mil" son 5 mil y 7 mil, pero "125 y 3 mil" son dos datos distintos. */
const THOUSANDS_RANGE =
  /(?<![a-z\d.-])(\d+(?:\.\d)?) ?(a|(?<=\bentre \S+ ?)y|o|-) ?(\d+) ?(?:mil|k)\b/g;

const UNITS: Record<string, number> = {
  uno: 1,
  un: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
};
const TEENS = Object.fromEntries(
  (
    'diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve ' +
    'veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'
  )
    .split(' ')
    .map((word, i) => [word, i + 10]),
);
const TENS: Record<string, number> = {
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
};
const HUNDREDS: Record<string, number> = {
  cien: 100,
  ciento: 100,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
};
const NUMBER_WORDS = {
  ...UNITS,
  ...TEENS,
  veintiun: 21,
  ...TENS,
  ...HUNDREDS,
};

const anyOf = (words: Record<string, number>) =>
  `(?:${Object.keys(words).join('|')})\\b`;
const BELOW_100 = `(?:${anyOf(TENS)}(?: y ${anyOf(UNITS)})?|${anyOf(TEENS)}|veintiun\\b|${anyOf(UNITS)})`;
/** "Setenta y cinco" es un número, mientras que "setenta y noventa" son dos. */
const SPOKEN = `(?:${anyOf(HUNDREDS)}(?: ${BELOW_100})?|${BELOW_100})`;
const UNIT =
  ' (?:caballos|cv|kw|kilos|kg|cc|centimetros|euros|litros|km|kilometros|anos|mil)\\b';
/**
 * Los números pequeños solo se convierten si les sigue la unidad, porque "dos" también aparece en
 * "para dos".
 */
const SPOKEN_NUMBER = new RegExp(
  `(?<!\\b(?:metro|uno)(?: y| con)? )(?!(?<=\\b${anyOf(TENS)} y )${anyOf(UNITS)})\\b${SPOKEN}(?=(?: (?:y|a|o|u) (?:los )?${SPOKEN})?${UNIT})|` +
    `\\b(?!cien(?:to)?\\b)${anyOf(HUNDREDS)}(?: ${BELOW_100})?|` +
    `(?<=\\b(?:los|anos) )(?:setenta|ochenta|noventa)\\b|` +
    `(?<=\\basiento (?:(?:a|de|hasta|como|mucho|maximo|menos|unos) )+)(?:setenta|ochenta|noventa)\\b(?: y ${anyOf(UNITS)})?|` +
    `(?<=\\bmil )cien\\b|\\bciento ${BELOW_100}|(?<=\\b(?:scooter|moto|ciclomotor|una) de )cincuenta\\b`,
  'g',
);
/** "Del dos mil diez en adelante". */
const YEAR_IN_WORDS = new RegExp(
  `(?<=\\b(?:del?|desde(?: el)?|ano|a partir del?|posterior al?|anterior al?|entre(?: el)?|hasta el) )(?:dos|2) mil (${anyOf(TEENS)}|${anyOf(UNITS)})(?! ?(?:euros|€|cc))`,
  'g',
);
const toNumber = (words: string) =>
  words
    .split(' ')
    .reduce(
      (sum, word) =>
        sum + (NUMBER_WORDS[word as keyof typeof NUMBER_WORDS] ?? 0),
      0,
    );

/**
 * Todo lo que alguna regla de `normalize` puede cambiar. Casi ningún nombre de moto lo lleva, y así se
 * leen los miles del catálogo sin pasar por ellas. Una regla nueva puede necesitar otra señal aquí.
 */
const CHANGEABLE = new RegExp(
  `[^a-z\\d -]|  |^ | $|mil|cien|nient|metro|eur|000|\\d ?(?:m|k\\b)|\\b${anyOf(NUMBER_WORDS)}`,
);

/**
 * Convierte el texto a minúsculas, sin tildes y con los números en formato de código: "1,60" es
 * 1.60 y "5.000" es 5000.
 */
export function normalize(text: string): string {
  const lower = text.toLowerCase();
  if (!CHANGEABLE.test(lower)) return lower;
  return (
    text
      // Los móviles escriben de esta forma el apóstrofo de "1'60".
      .replace(/[’‘´`′]/g, "'")
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      // Ni los dos puntos ni el punto final forman parte del número: "presupuesto: 4500."
      .replaceAll(':', ' ')
      .replace(/\b([a-z]+cient|quinient)as\b/g, '$1os')
      .replace(
        /\b(dos|tres|cuatro|seis|sete|ocho|nove) cientos\b/g,
        '$1cientos',
      )
      .replace(/\bc\. ?v\b\.?/g, 'cv')
      .replace(/(\d)'(?=\d{3}\b)/g, '$1')
      .replace(/(?<=\d)'(?=\d\d?(?!\d))/g, ',')
      .replace(YEAR_IN_WORDS, (_, words = '') => `${2000 + toNumber(words)}`)
      .replace(
        /(?<=\b(?:del|el|al|ano|(?:posterior|anterior|antes|despues) (?:a|de)) )(?:dos|2) mil\b(?! ?(?:euros|€|cc|\d|(?:cien|dos|tres|cuatro|quini|seis|sete|ocho|nove)[a-z]*t[eo]s?\b))/g,
        '2000',
      )
      .replace(SPOKEN_NUMBER, (words) => `${toNumber(words)}`)
      .replace(/(\d)\.(?!\d)/g, '$1 .')
      // "500 centímetros" es una cilindrada y "165 centímetros", una estatura.
      .replace(
        /\bcentimetros cubicos\b|(?<=\d{3} ?)(?<!(?<!\b(?:motos?|scooters?|motor) de )\b(?:1[3-9]\d|20\d) ?)centimetros\b/g,
        'cc',
      )
      // "1 metro 65 cm".
      .replace(
        /(?<![\d.])\b(1|2|un) ?(?:m|metros?)(?: (?:y|con))? ?(\d\d)(?: ?(?:cm|centimetros)\b|(?! ?[a-z€\d.])|(?= (?!(?:cc|cv|euros|kg|kilos)\b)[a-z]))/g,
        (_, metres, rest) => `${metres === 'un' ? 1 : metres}.${rest} m`,
      )
      // "Dos mil quinientos", "mil doscientos" y "mil euros".
      .replace(
        /\b((?<!\b(?:rocket|triumph|custom de) )2|[3-9]|\d\d+) ?mil ([1-9][05]0)\b(?! ?(?:c[cv]|rpm|vueltas|revoluciones|kms?|kilometros?|€|euros|eur|pavos|\d)\b| ?€)/g,
        '$1$2 euros',
      )
      .replace(/\b(\d+) ?mil (?=[1-9][05]0\b(?! ?c[cv]\b))/g, '$1')
      .replace(/(?<!\d ?)\bmil (?=[1-9][05]0\b|9\d\d\b)/g, '1')
      .replace(/(?<!\d ?)\bmil(?= ?(?:€|euros|cc))/g, '1000')
      .replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2')
      .replace(/\b(\d{1,2})\s(?=000\b|\d{3} ?(?:€|euros?\b))/g, '$1')
      .replace(/\b(\d{1,2}),(\d{3})(?!\d)/g, '$1$2')
      .replace(/(\d),(\d)/g, '$1.$2')
      // "Entre 3 y 4000 euros".
      .replace(
        /\b(entre|de|unos) ([1-9]\d?)( (?:a|(?<=\bentre \d+ )y|o) )(?=([1-9]\d?)000\b)/g,
        (all, link, from, and, to) =>
          Number(from) < Number(to) ? `${link} ${from}000${and}` : all,
      )
      .replace(THOUSANDS_RANGE, (all, from, link, to) =>
        Number(from) < Number(to) ? `${from} mil ${link} ${to} mil` : all,
      )
      .replace(
        /(?<!\bano )(\d+(?:\.\d+)?)(?:\s*mil|(?<!\d{3})k)\b(?! ?(?:€|eur|pavos|k|cc|rpm|vueltas|revoluciones|\d))/g,
        (_, thousands) => `${thousands * 1000} euros`,
      )
      .replace(
        /(\d+(?:\.\d+)?)(?:\s*mil|(?<!\d{3})k)\b/g,
        (_, thousands) => `${thousands * 1000}`,
      )
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** Un giro y el texto por el que se sustituye. */
export type Rewrite = [RegExp, string | ((...match: string[]) => string)];

/** Aplica los cambios de forma sucesiva. Cada uno lee el resultado de los anteriores. */
export const rewrite = (text: string, rules: Rewrite[]) =>
  rules.reduce(
    (rest, [pattern, replacement]) =>
      // `replace` tiene una firma para cada tipo.
      typeof replacement === 'string'
        ? rest.replace(pattern, replacement)
        : rest.replace(pattern, replacement),
    text,
  );

/** Divide el texto en fragmentos de letras o de cifras: "MT-07" y "mt7" dan ["mt", "7"]. */
export function atoms(text: string): string[] {
  const parts = normalize(text).match(/[a-z]+|\d+/g) ?? [];
  return parts.map((part) => part.replace(/^0+(?=\d)/, ''));
}

export function joinList(items: string[], link?: 'ni'): string {
  const last = items.at(-1) ?? '';
  if (items.length < 2) return last;
  const and = link ?? (/^h?i(?!e)/i.test(last) ? 'e' : 'y');
  return `${items.slice(0, -1).join(', ')} ${and} ${last}`;
}
