export interface Range {
  min?: number;
  max?: number;
  /** "Más de 100" y "menos de 100" excluyen el propio 100. */
  isAbove?: true;
  isBelow?: true;
  /** Los extremos proceden de una cifra aproximada. */
  isRough?: true;
}

export const MAX =
  'menos de|como mucho|(?<!velocidad )maxim[oa](?: de)?|max\\.?|hasta';
export const MIN =
  'mas de|minim[oa](?: de)?|min\\.?|al menos|por lo menos|como minimo|desde|a partir de';
/** En "mínimo 100 cv máximo 200 kg", el "máximo" corresponde a la cifra siguiente. */
const NOT_NEXT_LIMIT = '\\b(?! ?(?:de )?\\d)';
const AFTER_MAX = `(?:como mucho|como maximo|de maximo|maximo|max)${NOT_NEXT_LIMIT}|(?:o menos|o inferior)\\b`;
const AFTER_MIN = `(?:como minimo|de minimo|minimo|min|al menos|por lo menos)${NOT_NEXT_LIMIT}|(?:o mas|o superior|en adelante)\\b`;

/** Un número con unidad y el límite que lo acompaña: "no más de 100 cv", "100 cv o más". */
export const limited = (quantity: string) =>
  `(?:\\b(?:${MAX}|${MIN}) ?)?${quantity}(?: (?:${AFTER_MAX}|${AFTER_MIN}))?`;

const NUMBER = '(?<![a-z\\d.])(?<value>\\d+(?:\\.\\d+)?)';

/**
 * Texto que se admite entre un número y la palabra que le da sentido. Se devuelve al
 * texto, porque en "presupuesto para una Honda de 3000" también se pide una Honda.
 */
export const GAP =
  '(?<gap>(?:(?!gast|consum|mid[oei]|estatura|presupuesto|asiento|sillin|deposito|autonomia|velocidad|potencia|cilindrada)[^|\\d,])*?)';

/** En "de 2018 hasta 5000 euros", el primer número es un año y no un precio. */
export const YEAR = '(?:19[5-9]\\d|20(?:0[1-9]|[12]\\d))';

/** "de 600 a 900" es un rango, mientras que "125 a 3000 euros" contiene dos datos distintos. */
const MAX_RANGE_RATIO = 4;

/** Con "de" también son dos datos si van de una cilindrada a un precio. */
const isSizeToPrice = (min: number, max: number) => min < 1000 && max >= 1500;

/** Una negación y hasta cinco palabras, sin pasar a otra idea: "no quiero que sea ...". */
const NOT =
  '(?:\\b(?:no|sin|nunca|nada|ni|ningun[oa]?|salvo)(?:(?: (?:es|sea|seria|va a ser|l[ao] (?:quiero|us(?:o|ar[eia]+)|voy a usar)))? para|(?: (?:voy|ire|conduzco))? por)?(?: (?!(?:y|e|o|ni|no|pero|sino|solo|si|para|por|con|mejor|experiencia|muy|tan|pese|(?:gast|consum)[a-z]*)\\b|(?<!\\b(?:gustan?|convencen?|van?) )mucho\\b|(?<!\\bno(?: l[ao]s?)? )(?:quiero|busco|necesito|prefiero)\\b)[a-z\\d]+){0,5} |(?<!\\b(?:al|lo|cuanto|como|que) )\\bmenos (?:(?:motos?|marcas?|las?|los|el|una?) )*)';

const UNLIKED =
  'me (?:gustan?|convencen?|interesan?|van?|molan?|valen?|sirven?)';

/** Reconoce "La Z800 no" y "Kawasaki no me gusta". */
export const REJECTED_AFTER = `(?:mejor )?no(?:(?: ${UNLIKED}| (?:l[ao]s? )?(?:quiero|busco))? ?(?=[,.;|]|$|(?:y|pero|asi que|porque|que (?:me|son|es|salen?|se))\\b)| ${UNLIKED} (?=(?:quiero|busco|prefiero)\\b))`;

/** Indica si el texto anterior al nombre de una moto expresa que no se quiere. */
export const isRejected = (before: string) =>
  /\b(?:no(?: (?:quiero(?: ver)?|busco|sea|es|puede ser|me (?:gustan?|convencen?|interesan?|van?|molan?|valen?|sirven?)))?|ni|ningun[oa]?|(?<!\b(?:(?:gast|consum|pes|corr|cuest|val)[a-z]*|al|lo|cuanto|como) )menos|salvo)(?: (?:que|sea|nada|ni|una?|las?))*$/.test(
    before,
  );

