export interface Range {
  min?: number;
  max?: number;
}

export const MAX =
  'menos de|menor(?:es)? (?:de|a)|como mucho|(?<!velocidad )maxim[oa](?: de)?|max\\.?|hasta|por debajo de|inferior(?:es)? a|(?:no|ni) (?:pase|supere|llegue)n? (?:de|a)?';
export const MIN =
  'mas de|mayor(?:es)? (?:de|a)|minim[oa](?: de)?|min\\.?|al menos|por lo menos|como minimo|por encima de|superior(?:es)? a|desde|a partir de|(?:no|ni) bajen? de';
const AFTER_MAX =
  'como mucho|como maximo|de maximo|maximo|max|o menos|o inferior|para abajo';
const AFTER_MIN =
  'como minimo|de minimo|minimo|min|al menos|por lo menos|o mas|o superior|en adelante|para arriba';

/** En "mínimo 100 cv máximo 200 kg", el "máximo" es de lo que sigue. */
const NOT_NEXT_LIMIT = '\\b(?! ?(?:de )?\\d)';

/** Un número con unidad y el límite que lo acompaña: "no más de 100 cv", "100 cv o más". */
export const limited = (quantity: string) =>
  `(?:\\b(?:no (?:[a-z]+ ){0,3}?)?(?:${MAX}|${MIN}) ?)?${quantity}(?: (?:${AFTER_MAX}|${AFTER_MIN})${NOT_NEXT_LIMIT})?`;

const NUMBER = '(?<![a-z\\d.])(?<value>\\d+(?:\\.\\d+)?)';

/**
 * Lo que puede haber entre la palabra que da sentido a un número y el número. Se
 * devuelve al texto: en "presupuesto para una Honda de 3000" también se pide Honda.
 */
export const GAP =
  '(?<gap>(?:(?!gast|consum|mid[oei]|estatura|presupuesto)[^|\\d,])*?)';

/** En "de 2018 hasta 5000 euros", el primero es un año y no un precio. */
export const YEAR = '(?:199\\d|20(?:0[1-9]|[12]\\d))';

/** "de 600 a 900" es un rango; "125 a 3000 euros" son dos datos distintos. */
const MAX_RANGE_RATIO = 4;

/** Con "de" también son dos datos si van de una cilindrada a un precio. */
const isSizeToPrice = (min: number, max: number) => min < 1000 && max >= 1500;

/** Una negación y hasta tres palabras, sin pasar a otra idea: "no quiero que sea ...". */
const NOT =
  '\\b(?:no|sin|nunca|nada|ni|ningun[oa]?|tampoco|excepto|salvo|odio|(?<!\\b(?:gast|consum|pes)[a-z]* )menos)(?: (?:es|sea|seria|l[ao] (?:quiero|usar[eia]+|voy a usar)) para)?(?: (?!(?:y|e|o|ni|pero|sino|solo|si|para|por|con|mejor|experiencia|(?:gast|consum)[a-z]*)\\b|(?<!\\bno(?: l[ao]s?)? )(?:quiero|busco|necesito|prefiero)\\b)[a-z\\d]+){0,3} ';

/** Va sacando del texto lo que reconoce cada regla, para que ninguna otra lo reinterprete. */
export class Reader {
  constructor(public rest: string) {}

  take(pattern: string): RegExpExecArray | undefined {
    const match = new RegExp(pattern).exec(this.rest);
    if (match) this.cut(match);
    return match ?? undefined;
  }

  private cut({ index, 0: text, groups }: RegExpExecArray) {
    this.rest = `${this.rest.slice(0, index)} | ${groups?.gap ?? ''} | ${this.rest.slice(index + text.length)}`;
  }

  /** Como `take`, pero distingue lo que se pide de lo que se rechaza. */
  takeWish(pattern: string): 'wanted' | 'rejected' | undefined {
    // La regla con la negación es mucho más lenta: solo si aparece lo que podría negar.
    if (!new RegExp(pattern).test(this.rest)) return undefined;
    // "No quiero scooter" y "scooter no".
    if (this.take(`${NOT}(?:${pattern})|(?:${pattern}) no ?(?=[,.;|]|$)`))
      return 'rejected';
    while (this.take(pattern));
    return 'wanted';
  }

  /** Una cantidad con su unidad, aunque sus límites vayan sueltos: "más de 600 cc y menos de 900 cc". */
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

  /** Junta los límites que van sueltos. */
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
      `${before}(?:\\b(?<link>entre|de|desde) (?:los |las )?)?(?!${YEAR} hasta)${NUMBER} ?(?:${unit})? ?(?:(?<=\\bentre [^|]*)y|a|-|hasta|(?<or>o)) ?(?:los |las )?(?<other>\\d+(?:\\.\\d+)?) ?(?:${unit})`,
    ).exec(this.rest);
    if (between?.groups) {
      const { value, other, link, or } = between.groups;
      const [a, b] = [Number(value), Number(other)];
      const [min, max] = [Math.min(a, b), Math.max(a, b)];
      const isRange = link === 'entre' || (link && !isSizeToPrice(min, max));
      if (isRange || max <= min * MAX_RANGE_RATIO) {
        this.cut(between);
        // "300 o 400" son dos cifras aproximadas, no los extremos de un rango.
        return or
          ? { ...exact(min), max: exact(max).max ?? max }
          : { min, max };
      }
    }
    const single = this.take(
      `${before}(?:(?<![a-z-])(?:(?<max>${MAX})|(?<min>${MIN})) ?(?:los |las |unos )?)?${NUMBER} ?(?:${unit})(?: ?(?:(?<afterMax>${AFTER_MAX})|(?<afterMin>${AFTER_MIN}))${NOT_NEXT_LIMIT})?`,
    );
    if (!single?.groups) return undefined;
    const { max, min, afterMax, afterMin } = single.groups;
    const value = Number(single.groups.value);
    if (max || afterMax) return { max: value };
    if (min || afterMin) return { min: value };
    return exact(value);
  }

  private nextYears(): Range | undefined {
    const decade = this.take(
      '\\b(?:anos |los )+(?:19)?([789]0|2000)\\b|\\bnoventer[oa]s?\\b',
    );
    if (decade)
      return decade[1] === '2000'
        ? { min: 2000, max: 2009 }
        : {
            min: 1900 + Number(decade[1] ?? 90),
            max: 1909 + Number(decade[1] ?? 90),
          };
    const short = this.take("\\bdel (?:ano )?'?(9\\d)(?![\\d.])");
    if (short) {
      const year = 1900 + Number(short[1]);
      return { min: year, max: year };
    }

    const year = '((?:19|20)\\d\\d)(?!\\d)';
    const between = this.take(
      `(?<![a-z\\d.])${year} ?(?:y|o|a|-|al|hasta(?: el)?) ?${year}`,
    );
    if (between) {
      const [a, b] = [Number(between[1]), Number(between[2])];
      return { min: Math.min(a, b), max: Math.max(a, b) };
    }
    const single = this.take(
      `(?:\\b(?:(antes de|anterior(?:es)? a)|(despues de|posterior(?:es)? a)|(${MAX})|(${MIN})) ?(?:el |la |ano |l )*)?(?<![a-z\\d.])${year}(?: (?:(${AFTER_MAX}|o anterior(?:es)?)|(o mas (?:nuev|modern)[ao]s?|${AFTER_MIN}|o posterior(?:es)?))\\b)?`,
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
