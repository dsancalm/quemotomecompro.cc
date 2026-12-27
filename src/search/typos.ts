import type { IndexedBike } from '~/catalog/schema';
import { isFiller } from './filler';
import { joinList, normalize } from './text';

/** Palabras de `vocabulary.ts` que también se corrigen. */
const KEYWORDS =
  `asiento autonomia bajo barata barato carretera ciudad consumo custom deportiva electrica
  electrico enduro ligera naked pasajero potente scooter`.split(/\s+/);

/** Matriculaciones mínimas de una palabra para corregir hacia ella: con todas, "tanto" sería una Tango. */
const WELL_KNOWN = 2000;

/** Iguala las letras que suenan igual: "kawasaqui" y "susuky" ya no son erratas. */
const bySound = (word: string) =>
  word
    .replaceAll('qu', 'k')
    .replaceAll('y', 'i')
    .replaceAll('z', 's')
    .replaceAll('v', 'b')
    .replace(/(.)\1/g, '$1');

/** Dos letras cambiadas de sitio: "yahama", "cuidad". */
function isSwapped(written: string, word: string): boolean {
  const moved = [...word].flatMap((letter, i) =>
    letter === written[i] ? [] : [i],
  );
  const [i = 0, j = 0] = moved;
  return (
    moved.length === 2 &&
    written.length === word.length &&
    written[i] === word[j] &&
    written[j] === word[i]
  );
}

/** Suenan igual, tienen dos letras bailadas o cambia, falta o sobra una que no es la primera. */
function isTypo(written: string, word: string): boolean {
  if (written === word) return true;
  // En las cortas, otra letra ya es otra palabra: "vaso" no es "bajo".
  if (Math.min(written.length, word.length) < 5) return false;
  if (written[0] !== word[0]) return false;
  if (isSwapped(written, word)) return true;
  let same = 0;
  while (written[same] === word[same]) same++;
  const [a, b] = [written.slice(same), word.slice(same)];
  return a.slice(1) === b.slice(1) || a.slice(1) === b || a === b.slice(1);
}

interface Words {
  /** Todas las del catálogo, que están bien escritas, y sus matriculaciones. */
  right: Map<string, number>;
  brands: Set<string>;
  /** Las que se pueden corregir y cómo suenan, de la más a la menos conocida. */
  spellings: [word: string, sound: string][];
}

const catalogWords = new WeakMap<IndexedBike[], Words>();

function wordsIn(catalog: IndexedBike[]): Words {
  const cached = catalogWords.get(catalog);
  if (cached) return cached;
  const right = new Map<string, number>();
  for (const { brand, model, registrations = 0 } of catalog) {
    // "V-Strom" se escribe también "vstrom".
    // Y "Gold Wing", todo junto.
    const name = normalize(
      `${brand} ${model} ${model.replaceAll('-', '')} ${model.replaceAll(' ', '')}`,
    );
    for (const word of new Set(name.match(/[a-z]{4,}/g)))
      right.set(word, (right.get(word) ?? 0) + registrations);
  }
  const names = [...right]
    .filter(([, count]) => count >= WELL_KNOWN)
    .sort(([, a], [, b]) => b - a)
    .map(([word]) => word);
  const result: Words = {
    right,
    brands: new Set(
      catalog.flatMap(({ brand }) => normalize(brand).split(/[ -]/)),
    ),
    spellings: [...KEYWORDS, ...names].map((word) => [word, bySound(word)]),
  };
  catalogWords.set(catalog, result);
  return result;
}

/** Corrige las palabras no entendidas que son casi una marca, un modelo o una palabra clave. */
export function fixTypos(
  text: string,
  ignored: string[],
  catalog: IndexedBike[],
): { text: string; notices: string[] } {
  const { right, brands, spellings } = wordsIn(catalog);
  const fixes = new Map<string, string>();
  const unread = new Set(ignored.join(' ').split(' '));
  for (const written of text.match(/\b[a-z]{4,}\b/g) ?? []) {
    if (!unread.has(written)) continue;
    if (right.has(written) || KEYWORDS.includes(written)) continue;
    if (isFiller(written)) continue;
    const heard = bySound(written);
    const fix = spellings.find(
      ([word, sound]) =>
        isTypo(heard, sound) &&
        // Tan corta puede ser otra palabra: "meter" no es una Meteor.
        (written.length > 5 ||
          heard === sound ||
          brands.has(word) ||
          KEYWORDS.includes(word)),
    )?.[0];
    if (fix) fixes.set(written, fix);
  }
  const read = [...fixes].map(([written, fix]) => `«${written}» como «${fix}»`);
  return {
    text: text.replace(/\b[a-z]+\b/g, (word) => fixes.get(word) ?? word),
    notices: read.length ? [`Se ha leído ${joinList(read)}.`] : [],
  };
}