export const isRejectedAfter = (after: string) =>
  new RegExp(`^${REJECTED_AFTER}`).test(after);

/** Marca en el texto el lugar en el que se ha leído un rechazo. */
export const REJECTION = '¬';

/** Texto sin significado propio que se admite entre un "no" y lo que niega. */
const EMPTY =
  /^(?:que|quier[oa]|busco|necesito|es|sean?|ser|la|las|los|el|una?|de|del|me|se|gustan?|convencen?|interesan?|teng[ao]|nada|ni|motos?|marcas?|algo|a|y|o|muy)$/;

const NEGATION =
  /\b(?:no|ni|sin|nunca|nada|tampoco|ningun[oa]?|salvo)\b(?: (?:quiero|busco)\b)?((?: (?!(?:y|pero|busco|quiero|aunque|porque|solo|sino|para|con)\b)[a-z\d]+)*) *([|]?)(¬?)/g;

/** Extrae del texto lo que reconoce cada regla, para que ninguna otra lo interprete de nuevo. */
export class Reader {
  private readonly written: string;

  constructor(public rest: string) {
    this.written = rest;
  }

  take(pattern: string, mark = ''): RegExpExecArray | undefined {
    const match = new RegExp(pattern).exec(this.rest);
    if (match) this.cut(match, mark);
    return match ?? undefined;
  }

  private cut({ index, 0: text, groups }: RegExpExecArray, mark = '') {
    this.rest = `${this.rest.slice(0, index)} |${mark} ${groups?.gap ?? ''} | ${this.rest.slice(index + text.length)}`;
  }

  /**
   * Negaciones que no ha entendido ninguna regla, junto con el texto que las sigue. Si ese
   * texto se ha leído, se ha interpretado al revés.
   */
  doubts(): string[] {
    return [...this.rest.matchAll(NEGATION)].flatMap(
      ([text, words = '', isRead, isRejected]) => {
        const isEmpty = words
          .trim()
          .split(' ')
          .every((word) => !word || EMPTY.test(word));
        if (isRejected || (isEmpty && !isRead)) return [];
        const refused = text.replace(/ *[|]$/, '');
        const written = this.written.slice(this.written.lastIndexOf(refused));
        // "No quiero un tanque de 250 kilos" ya se ha convertido en "hasta 250 kilos".
        if (
          isRead &&
          /^ *(?:hasta|desde)\b/.test(written.slice(refused.length))
        )
          return [];
        return (
          written.match(/^(?:(?! (?:y|pero)\b)[^,.;|])*/)?.[0].trim() ?? []
        );
      },
    );
  }

  /** Extrae lo que se rechaza: "no quiero scooter" y "scooter no". */
  takeRejected(pattern: string): RegExpExecArray | undefined {
    // La regla con la negación es mucho más lenta, por lo que solo se ejecuta si aparece el texto
    // que podría negar.
    if (!new RegExp(pattern).test(this.rest)) return undefined;
    return this.take(
      `${NOT}(?:${pattern})|(?:${pattern}) ${REJECTED_AFTER}`,
      REJECTION,
    );
  }

  /** Funciona como `take`, pero distingue lo que se pide de lo que se rechaza. */
  takeWish(pattern: string): 'wanted' | 'rejected' | undefined {
    if (this.takeRejected(pattern)) return 'rejected';
    return this.takeAll(pattern) ? 'wanted' : undefined;
  }

  /** Extrae todas las apariciones e indica si había alguna. */
  takeAll(pattern: string, mark = ''): boolean {
    const isFound = this.take(pattern, mark) !== undefined;
    while (this.take(pattern, mark));
    return isFound;
  }

  /**
   * Una cantidad con su unidad, aunque los límites aparezcan separados: "más de 600 cc y menos de
   * 900 cc".
   */
  quantity(
    unit: string,
    exact: (value: number) => Range,
    before = '',
  ): Range | undefined {
    return this.merge(() => this.nextQuantity(unit, exact, before));
  }

