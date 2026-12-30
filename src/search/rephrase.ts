import type { IndexedBike } from '~/catalog/schema';
import { THIS_YEAR } from './bikes';
import { isFiller } from './filler';
import { brandPattern, brandsIn, findBrands, isModelWord } from './names';
import { REJECTED_AFTER } from './reader';
import { TYPE } from './vocabulary';

/**
 * Entre los 15 y los 19 años, la edad de quien conduce determina qué carnet puede tener. No se debe
 * confundir con los años de carnet ni con los de la moto.
 */
const YOUNG_AGE =
  // Para correr en un circuito de tierra no se necesita carnet.
  '(?<!\\bcross\\b.*)(?!.*\\bcross\\b)' +
  '(?<=(?:^|[,.|] ?|\\b(?:teng[oa]|tiene|cumpl[a-z]*|con|para|(?<!motos? )de) ))1[5-9] anos\\b(?! (?:de (?:carnet|experiencia|antiguedad)|sin (?:carnet|experiencia)|con (?:el )?(?:carnet|a-?2?\\b)|conduciendo|montando|llevando|tuve|tenia)\\b)';
const AGE = new RegExp(`(?!${YOUNG_AGE})\\b\\d{1,2} anos\\b`, 'g');

const PERSON =
  'personas?|alguien|gente|adultos?|jovenes|joven|chic[oa]s?|chaval(?:es|as?)?|hombres?|mujer(?:es)?|senor(?:es|as?)?|tio|tia|hij[oa]s?|sobrin[oa]s?|herman[oa]s?|novat[oa]s?|principiantes?|conductor(?:es|as?)?|pilotos?|moter[oa]s?';
const CHILD = '(?:hij|niet|sobrin|herman|prim|ahijad|nin|cri|nen)[oa]';

/**
 * En "Un chico de menos de 25 años" y "carnet de hace 3 años", los años corresponden a la persona o
 * a su carnet.
 */
const PERSONAL_AGE = new RegExp(
  `\\b(${PERSON}|(?:carnet?s?|permiso|licencia)(?: (?:de )?(?:moto|coche|a-?[12]|b|a))?|experiencia|soy|somos|monto|conduzco|montando|conduciendo)` +
    '((?: (?!motos?\\b|(?:nakeds?|trails?|customs?|scooters?|deportivas?)\\b)[a-z][a-z\\d-]*){0,4}?)' +
    ' (?:(?:con|de|desde)(?: hace)? (?:mas de|menos de|unos|casi|hasta|entre \\d\\d? y)|(?:de|desde) hace(?: (?:mas de|menos de|unos|casi))?|(?:menores|mayores) de) \\d\\d? anos\\b',
  'g',
);

/**
 * "No quiero una Yamaha de 20 años" rechaza las de esa edad, mientras que "no quiero gastar mucho
 * en una de 20 años" no las rechaza.
 */
const madeAgo = (before: string, age: string) =>
  `${/\b(?:no|ni|nada)\b(?: (?:quiero|busco|necesito)\b)?(?:(?! (?:en|con|quiero|busco|necesito)\b)[^,.;|])*$/.test(before) ? '' : '| '}de ${THIS_YEAR - Number(age)}`;

const DESCRIBED = new RegExp(
  `\\b(?:${PERSON}|padre|madre|abuel[oa]|soy|muy) [a-z]+$`,
);
const OWNED =
  /\b(?:tengo|tenia|tuve|llevo|vengo|vend[io]|cambi(?:o|ar)|dej(?:o|ar)|mi)\b(?:(?! (?:quiero|busco)\b)[^,.;|])*$/;

/**
 * Lee "Z900 que tenga 5 años" solo si justo antes se cita una moto. En otro caso puede ser la edad
 * de cualquiera.
 */
