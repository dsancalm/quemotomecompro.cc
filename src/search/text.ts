/** "De 5 a 7 mil" son 5 mil y 7 mil, pero "125 y 3 mil" son dos datos. */
const THOUSANDS_RANGE =
  /(?<![a-z\d.-])(\d+(?:\.\d+)?) ?(a|y|o|-) ?(\d+) ?(?:mil|k)\b/g;

const NUMBER_WORDS: Record<string, number> = {
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  doce: 12,
  quince: 15,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
  'ciento veinticinco': 125,
  doscientos: 200,
  trescientos: 300,
  cuatrocientos: 400,
  quinientos: 500,
  seiscientos: 600,
  setecientos: 700,
  ochocientos: 800,
  novecientos: 900,
};
/** Los pequeños, solo si son miles: "dos" también es "para dos". */
const NUMBER_WORD = new RegExp(
  `\\b(?:${Object.entries(NUMBER_WORDS)
    .map(([word, value]) => (value > 100 ? word : `${word}(?= mil\\b)`))
    .join('|')}|(?<=(?:los|anos) )(?:setenta|ochenta|noventa))\\b`,
  'g',
);

const TENS_AND_UNITS: Record<string, number> = {
  ...NUMBER_WORDS,
  un: 1,
  uno: 1,
  once: 11,
  veinte: 20,
  veinticinco: 25,
  treinta: 30,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  cien: 100,
  ciento: 100,
};
const WORDS = Object.keys(TENS_AND_UNITS)
  .filter((word) => !word.includes(' '))
  .join('|');
/** "Ciento veinte caballos": con su unidad detrás no pueden ser otra cosa. */
const SPOKEN_NUMBER = new RegExp(
  `(?<!\\b(?:metro|uno)(?: y| con)? )\\b(?:${WORDS})(?: (?:y )?(?:${WORDS}))*(?= (?:caballos|cv|kw|kilos|kg|cc|euros|litros|km|kilometros|anos|mil)\\b)`,
  'g',
);
const toNumber = (words: string) =>
  words.split(' ').reduce((sum, word) => sum + (TENS_AND_UNITS[word] ?? 0), 0);

/** Minúsculas, sin tildes y con los números en formato de código: "1,60" es 1.60 y "5.000" es 5000. */
export function normalize(text: string): string {
  return (
    text
      // Los móviles escriben así el apóstrofo de "1'60".
      .replace(/[’‘´`′]/g, "'")
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      // Ni los dos puntos ni el punto final son parte del número: "presupuesto: 4500."
      .replaceAll(':', ' ')
      .replace(/\bc\. ?v\b\.?/g, 'cv')
      .replace(/(\d)'(?=\d{3}\b)/g, '$1')
      .replace(/(\d)\.(?!\d)/g, '$1 .')
      .replace(SPOKEN_NUMBER, (words) => `${toNumber(words)}`)
      .replace(NUMBER_WORD, (word) => `${NUMBER_WORDS[word]}`)
      // "Dos mil quinientos", "mil doscientos" y "mil euros".
      .replace(/\b(\d+) mil (?=[1-9]00\b(?! ?c))/g, '$1')
      .replace(/(?<!\d ?)\bmil (?=[1-9]00\b)/g, '1')
      .replace(/(?<!\d ?)\bmil(?= ?(?:€|euros))/g, '1000')
      .replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2')
      .replace(/\b(\d{1,2})\s(?=000\b|\d{3} ?(?:€|euros?\b))/g, '$1')
      .replace(/\b(\d{1,2}),(\d{3})(?!\d)/g, '$1$2')
      .replace(/(\d),(\d)/g, '$1.$2')
      // "Entre 3 y 4000 euros".
      .replace(
        /\b(entre|de|unos) ([1-9]\d?)( (?:a|y|o) )(?=[1-9]\d?000\b)/g,
        '$1 $2000$3',
      )
      .replace(THOUSANDS_RANGE, (all, from, link, to) =>
        Number(from) < Number(to) ? `${from} mil ${link} ${to} mil` : all,
      )
      .replace(
        /(?<!\bano )(\d+(?:\.\d+)?)(?:\s*mil|(?<!\d{3})k)\b(?! ?(?:€|eur|pavos|k|cc|rpm|\d))/g,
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

/** Trozos de letras o de cifras: "MT-07" y "mt7" dan ["mt", "7"]. */
export function atoms(text: string): string[] {
  const parts = normalize(text).match(/[a-z]+|\d+/g) ?? [];
  return parts.map((part) => part.replace(/^0+(?=\d)/, ''));
}

export function joinList(items: string[]): string {
  const last = items.at(-1) ?? '';
  if (items.length < 2) return last;
  const and = /^h?i(?!e)/i.test(last) ? 'e' : 'y';
  return `${items.slice(0, -1).join(', ')} ${and} ${last}`;
}