  /** Un año o un periodo: "de 2015", "desde 2010", "de los 90". */
  years(): Range | undefined {
    return this.merge(() => this.nextYears());
  }

  /** Une los límites que aparecen separados. */
  private merge(read: () => Range | undefined): Range | undefined {
    let range = read();
    while (range && (range.min === undefined || range.max === undefined)) {
      const next = read();
      if (!next) break;
      const merged = { ...next, ...range };
      if ((merged.min ?? 0) <= (merged.max ?? Number.POSITIVE_INFINITY))
        range = merged;
    }
    return range;
  }

  private nextQuantity(
    unit: string,
    exact: (value: number) => Range,
    before: string,
  ): Range | undefined {
    const between = new RegExp(
      `${before}(?:\\b(?<link>entre|de|desde) (?:los |las )?)?(?!${YEAR} (?:hasta|a|y) )${NUMBER} ?(?:${unit})? ?(?:(?<=\\bentre [^|]*)y|a|-|hasta|(?<or>o)) ?(?:los |las |una? )?(?<other>\\d+(?:\\.\\d+)?) ?(?:${unit})`,
    ).exec(this.rest);
    if (between?.groups) {
      const { value, other, link, or } = between.groups;
      const [a, b] = [Number(value), Number(other)];
      const [min, max] = [Math.min(a, b), Math.max(a, b)];
      const isRange = link === 'entre' || (link && !isSizeToPrice(min, max));
      if (isRange || max <= min * MAX_RANGE_RATIO) {
        this.cut(between);
        if (!or) return { min, max };
        // "300 o 400" son dos cifras aproximadas y no los extremos de un rango.
        const { max: highest } = exact(max);
        return { ...exact(min), ...(highest && { max: highest }) };
      }
    }
    const single = this.take(
      `${before}(?:(?<![a-z-])(?:(?<max>${MAX})|(?<min>${MIN})) ?(?:los |las |unos )?)?${NUMBER} ?(?:${unit})(?: ?(?:(?<afterMax>${AFTER_MAX})|(?<afterMin>${AFTER_MIN})))?`,
    );
    if (!single?.groups) return undefined;
    const { max, min, afterMax, afterMin } = single.groups;
    const value = Number(single.groups.value);
    if (max || afterMax)
      return { max: value, ...(max === 'menos de' && { isBelow: true }) };
    if (min || afterMin)
      return { min: value, ...(min === 'mas de' && { isAbove: true }) };
    return exact(value);
  }

  private nextYears(): Range | undefined {
    const decade = this.take(
      '\\b(?:anos |los )+(?:19)?([789]0|2000(?! ?(?:a|y|al|-|hasta) (?:el )?20\\d\\d)|(?<=anos (?:19)?)[1-6]0)\\b|\\bnoventer[oa]s?\\b',
    );
    if (decade)
      return decade[1] === '2000'
        ? { min: 2000, max: 2009 }
        : {
            min: 1900 + Number(decade[1] ?? 90),
            max: 1909 + Number(decade[1] ?? 90),
          };
    const year = '((?:19|20)\\d\\d)(?!\\d)';
    const between = this.take(
      `(?<![a-z\\d.])${year} ?(?:y|o|a|-|al|hasta)(?: (?:el|al|del?))?(?: ano)? ?${year}`,
    );
    if (between) {
      const [a, b] = [Number(between[1]), Number(between[2])];
      return { min: Math.min(a, b), max: Math.max(a, b) };
    }
    const single = this.take(
      `(?:\\b(?:(antes de|anterior(?:es)? a)|(despues de|posterior(?:es)? a)|(${MAX})|(${MIN})) ?(?:del? |el |la |ano |l )*)?(?<![a-z\\d.])(?!(?<!\\b(?:ano|del|antes de|anterior(?:es)? a) )19(?:00|23))${year}(?: (?:(${AFTER_MAX}|o anterior(?:es)?)|(o mas (?:nuev|modern)[ao]s?|${AFTER_MIN}|o posterior(?:es)?))\\b)?`,
    );
    if (!single) return undefined;
    const value = Number(single[5]);
    if (single[1]) return { max: value - 1 };
    if (single[2]) return { min: value + 1 };
    if (single[3] || single[6]) return { max: value };
    if (single[4] || single[7]) return { min: value };
    return { min: value, max: value };
  }
}