const datedByBike =
  (catalog: IndexedBike[]) =>
  (text: string): string => {
    const isName = (word: string) =>
      !/^\d*(?:cm|m|kg|kilos|km|kw|cc|cv|\d)$|^(?:a[12]?|am|b)$/.test(word) &&
      !isFiller(word) &&
      (/[a-z]\d|\d[a-z]/.test(word) ||
        findBrands(word, catalog).length > 0 ||
        isModelWord(word, catalog));
    return text.replace(
      /\b(que tenga|que tiene|de(?! (?:unos )?1[5-9] )|(?<=[a-z] ?(?!125)\d{3,4}[a-z]* )de|con(?= (?:unos )?(?:\d|1[0-4]) ))(?: unos)? (\d\d?) anos\b(?! (?:como|max|min|al|o|de|con|conduciendo|montando)\b)/g,
      (all, link, age: string, at: number) => {
        const before = text
          .slice(0, at)
          .trimEnd()
          .replace(
            / para (?:(?:la|el|ir|a) )*(?:ciudad|viaj[a-z]+|carretera|campo|diario|autovia|autopista|trabaj[a-z]+|dos)$/,
            '',
          );
        const words = before.match(/[a-z\d]+/g) ?? [];
        // Reconoce "Z900 de 5 años", pero no "tengo Z900 de 5 años" ni "hasta 3000 euros de 40
        // años".
        if (
          link !== 'que tenga' &&
          (OWNED.test(before) ||
            // Existen una Alto 125 y una Activa, pero "un hombre alto de 50 años" no las pide.
            DESCRIBED.test(before) ||
            !isName(words.findLast((word) => /[a-z]/.test(word)) ?? ''))
        )
          return all;
        const isBike =
          /(?<![\d.,]|\bpes[ao] )\b(?:50|125|(?:[2-9]\d\d|\d{4})(?: ?(?:kg|kilos|euros|€))?)$|\b\d+ ?(?:cc|cv|caballos)$/.test(
            before,
          ) ||
          /\b(?!(?:de|para)\b)[a-z]{2,}[ -]\d{1,2}$/.test(before) ||
          words.slice(-2).some(isName);
        const isSomeone =
          /\bpara(?: [a-z]+){1,2},?$|\b(?:hij|nin|niet|sobrin|herman|chic|cri|nen|novi|prim|amig)[oa]s?(?: [a-z]+)?,?$/.test(
            before,
          );
        return isBike && !isSomeone && before.length > 1
          ? madeAgo(before, age)
          : all;
      },
    );
  };

/** "Que tenga menos de 5 años" y "de hace 10 años" indican cuándo se fabricó la moto. */
const datedByAge = (text: string) =>
  text
    .replace(PERSONAL_AGE, '$1$2 |')
    // "Entre 5 y 10 años" y "más de 5 años y menos de 10".
    .replace(
      /\bentre (\d\d?)(?: anos)? y (\d\d?) anos\b(?! de (?:carnet|experiencia))/g,
      (_, a, b) => `entre ${THIS_YEAR - b} y ${THIS_YEAR - a}`,
    )
    .replace(
      /\b(mas|menos) de (\d\d?)(?: anos)? y (mas|menos) de (\d\d?)(?: anos)?\b(?<=anos.*)(?! ?(?:cv|cc|kw|kg|nm|l\b|litros|mil\b|caballos|kilos|€|euros))/g,
      'tenga $1 de $2 anos y tenga $3 de $4 anos',
    )
    .replace(
      /\b(?:(?:tenga|con|de(?: hace)?) )?(\d\d?) anos(?: de antiguedad)? (?:como mucho|como maximo|maximo|max|o menos)\b(?! (?:de )?\d)/g,
      'tenga hasta $1 anos',
    )
    .replace(
      /(?:(?:^|(?<=[,;|]) ?)|\b(?:(?:tenga|y|pero|que)(?: ni)?|con|de(?: hace)?|de los) |\b(?=max))(?:menos de|como mucho|max(?:imo)?|hasta|ultimos) (?:los )?(\d\d?) anos\b(?! de (?:carnet|experiencia))/g,
      (_, age) => `| desde ${THIS_YEAR - age}`,
    )
    .replace(
      /\b(?:tenga|con|de(?: hace)?) (?:mas de|desde) (\d\d?) anos\b(?! (?:de |con )?(?:el |la )?(?:carnet?|experiencia|moto|conduciendo|montando)\b)/g,
      (_, age) => `| hasta ${THIS_YEAR - age}`,
    )
    .replace(
      /(?<!\bpara (?:alguien|un[oa]?|quien|gente|mi (?!que\b))\b[^,.;|]*)\bno tenga (\d\d?) anos\b(?! (?:de|con|sin)\b)/g,
      (_, age) => `| desde ${THIS_YEAR - age}`,
    )
    // "Que no sea más vieja de 10 años".
    .replace(
      /\b(?:no|ni) (?:sea )?mas (?:viej|antigu)[ao]s? (?:de|que) (\d\d?) anos\b/g,
      (_, age) => `| desde ${THIS_YEAR - age}`,
    )
    // "Una naked de 10 años".
    .replace(
      new RegExp(
        `(?<=\\b(?:motos?|nakeds?|trails?|customs?|scooters?|deportivas?|enduros?|touring|clasicas?|usad[ao]s?|segunda mano|una|125)(?: (?!(?:para|despues|tras|desde|hace|durante|a|y|${PERSON}|${CHILD}|madre|padre|abuel[oa]|pareja|novi[oa]|(?:amig|vecin|alumn|companer|cunad)[oa])\\b)(?:[a-z]+(?:[ -]?\\d+[a-z]*)?|\\d{3,4}[a-z]*))? )(?:de|que tenga|con(?= (?:unos )?(?:\\d|1[0-4]) ))(?: unos)? (\\d\\d?) anos\\b(?! (?:de |con )?(?:el |la )?(?:carnet?|permiso|licencia|experiencia|garantia|conduciendo|montando)\\b)`,
        'g',
      ),
      'de hace $1 anos',
    )
    .replace(/\bde hace (?:unos )?(\d\d?) anos\b/g, (_, age, at, whole) =>
      madeAgo(whole.slice(0, at), age),
    );

