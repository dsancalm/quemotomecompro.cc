type Quantity = 'length' | 'volume' | 'torque' | 'mass' | 'consumption';

/** Conversión de cada unidad de la plantilla Convert a mm, l, Nm, kg o l/100 km. */
const UNITS: Record<Quantity, Record<string, (value: number) => number>> = {
  length: {
    mm: (v) => v,
    cm: (v) => v * 10,
    m: (v) => v * 1000,
    in: (v) => v * 25.4,
  },
  volume: {
    l: (v) => v,
    litre: (v) => v,
    litres: (v) => v,
    liters: (v) => v,
    usgal: (v) => v * 3.785,
    impgal: (v) => v * 4.546,
  },
  torque: {
    nm: (v) => v,
    lbft: (v) => v * 1.3558,
    ftlb: (v) => v * 1.3558,
    kgm: (v) => v * 9.80665,
    kgfm: (v) => v * 9.80665,
  },
  mass: { kg: (v) => v, lb: (v) => v * 0.45359, lbs: (v) => v * 0.45359 },
  consumption: {
    'l/100km': (v) => v,
    mpgus: (v) => 235.215 / v,
    mpgimp: (v) => 282.481 / v,
    'km/l': (v) => 100 / v,
  },
};

/** Medidas distintas en la misma casilla son versiones distintas: no se elige una. */
const MAX_SPREAD = 1.03;

const RANGE = /^(-|–|to|and|or|\/|,|x|×|\+\/-|by)$/;

function templateQuantities(text: string): [number, string][] {
  return [
    ...text.matchAll(
      /\{\{\s*(?:convert|cvt|convertir|unité|unidad)\s*\|([^{}]*)\}\}/gi,
    ),
  ].flatMap(([, body = '']) => {
    const args = body.split('|').map((arg) => arg.trim());
    const unit = args.find(
      (arg) => Number.isNaN(Number(arg)) && !RANGE.test(arg),
    );
    const end = args.indexOf(unit ?? '');
    return args
      .slice(0, end)
      .filter((arg) => arg && !RANGE.test(arg))
      .map((arg): [number, string] => [Number(arg), unit ?? '']);
  });
}

function plainQuantities(text: string): [number, string][] {
  const plain = text.replace(/\{\{[^{}]*\}\}/g, ' ');
  return [
    ...plain.matchAll(
      /(\d+(?:\.\d+)?)(?:\s|&nbsp;)*(l\/100(?:\s|&nbsp;)*km|km\/l|[a-z]+(?:[·.\-⋅・･ ][a-z]+)?)/gi,
    ),
  ].map(([, value, unit = '']) => [Number(value), unit]);
}

/** Las fichas en alemán y francés dan el número solo, en la unidad de la casilla. */
const DEFAULT_UNIT: Partial<Record<Quantity, string>> = {
  length: 'mm',
  volume: 'l',
  mass: 'kg',
};

function bareQuantities(text: string, quantity: Quantity): [number, string][] {
  const unit = DEFAULT_UNIT[quantity];
  const values = plainText(text).match(/\d+(?:\.\d+)?/g) ?? [];
  if (!unit || /[a-z]/i.test(plainText(text))) return [];
  // La Wikipedia alemana da la altura del asiento en centímetros.
  return values
    .map(Number)
    .map((value) => [
      value,
      quantity === 'length' && value < 200 ? 'cm' : unit,
    ]);
}

/** «1,254» y «1.254» son miles; «124,9», decimales. */
export const withPoint = (text: string) =>
  text
    .replace(/\b([1-9]\d{0,2})[.,](\d{3})(?![\d])/g, '$1$2')
    .replace(/(\d),(\d)/g, '$1.$2');

export function measure(raw: string, quantity: Quantity): number | undefined {
  const text = withPoint(raw);
  const units = UNITS[quantity];
  const convert = ([value, unit]: [number, string]) => {
    const key = unit.toLowerCase().replace(/&nbsp;|[\s·.\-⋅・･]/g, '');
    const toBase =
      units[key] ?? units[key.replace(/(claimed|dry|wet|at).*$/, '')];
    return toBase && value > 0 ? [toBase(value)] : [];
  };
  const templates = templateQuantities(text).flatMap(convert);
  const plain = plainQuantities(text).flatMap(convert).slice(0, 1);
  const values =
    [templates, plain].find(({ length }) => length) ??
    bareQuantities(text, quantity).flatMap(convert);
  if (!values.length || Math.max(...values) > Math.min(...values) * MAX_SPREAD)
    return undefined;
  return values[0];
}

const COMMENTS = /<!--[\s\S]*?-->|<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/gi;

/** Fichas de moto de un artículo, como pares de nombre y valor en wikitexto. */
export function infoboxes(wikitext: string): Map<string, string>[] {
  const text = wikitext.replace(COMMENTS, '');
  const starts = text.matchAll(
    /\{\{\s*(infobox[ _](motorcycle|motorrad|motocyclette|オートバイのスペック表)|ficha de motocicleta)/gi,
  );
  return [...starts].map(({ index }) => parseTemplate(text, index));
}

/** Los `|` de plantillas y enlaces anidados no separan parámetros. */
function parseTemplate(text: string, start: number): Map<string, string> {
  const params: string[] = [];
  let param = '';
  let depth = 0;
  let i = start;
  do {
    const pair = text.slice(i, i + 2);
    const opens = pair === '{{' || pair === '[[';
    const closes = pair === '}}' || pair === ']]';
    if (opens) depth++;
    if (closes) depth--;
    if (text[i] === '|' && depth === 1) {
      params.push(param);
      param = '';
      i++;
    } else {
      const token = opens || closes ? pair : text[i];
      param += token;
      i += token?.length ?? 1;
    }
  } while (depth > 0 && i < text.length);
  params.push(param.replace(/\}\}$/, ''));
  return new Map(
    params.slice(1).flatMap((param) => {
      const [name = '', ...value] = param.split('=');
      const content = value.join('=').trim();
      return content ? [[name.trim().toLowerCase(), content] as const] : [];
    }),
  );
}

/** Texto visible de un enlace o una plantilla sencilla. */
export function plainText(wikitext: string): string {
  return wikitext
    .replace(/\[\[(?:[^[\]|]*\|)?([^[\]|]*)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
