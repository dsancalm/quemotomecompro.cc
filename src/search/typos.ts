import type { IndexedBike } from '~/catalog/schema';
import { isFiller } from './filler';
import { brandsIn } from './names';
import { joinList, normalize } from './text';

/** Palabras de `vocabulary.ts` que también se corrigen. */
const KEYWORDS =
  `asiento autonomia autovia bajo barata barato caballos carretera cilindrada cilindros ciudad consumo
  custom deportiva electrica electrico empezar enduro facil kilos ligera naked noventa nueva pasajero
  potente principiante principiantes scooter trabajo trail viajar viaje`.split(
    /\s+/,
  );

/** Palabras bien escritas que solo se diferencian en una letra de otra que se corrige. */
const RIGHT =
  `acento acierto bajar llamaba llamada llamara nieva nuera nueve trabaja trabaje traia trasera trasero
  trazar vendi vieja viejas`.split(/\s+/);

/**
 * Matriculaciones mínimas para corregir hacia una palabra. Sin este mínimo, "tanto" se convertiría
 * en Tango.
 */
const WELL_KNOWN = 2000;

/** Iguala las letras que suenan igual, de forma que "kawasaqui" y "susuky" ya no son erratas. */
const bySound = (word: string) =>
  word
    .replaceAll('qu', 'k')
    .replace(/ll(?=[aeiou])/g, 'y')
    .replaceAll('y', 'i')
    .replaceAll('z', 's')
    .replaceAll('v', 'b')
    // Al principio de la palabra se mantiene, para no confundir las que empiezan por «c» y por «s».
    .replace(/\Bc(?=[ei])/g, 's')
    .replace(/(.)\1/g, '$1');

/** Dos letras intercambiadas: "yahama", "cuidad". */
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

/**
 * Las palabras suenan igual, tienen dos letras intercambiadas o se diferencian en una letra que no
 * es la primera.
 */
function isTypo(written: string, word: string): boolean {
  if (written === word) return true;
  // En las palabras cortas, una letra distinta ya forma otra palabra: "vaso" no es "bajo".
  if (Math.min(written.length, word.length) < 5) return false;
  if (written[0] !== word[0]) return false;
  if (isSwapped(written, word)) return true;
  let same = 0;
  while (written[same] === word[same]) same++;
  const [a, b] = [written.slice(same), word.slice(same)];
  return a.slice(1) === b.slice(1) || a.slice(1) === b || a === b.slice(1);
}

interface Words {
  /** Todas las palabras del catálogo, que están bien escritas, con sus matriculaciones. */
  right: Map<string, number>;
  brands: Set<string>;
  /** Palabras que se pueden corregir y cómo suenan, de la más a la menos conocida. */
  spellings: [word: string, sound: string][];
}

const catalogWords = new WeakMap<IndexedBike[], Words>();

function wordsIn(catalog: IndexedBike[]): Words {
  const cached = catalogWords.get(catalog);
  if (cached) return cached;
  const right = new Map<string, number>();
  for (const { brand, model, registrations = 0 } of catalog) {
    // "V-Strom" también se escribe "vstrom".
    // "Gold Wing" también se escribe en una sola palabra.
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
      brandsIn(catalog).flatMap((brand) => normalize(brand).split(/[ -]/)),
    ),
    spellings: [...KEYWORDS, ...names].map((word) => [word, bySound(word)]),
  };
  catalogWords.set(catalog, result);
  return result;
}

/**
 * Corrige las palabras no reconocidas que casi coinciden con una marca, un modelo o una palabra
 * clave.
 */
export function fixTypos(
  text: string,
  ignored: string[],
  catalog: IndexedBike[],
): { text: string; notices: string[] } {
  const unread = new Set(ignored.join(' ').split(' '));
  const doubtful = (text.match(/\b[a-z]{4,}\b/g) ?? []).filter(
    (word) =>
      unread.has(word) &&
      !KEYWORDS.includes(word) &&
      !RIGHT.includes(word) &&
      !isFiller(word),
  );
  // Reunir las palabras del catálogo es costoso, y casi todas las búsquedas están bien escritas.
  if (!doubtful.length) return { text, notices: [] };
  const { right, brands, spellings } = wordsIn(catalog);
  const fixes = new Map<string, string>();
  for (const written of doubtful) {
    if (right.has(written)) continue;
    const heard = bySound(written);
    const fix = spellings.find(
      ([word, sound]) =>
        isTypo(heard, sound) &&
        // Una palabra tan corta puede ser otra: "meter" no es una Meteor.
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