/** Reconoce "Moto para Lucas, que tiene 8 años", pero no "para ciudad que tenga 8 años". */
const IS_FOR_SOMEONE = new RegExp(
  `\\bquieren?\\b|\\b(?:${CHILD}|el pequeno) que t|\\b(?:regal|compr)arle|\\ble (?:quiero|voy a) (?:regal|compr)ar\\b|\\bpara (?!(?:la|ir|mi (?:que|mujer|marido|novi[oa]|pareja|padre|madre)|ciudad|carretera|campo|diario|viaj[a-z]+|trabaj[a-z]+|llev[a-z]+)\\b)(?!el [a-z])`,
);

const HAS_CHILD = new RegExp(
  `\\b(?:(?:${CHILD}|chic[oa])s?|chaval[ae]?s?|adolescentes?|el pequeno)\\b`,
);

/**
 * Con menos de 15 años se avisa de que no hay carnet. En "naked que tenga 8 años" se trata de la
 * edad de la moto.
 */
const readChildAge = (words: string, at: number, text: string) => {
  if (
    /^t(?:enga|iene)/.test(words) &&
    !IS_FOR_SOMEONE.test(text) &&
    !(/^tiene/.test(words) && HAS_CHILD.test(text))
  )
    return /^tenga/.test(words) &&
      !/^ al menos/.test(text.slice(at + words.length))
      ? madeAgo(text.slice(0, at), words.replace(/\D/g, ''))
      : '|';
  return '| infantil, la mas ligera |';
};

/**
 * Elimina las cifras que se refieren a otros datos: aceleración, trayectos, edad, peso de quien
 * conduce o porcentajes.
 */
