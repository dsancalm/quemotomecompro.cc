import type { IndexedBike } from '~/catalog/schema';
import { CATEGORY_NAMES } from '~/catalog/specs';
import type { Request } from './interpret';
import { brandPattern, findBrands } from './names';
import { explainDoubts, explainLimits } from './recommend';
import { joinList, normalize } from './text';
import { CATEGORY_WORDS } from './vocabulary';

/**
 * Texto que no describe la moto que se busca: la moto anterior, edades, trayectos o el peso de
 * quien conduce.
 */
const ABOUT_SOMETHING_ELSE = [
  // "Mido 1'60", "1 metro 65" y "soy de 1,70 y 75 kg".
  /\b[12] ?(?:\.|'|m|metros?|con)? ?(?:y )?\d\d\b(?! ?(?:cc|cv|€))(?:[ ,]*(?:y )?(?:peso )?\d+ ?(?:kg|kilos))?/g,
  /\btengo \d\d(?= *[,;])|\b(?:a|por) (?:mis|los) [3-8]\d(?= *(?:$|[,.;|]))/g,
  /\bex de\b[^,.;|]*|\b\d\d (?:palos|tacos|primaveras|castanas)\b/g,
  /\b(?:peso|pesa|aguante) \d+|\b\d+ ?(?:kg|kilos) de (?:piloto|peso mio)\b/g,
  /\b(?:carnet|saque|a-?[12]? desde)\b[^,.;|]*\b(?:19|20)\d\d\b|\b(?:[amn]|nacional) ?-?\d+\b(?! ?(?:cc|cv|€))/g,
  /\b(?:tengo|tenia|tuve|vengo de|vend[io]|dejar|abandonar|cambio de|cambiar|llevo|llevaba|he (?:tenido|llevado)|antes|pensaba en|jubilar|mi)\b(?! (?:de )?\d| (?:[a-z]+ )?\d+ ?cc| [a-z]+ \d{3}\b)[^,.;|]*?(?=[,.;|]| (?:y|pero|ahora|por|a) |$)/g,
  /\b(?:paso )?de (?:una? )?(?:scooter|naked|custom|trail|deportiva) a (?=[a-z])/g,
  /\bla (?:[a-z-]+ ){1,2}\d+ (?:ya )?(?:se )?me (?!gusta|encanta)[a-z]+\b/g,
  // El año de la moto de referencia determina su generación.
  /\b(?:que|como|parecid[oa]s? a) (?:la|una?) [^,.;|]*? del? (?:19|20)\d\d\b/g,
  /\b(?:estilo|tipo|rollo|como|ruta|cumple|cumplo|cumplir|tiene|peso) (?:una? )?(?:\d+|[a-z]+)\b/g,
  /\b\d+(?:\.\d+)? ?(?:anos|km|kms|kilometros|rpm|vueltas|revoluciones|pulgadas|personas|cilindros|tiempos|ruedas|meses|dias|semanas|veces|horas|minutos|marchas|cumpleanos|%)(?![a-z])/g,
  /\b\d+ y pico\b|\b\d+ ?[/x] ?\d+\b|\b0 ?(?:a|-) ?100\b/g,
  /\b[1-9]0 (?:carretera|asfalto|ciudad|campo|autopista|autovia|pista|tierra|monte)s?\b|\b50 50\b/g,
];

const NEGATION =
  /\b(?:no|ni|sin|nada|nunca|tampoco|ningun[oa]?|salvo|excepto|evitar(?! (?:los |el |tanto )?(?:atasco|trafico))|huyo|paso de)\b/;
/** Con estas palabras, un "no" puede significar lo contrario. */
const TOLERANCE =
  /\b(?:importa|importaria|molesta|igual|disgusta|desagrada|descarto|problema|aunque|tampoco|excepto|salvo)\b/;
/** Expresiones con "no" o "sin" que no rechazan nada: "no sé", "no me importa", "sin prisa". */
const EMPTY_NEGATION =
  /\b(?:no se nada|no me (?:dan? miedo|asustan?|imponen?|acojonan?|preocupan?|importa que no)|no (?:quiero|busco|me gusta)(?: [a-z]+){0,3} que no sean?|no (?:lo )?(?:se|tengo|estoy|soy|llego|importa|me (?:importa|decido)|hace falta|necesito|obstante)|no (?:encuentro|hay|teneis|conozco|esta|(?:me )?(?:estaria|vendria|iria))|nunca he|no entiendo|sin (?:ir ahogad[ao]s?|dud[a-z]*|pensarlo|lugar|descartar|limitar|prisas?|pasajero|paquete|acompanante|importar[a-z]*|problemas?|montar|coger|repostar|parar)|que no (?:monto|cojo)|no es (?:(?:un )?problema|(?:algo )?(?:imprescindible|obligatorio|necesario|indispensable|fundamental|excluyente))|sin limites?|(?:sin|nada de|no sea) carenad[ao]s?|nada mas|no sea (?:muy )?lenta|(?:quiero|busco) [a-z ]*que no corra|ni idea|cuando no|si no|o no|por que no)\b/g;
/** Criterios que pueden resultar de un "no": "que no pese mucho" se convierte en "ligera". */
const LIMITS =
  /\b(?:no|hasta|desde|menos|mas de|a \d+|ligera|autonomia|baj[oa]|tranquila|facil|contenido|cilindrada media|cilindros? o|solo|anos)\b/;

/** "1,60", "160" y "1.6" son la misma cifra escrita de formas distintas. */
const digitsOf = (number: string) =>
  number.replace(/\D/g, '').replace(/^0+|0+$/g, '');

function isNumberTold(number: string, told: string): boolean {
  const value = Number(number);
  const numbers = told.match(/\d+(?:\.\d+)?/g) ?? [];
  const ranges = [...told.matchAll(/(\d+(?:\.\d+)?)(?: a |-)(\d+(?:\.\d+)?)/g)];
  // "Del 98" figura en el criterio como 1998, y "antes de 2000", como "hasta 1999".
  return [value, 1900 + value].some(
    (year) =>
      numbers.some((other) => Math.abs(Number(other) - year) <= 1) ||
      numbers.some((other) => digitsOf(other) === digitsOf(number)) ||
      ranges.some(([, min, max]) => Number(min) <= year && year <= Number(max)),
  );
}

/**
 * Última comprobación. El texto que se ha escrito y que no aparece en los criterios ni en
 * los avisos se ha perdido durante la interpretación, y se debe indicar.
 */
export function findUnused(
  written: string,
  request: Request,
  labels: string[],
  catalog: IndexedBike[],
): string[] {
  const text = ABOUT_SOMETHING_ELSE.reduce(
    (rest, pattern) => rest.replace(pattern, ' | '),
    written,
  );
  const told = normalize(
    [
      ...labels,
      ...explainDoubts(request),
      ...explainLimits(request),
      request.name,
      request.misfit,
    ].join(' ; '),
  );
  const squashed = told.replace(/[ -]/g, '');
  const numbers = (text.match(/(?<![a-z\d.])\d+(?:\.\d+)?/g) ?? []).filter(
    (number) =>
      Number(number) >= 10 &&
      !isNumberTold(number, told) &&
      // La cifra de "Deauville 700", si ya se ha mostrado el nombre.
      !(told.match(/«[^»]+(?=»)/g) ?? []).some((name) =>
        text.includes(`${name.slice(1)} ${number}`),
      ) &&
      // Los 35 kW o 48 CV del A2, y la cilindrada a la que equivale una eléctrica.
      !(/^(?:35|4[78])$/.test(number) && told.includes('a2')) &&
      !told.includes('equivale'),
  );
  const brands = findBrands(text, catalog).filter(
    (brand) =>
      !told.includes(normalize(brand)) &&
      // "Que no sea la Yamaha MT-07" se muestra con el modelo.
      !text
        .split(new RegExp(brandPattern(brand)))
        .slice(1)
        .some((rest) => {
          const [next = ''] = /[a-z\d-]+/.exec(rest) ?? [];
          return (
            /\d|^.{5}/.test(next) && squashed.includes(next.replaceAll('-', ''))
          );
        }),
  );
  // "Sport touring" no pide además una touring, porque cada tipo se elimina del texto al leerlo.
  let unread = text;
  const types = CATEGORY_WORDS.flatMap(([category, words]) => {
    const name = normalize(CATEGORY_NAMES[category]).replace(/a$/, '');
    const [word] = new RegExp(`\\b(?:${words})\\b`).exec(unread) ?? [];
    if (word) unread = unread.replaceAll(word, ' | ');
    const isTold =
      told.includes(name) ||
      told.includes(word ?? '') ||
      // "Naked retro" es una clásica.
      (category === 'naked' && told.includes('clasic'));
    return word && !isTold ? [word] : [];
  });
  const lost = [...numbers, ...brands, ...types];
  // En "Vespa Primavera o Lambretta" se cita un modelo, por lo que las demás marcas no se tienen en
  // cuenta.
  const several = labels.find((label) => /^Marca: .* o /.test(label));
  const model = labels.find((label) => label.startsWith('Modelo:'));
  const excluded = labels.filter((label) => /^(?:Que no sea|No:)/.test(label));
  const isRefusal = NEGATION.test(text.replace(EMPTY_NEGATION, ' '));
  return [
    ...(excluded.length && TOLERANCE.test(written)
      ? [
          `Lo que no quieres se ha entendido así: ${joinList(excluded.map((label) => `«${label}»`))}. Si querías decir otra cosa, escríbelo de otra forma.`,
        ]
      : []),
    ...(lost.length
      ? [
          `No se ha tenido en cuenta ${joinList(lost.map((word) => `«${word}»`))} de tu frase. Comprueba que los resultados te sirven.`,
        ]
      : []),
    ...(several && model
      ? [
          `Solo se ha buscado el ${model.replace('Modelo:', 'modelo')}. Para ver también otras marcas, haz otra búsqueda.`,
        ]
      : []),
    ...(isRefusal && !LIMITS.test(told)
      ? [
          'Tu frase incluye un «no», pero no se ha descartado ninguna moto por él. Comprueba que los resultados lo respetan.',
        ]
      : []),
  ];
}

/** Límites que descartan motos con una cifra o un carnet que no se han escrito. */
export function explainUntold(
  written: string,
  { criteria }: Request,
): string[] {
  const untold = criteria.filter(({ label, required, isVague, note }) => {
    // El carnet de coche ya lleva su propia nota, y al pedir una de 125 se espera una de 124.
    if (!required || note || (!isVague && label.startsWith('Cilindrada: ')))
      return false;
    const [, licence] = /^Carnet A(\w)/.exec(label) ?? [];
    if (licence)
      return !new RegExp(`\\ba[- ]?${licence}\\b`, 'i').test(written);
    // "Que no sea «z900»" repite el nombre, y el consumo es siempre a los 100 km.
    const numbers =
      normalize(label.replace(/«.*?»|\/100/g, '')).match(
        /(?<![a-z\d.])\d+(?:\.\d+)?/g,
      ) ?? [];
    const isTold = (number: string) => isNumberTold(number, written);
    // "De los 90" y "los 2000" ya indican la década entera.
    const [, start = '', decade = ''] =
      /Años: ((?:19|20)(\d0))–\d{3}9/.exec(label) ?? [];
    const isDecadeTold = Boolean(start) && [start, decade].some(isTold);
    return !isDecadeTold && !numbers.every(isTold);
  });
  const limits = joinList(untold.map(({ label }) => `«${label}»`));
  return untold.length
    ? [
        `Se ha buscado con ${untold.length > 1 ? 'estos límites' : 'este límite'}: ${limits}.`,
      ]
    : [];
}