const withoutOtherNumbers = (text: string) =>
  text
    // Reconoce "Para mi hijo de 9" y "mi nieto tiene 9 y quiere una". En "ir con mi hijo de 9", el
    // hijo va de pasajero.
    .replace(
      new RegExp(
        `\\b(?:para (?:mi|un|una|el|la) ${CHILD}(?: (?:pequen[oa]|median[oa]|mayor|menor))? de (?:[4-9]|1[0-4])(?= *(?:$|[,.;|]|(?:y|que)\\b))|${CHILD} (?:tiene|cumple) (?:[4-9]|1[0-4])(?=,? (?:y )?quiere una?\\b))(?!.*\\b(?:detras|atras|paquete)\\b)`,
        'g',
      ),
      '$& anos',
    )
    .replace(
      new RegExp(
        `(?<!\\bahora que )\\b(?:teng[oa]|tienen?|cumpl[a-z]*|(?:${CHILD}|(?:chic|nan)[oa])s?(?: (?:pequen|median)[oa]s?| menor| mayor)? (?:de|con)|(?:chaval[ae]?s?|peques?|personas?) (?:de|con)) (?:[4-9]|1[0-4]) anos\\b(?! (?:de|con|sin|conduciendo|montando|llevando)\\b)`,
        'g',
      ),
      readChildAge,
    )
    // "Mi hijo de 16".
    .replace(
      /\b(?:(?:hij|niet|sobrin|herman|chic)[oa] (?:de|con)|teng[oa]|tiene|cumpl[eo]) 1[5-9]\b(?= *(?:y\b|que\b|en\b|el\b|[,.;|]|$)|(?<=[oa] (?:de|con) \d\d)(?! anos))/g,
      '$& anos',
    )
    // La autonomía sí describe la moto, por lo que se marca para no eliminarla.
    .replace(
      /(?<=\d ?)(?:km|kms|kilometros) (?:sin (?:repostar|parar)|(?:con|por) (?:(?:un|el|cada) )?deposito|del? (?:un )?tiron)\b/g,
      'km de autonomia',
    )
    // Kilómetros recorridos por una moto usada. El catálogo no incluye unidades concretas.
    .replace(
      /\b(?<!\b(?:hago|hacer) )\d{4,} ?(?:km|kms|kilometros)\b(?! (?:al|por|anuales))/g,
      'kilometraje',
    )
    .replace(/\b(?:(?:del?|el) )?0 ?(?:a|-) ?(?:los )?100\b/g, 'aceleracion')
    .replace(
      /(?<!autonomia[^|\d,]*(?:\d+ ?(?:km )?(?:a|y|o|-) ?)?)(?<!(?:\/|\b(?:cada|a los|por)) ?)\b\d+ ?(?:km|kms|kilometros)\b(?! ?\/| por hora| de autonomia)(?: (?:al dia|diarios|cada dia))?/g,
      '| trayecto |',
    )
    // La cuota mensual o el precio del seguro no son el precio de la moto.
    .replace(
      /\b\d+ ?(?:€|euros)? (?=(?:al|por|cada) (?:mes|ano|semana)\b)|(?<=\b(?:seguro|mantenimiento|cuotas?)(?: (?:que|no|de|hasta|menos|mas|maximo|cueste))* )\d+ ?(?:€|euros)/g,
      '| ',
    )
    // Régimen del par, como "a 6000 vueltas".
    .replace(
      /(?:\b(?:(?:a|por) )?(?:(?:menos|mas|debajo|encima) de )?(?:las |unas )?)?\b\d{3,5} ?(?:rpm|vueltas|revoluciones)\b/g,
      '| revoluciones |',
    )
    .replace(AGE, '|')
    .replace(
      /\bpesamos (?:unos )?\d{2,3}(?: ?(?:kg|kilos))?(?: (?:y|o) (?:unos )?\d{2,3}(?: ?(?:kg|kilos))?)?/g,
      '| pesopiloto |',
    )
    .replace(
      /\bpes[oa] (?:unos )?(?:cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien)(?: y [a-z]+)?(?: kilos)?\b/g,
      '| pesopiloto |',
    )
    // En "Mido 1,75, 80 kg", el peso corresponde a quien conduce y no a la moto.
    .replace(
      /(?<=(?:\b[12]\.\d\d?|\bmetros?|\bmid[oe])\b[^|]*)(?<!\b(?:de|a|hasta|max|maximo|minimo|unos|pese|mas|menos|supere|pase) )\b(?:pes[oa] (?:unos )?)?(?:[4-9]\d|1[0-3]\d) ?(?:kg|kilos)\b(?! (?:como |de |o )?(?:max|mucho|menos|mas|min))/g,
      '| pesopiloto |',
    )
    // En "Un señor de 50" no se sabe si son años o kilos, pero no es una cilindrada.
    .replace(
      /\b(persona|alguien|hombre|mujer|chic[oa]|ti[oa]|senora?|abuel[oa]|padre|madre) de (?:[3-9]\d)\b(?!\.| ?(?:kg|kilos|cv|cc))/g,
      '$1 | ',
    )
    .replace(
      /\b(?:pes[oa]|mi (?:mujer|marido|novi[oa]|pareja|hij[oa])|(?:persona|alguien|hombre|mujer|chic[oa]|ti[oa]|piloto) de)(?: (?:unos|casi|mas de))? (?:(?:[3-9]\d|(?<=\bpes[oa] (?:[a-z ]+ )?)1[0-3]\d)\b(?! ?(?:anos|cc|cv))(?: ?(?:kg|kilos))?|1[0-3]\d ?(?:kg|kilos)\b)/g,
      '| pesopiloto |',
    )
    .replace(
      /\b\d+(?:\.\d+)? ?(?:%|(?:(?<=\b(?:en|de) \d+(?:\.\d+)? ?)s|segundos?|min|minutos?|horas?|dias?|semanas?|mes(?:es)?|veces)\b)/g,
      '|',
    );

/** Convierte en cifras la cilindrada expresada con palabras. */
const spellOutDisplacement = (text: string) =>
  text
    .replace(/\bmedio litro\b/g, '500 cc')
    // Reconoce "1,2 litros", salvo que se refiera al consumo.
    .replace(
      /(?<!(?:gast|consum)[^|,]*)\b([12]\.\d) ?(?:l|litros)\b(?! ?(?:\/|a |cada|por|de))/g,
      (_, litres) => `${litres * 1000} cc`,
    )
    .replace(
      /(?<!\b(?:no|sin|ni|nada|ningun[oa]?|odio)\b[^|,.;]*)\b(?:maxi ?(?:trail|scooter)|big ?trail|(?:trail|scooter) (?:grande|gord[ao]))s?\b/g,
      (words) =>
        words.includes('trail') ? 'trail maxi900' : 'scooter maxi250',
    )
    // Más de 125 excluye las motos de 125, porque las siguientes exigen otro carnet.
    .replace(
      /\b(?:mas de|superior a) 125(?!\d| ?(?:cv|hp|caballos|kw|kg|kilos|km|nm)\b)/g,
      'desde 126',
    )
    .replace(
      /\b(?:una?|de) mil\b(?! euros)|\bde (?:un |1 )?litro\b/g,
      'de 1000 cc',
    );

/** La moto actual o de referencia no es la que se busca. */
const withoutOtherBikes = (text: string) =>
  text
    .replace(
      /(?<=\b(?:mejor|(?:mas|menos|poco)(?: [a-z]+)?)) que (?:una?|la|mi) (?!anterior)(?:(?! (?:y|pero|para|que)\b)[^,.;|])*/g,
      ' | parecido ',
    )
    .replace(
      /\bme (?:gusta|encanta) (?:la|el) [^,.;|]*?,?(?= pero (?:busco|quiero|necesito|prefiero) (?:algo|una) (?:mas|menos|poco)\b)/g,
      '| parecido',
    )
    .replace(
      /\bvengo de (?:scooter|naked|custom|deportiva|trail)s?\b(?: de \d+(?: ?cc)?\b)?/g,
      '| ',
    )
    .replace(
      /\b(?:pas|salt|sub|cambi)(?:o|ar|ir) (?:de )?(?:una |mi |la )?(?:\d+(?: ?cc)?|scooter|naked|custom|deportiva|trail) (?=a |por )/g,
      '| ',
    )
    .replace(
      /\b(?:tengo|tenia|tuve|vend(?:o|er|i)|conduzco|mi (?:primera |ultima )?moto (?:actual |anterior |de ahora )?(?:es|fue|era)|dej(?:o|ar)|vengo de|paso de|cambi(?:ar|o)(?: de)?|como|parecid[oa]s? a|similar(?:es)? a|alternativas? a|llevo|(?<!\b(?:que|cual|cuant[oa]s?)\b[^,.;|]*)tiene) (?:una?|mi|la) (?!(?:hij|niet|sobrin|herman|chic|nin|amig|novi)[oa]s?\b|altura|estatura|presupuesto|carnet?\b|licencia|permiso|edad|(?:maximo|minimo|limite|tope)\b|(?:(?! (?:y|pero|quiero|busco|no|hasta|maximo|por)\b)[^,.;|])*(?:€|euros))(?:(?!\b(?:y|pero|por|para|a (?:una?|la)|(?:no )?(?:quiero|busco)|ahora|necesito|quisiera|prefiero|me gustaria|una?|entre|ni|marca|mido|soy|presupuesto|hasta|maximo|no mas|(?:con |a )?(?:partir|mas|menos) de|(?:sin )?que (?:no )?(?:sea|gaste|pese|haga|tenga|corra|cueste|valga|mida|lleve|pase|sirva))\b)[^,.;|])*/g,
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

/**
 * Aplica la negación a cada elemento: "no quiero scooter, custom ni enduro" rechaza los tres.
 *
 * Las reglas que repiten todos los tipos y las marcas tardan mucho la primera vez. Por eso, estas
 * funciones buscan antes las palabras sin las que no cambiarían nada.
 */
function spreadNegation(text: string, names: string, last: string): string {
  const no = '\\b(?:no|sin|ni|ningun[oa]?|salvo|menos)\\b';
  if (!new RegExp(`${no}.* (?:${last}) `).test(text)) return text;
  const list = new RegExp(
    `${no}(?:(?! (?:y|pero|mucho|muy)\\b)[^|,.;\\d])*?\\b(?:${names})(?:(?:, ?| (?:ni|y|o) )(?:de )?(?:las? |los |una? )?(?:${names}))+\\b`,
    'g',
  );
  // Sin una conjunción final no se trata de una lista: "no quiero scooter, custom".
  const isList = new RegExp(` (?:${last}) (?:(?! (?:y|o|ni) )[^,])*$`);
  return text.replace(list, (items) =>
    isList.test(items) ? items.replace(/, ?| (?:y|o) /g, ' ni ') : items,
  );
}

/** "Honda y BMW no" rechaza las dos. */
const rejectBoth = (text: string, names: string) =>
  / (?:y|o|ni) .* no/.test(text)
    ? text.replace(
        new RegExp(
          `(?<=^|[,.;|] *)(?!(?:${names}) y l[ao]s? )((?:(?:las?|los|una?) )?(?:${names})) (?:y|o|ni) ((?:(?:las?|los|una?) )?(?:${names})) (?=${REJECTED_AFTER})`,
          'g',
        ),
        '$1 no, $2 ',
      )
    : text;

/** Características que se expresan con una palabra y sin medida. */
const FEATURE =
  '(?:de )?(?:cadena|cardan|correa|(?:mono|bi|tri|tetra)cilindric[ao]s?|(?:\\d|un(?: solo)?) cilindros?)';

/** Texto que se admite detrás de lo que se niega. */
const GOES_ON =
  '(?:(?:y|e|o|ni|no|si|me|pero|muy|tan|demasiado|por|para)\\b|electric|potente|pesad|grande|pequen|car[ao]|barat|rapid|antigu|viej|nuev|modern|(?:de|del|con) (?!\\d cilindros)(?:\\d|mas|menos|ano)|(?:de )?(?:los |anos )+\\d|(?:desde|hasta|entre|antes de|anterior(?:es)? a|despues de|posterior(?:es)? a) (?:19|20)\\d\\d|que (?:sea |tenga |lleve )?(?:gaste |pese |cueste |consuma |mida |pase )?(?:de )?mas)';

/**
 * Un "no" termina en lo que niega. En "sin cadena refrigerada por agua" se pide la refrigeración
 * por agua.
 */
function endNegation(
  text: string,
  types: string,
  brands: string,
  catalog: IndexedBike[],
): string {
  if (!/\b(?:no|sin|ni|nada|salvo|menos) /.test(text)) return text;
  const names = [types, brands].filter(Boolean).join('|');
  const no =
    '\\b(?:no|sin|ni|nada|salvo|menos)(?: (?:una?|las?|los|el|sea|lleve|tenga|de|con|que|quiero|busco|me|gustan?|nada|marca)){0,4}';
  const next = `(?=[a-z\\d])(?!${GOES_ON})`;
  const readable = text
    // "No quiero una Honda monocilíndrica" no pide ninguna de las dos características.
    .replace(
      new RegExp(
        `(\\bno (?:quiero|busco|me gustan?) (?:(?:una?|las?|los) )?(?:${names})) (?=(?:${FEATURE}|(?:${names})(?! o ))\\b)`,
        'g',
      ),
      '$1 ni ',
    )
    .replace(
      new RegExp(`(${no} (?:${FEATURE}|${types})) ${next}`, 'g'),
      '$1 | ',
    )
    .replace(
      new RegExp(
        `(\\bque no sean? (?:(?:una?|muy|tan|demasiado) )*(?!(?:una?|las?|el|los|de|desde|hasta|en|para|por|con|muy|tan|demasiado|ni|marca|motos?|motor|tipo|modelo|sport|cafe|gran|super|hiper|maxi|${names})\\b)[a-z]{2,}) ${next}`,
        'g',
      ),
      '$1 | ',
    );
  if (!brands) return readable;
  // Detrás de una marca puede aparecer el modelo.
  return readable.replace(
    new RegExp(`(${no} (?:${brands})) ${next}(?=([a-z\\d-]+))`, 'g'),
    (words, refused, word) =>
      /\d/.test(word) || (word !== 'moto' && isModelWord(word, catalog))
        ? words
        : `${refused} | `,
  );
}

/** "Prefiero una naked a una deportiva" rechaza la deportiva. */
function rejectWorse(text: string, names: string): string {
  if (!/\b(?:mejor|prefier[oea]|gustan?) .* (?:que|a) /.test(text)) return text;
  const name = `(?:(?:una?|las?|los|el) )?(?:${names}|(?:mono|bi|tri|tetra)cilindric[ao])`;
  const preference = new RegExp(
    `(\\b(?:(?<!\\bes )mejor|prefier[oea]|gustan?(?: mas)?) ${name}(?: [a-z\\d]+){0,2}?)(?: mas)? (?:que|a) (?=${name}\\b)`,
    'g',
  );
  return text.replace(preference, '$1 | no ');
}

/**
 * "La KTM 390 me queda pequeña" no indica el modelo, por lo que solo se conocen la marca y la
 * cilindrada.
 */
const rejectOutgrown = (text: string, brands: string) =>
  brands
    ? text.replace(
        new RegExp(
          `(?:\\b(?:la|una|mi) )?\\b(${brands}) (\\d{3,4})(?: ?cc)?,? (?:se )?me (?:queda|ha quedado|hace|parece|resulta|va) (?:muy |un poco |algo |demasiado |ya )?(?:(pequen[ao]|cort[ao])|grande)\\b`,
          'g',
        ),
        (_, brand, size, isSmall) =>
          `no quiero ${brand} de ${size}, ${isSmall ? 'mas' : 'menos'} de ${size} cc`,
      )
    : text;

/** Reescribe el texto para que cada regla se pueda leer por separado. */
export function rephrase(text: string, catalog: IndexedBike[]): string {
  const steps = [
    datedByAge,
    datedByBike(catalog),
    withoutOtherNumbers,
    spellOutDisplacement,
    withoutOtherBikes,
    spreadToNumbers,
  ];
  const brands = brandsIn(catalog).map(brandPattern).join('|');
  const names = [TYPE, brands].filter(Boolean).join('|');
  const readable = rejectWorse(
    endNegation(
      rejectBoth(
        steps.reduce(
          (written, step) => step(written),
          rejectOutgrown(text, brands),
        ),
        names,
      ),
      TYPE,
      brands,
      catalog,
    ),
    names,
  );
  // "No quiero custom y una Yamaha" pide la Yamaha, porque con "y" la lista contiene un solo
  // elemento.
  return (
    [
      [TYPE, 'ni|y|o'],
      [brands, 'ni|y|o'],
      [names, 'ni'],
    ]
      // Al comparar no hay marcas, y una lista vacía coincidiría con cualquier texto.
      .filter(([items]) => items)
      .reduce(
        (written, [items = '', last = '']) =>
          spreadNegation(written, items, last),
        readable,
      )
  );
}
