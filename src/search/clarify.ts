import { YEAR } from './reader';

/**
 * Lo único que cabe entre un "no" y el límite que niega: en "que no sea BMW de menos de 9000" se niega otra cosa.
 * En "no quiero una BMW de más de 9000", en cambio, se quiere la BMW.
 */
const BETWEEN = `((?: (?:${[
  '(?:que|de|a|me|se|la|las|los?|el|una?|gustan?|convencen?|interesan?|algo|nada|otr[ao]|motos?|ni|sean?|es|fuera|teng[ao]|haga|puedo|voy|ir|llevar|hace falta)',
  '(?:asiento|deposito|peso|precio|consumo|potencia|cilindrada)',
  '(?!pesad)(?:cuest|cost|gast|pag|pes|consum|corr|val)[a-z]*',
  '(?<=\\b(?:puedo|salga) )(?:por|con)|salga',
  '(?<=\\b(?:no|ni)(?: l[ao]s?| me)? )(?:quiero|busco|necesito|quisiera|gustaria)',
  '(?<=\\b(?:quiero|busco|nada|gustan?|sea una?|ni una?)(?: una?| las?| los| nada)?(?: de)? )[a-z\\d]+(?= (?:de|que)\\b)',
].join('|')})\\b){0,6}?)`;
const NO = '\\b(?:no|nada|sin|ni|nunca|ningun[oa]?)';
const NUMBER_NEXT = '(?= ?(?:(?:el|las?|los|ano|unos) )*\\d)';
const PASS =
  '(?:pas(?:en?|ar(?:[mst]e)?)|super(?:en?|ar)|sub(?:an?|ir)|exced(?:an?|er)|llegu?(?:en?|ar)|(?:reb|sobrep)as(?:en?|ar))(?: (?:de|a|los|las))*';
const WITH_UNIT =
  '(?= \\d+ ?(?:cc|cv|caballos|kw|nm|kg|kilos|€|euros?)(?![a-z]))';
/** Lo que una moto hace mucho o poco. */
const VERBS = '(pese|gaste|consuma|cueste|valga|corra)';

/** Dudar no es rechazar, y lo que da igual no se pide: "no sé qué scooter comprar", "no hace falta que sea nueva". */
const withoutDoubts = (text: string) =>
  text
    .replace(
      /\b(?:no (?:lo )?(?:se(?= (?:que|cual|si|bien|muy|mucho|nada|exactamente)\b| *[,.;]|$)|tengo (?:nada |muy |del todo )?(?:claro|decidid[oa]|(?:ni |mucha )?idea)|estoy (?:nada |muy |del todo )?(?:segur[oa]|decidid[oa])|me decido|hay duda)|sin (?:ninguna )?duda)\b(?: (?:de|que|cual|si|sea|entre|muy|mucho|nada|bien|exactamente)\b)*/g,
      '|',
    )
    .replace(
      /\b(?:no (?:(?:me )?(?:hace falta|importa)|necesito|tiene (?:que|por que) ser)|(?:me )?da (?:igual|lo mismo)|sin importar(?:me)?)\b(?! (?:mucha|tanta|mas|menos|que (?:pase|supere|suba|baje))\b)(?: (?:que|sea|tenga|el|la|los|las|una?|muy|con|de)\b)*(?: (?!(?:ni|y|pero|para|con|quiero|busco)\b)[a-z\d]+\b(?! (?:o|que(?! sea))\b))?(?: ni (?:(?! (?:pero|quiero|busco|solo)\b)[^,.;|])*)?/g,
      '|',
    );

/** Cada forma de decir algo pasa a la única que leen las demás reglas. El orden importa. */
const PLAIN: [RegExp, string][] = [
  [/\bpal\b/g, 'para el'],
  [/\bpa\b/g, 'para'],
  [/\btacos\b/g, 'anos'],
  [/\bpresu\b/g, 'presupuesto'],
  [/,? (?:muchas )?gracias\b/g, ''],
  // "De 600 u 800".
  [/(?<=\d(?: ?cc)? )u(?= \d{3}\b)/g, 'o'],
  // "Del 98" y "del 18".
  [/\bdel (?:ano )?'?(9\d)(?![\d.])/g, 'del 19$1'],
  [
    /\bdel (?:ano )?'?([012]\d)(?![\d.%]| ?(?:de|cc|cv|kw|kg|kilos|euros|€|litros|por ciento)(?![a-z]))/g,
    'del 20$1',
  ],
  // "60 CV mínimo 7000 euros máximo": cada límite es del número que lleva delante.
  [
    /(\d+ ?[a-z€]*?) (max|min)[a-z.]*(?:,? (?:y )?)(\d+ ?[a-z€]*?) (max|min)[a-z.]*(?= *(?:$|[,.;|]|y\b))/g,
    '$2 $1, $4 $3',
  ],

  [/\b(teng[oa]|tiene) (\d\d anos) y (?=una? )/g, '$1 $2, $1 '],
  // Lo que se ha tenido no es lo que se busca.
  [
    /\b(?:nunca |no |ya )?he (?:tenido|llevado|probado|montado|conducido)\b(?:(?!\b(?:y|pero) (?!(?:una?|la|en)\b))[^,.;|])*/g,
    '| ',
  ],

  // La fecha del carnet no es la de la moto.
  [
    new RegExp(
      `(\\b(?:tengo|saque) (?:el|la)(?: (?:carnet?|licencia|permiso|de|moto|coche|a1|a2|a|b))+) (?:desde|en) (?:el )?(?:ano )?${YEAR}\\b`,
      'g',
    ),
    '$1',
  ],
  // "Llevo 3 años con una 125", pero no "con el A2".
  [
    /\bllevo (?:\d+|muchos?|varios|un|toda|anos)\b[a-z ]*? (?:con|en) (?!(?:el|a)\b)(?:(?!\b(?:y|pero|ahora|quiero|busco)\b)[^,.;|])*/g,
    '| ',
  ],

  // Lo que se admite no se pide ni se rechaza.
  [
    /\bno (?:me (?:disgusta|desagrada|importaria)n?|descarto|tengo problema con)\b/g,
    '',
  ],
  // "Nada que no sea una honda" pide una Honda.
  [
    /\b(?:no (?:quiero|busco|me (?:gustan?|vale))|nada|ningun[oa]?)(?: (?:nada|otra(?: cosa| moto)?|ningun[oa]?|una? moto|motos?))* (?:que no sean?|mas que)\b/g,
    'solo',
  ],

  // El A2 también vale para las de A1.
  [/\ba-?1 (?:o|y|u) (?:el )?a-?2\b|\ba-?2 (?:o|y|u) (?:el )?a-?1\b/g, 'a2'],

  // Rechazos.
  [/\bjamas\b/g, 'nunca'],
  [/\b(?:apenas|casi (?:no|nunca))\b/g, 'no'],
  // "Trail no, naked tampoco, custom sí".
  [/\btampoco(?= *(?:[,.;|]|$))/g, 'no'],
  [/ no (?=[a-z\d]+ si\b)/g, ' no, '],
  [/\b(no(?: quiero)?(?: que)?(?: sea)?) (?:muy|tan) (?=deportiv)/g, '$1 '],
  [
    /\b(?:descart(?:o|ar|ad[oa]s?|ando)|(?<!para )evit(?:o|ar|ando)(?! (?:los |el )?(?:atascos|trafico))|olvidate de|detesto|aborrezco|odio|no (?:soporto|aguanto|me (?:valen?|sirven?)(?= [a-z\d]))|tampoco(?: quiero)?|paso de(?! (?:una?|mi|la|\d)))\b|(?<=^|[,.;] ?)fuera\b(?! de\b)/g,
    'no quiero',
  ],
  [
    /\b(?:excepto|salvo|quitando|(?:tod[oa]s?|cualquier(?:a| cosa)) menos)\b(?! de\b)/g,
    'salvo',
  ],
  [/\b(?:distint[oa]|diferente)s? (?:a|de)\b/g, 'que no sea'],
  [/\bsino(?: que)?\b/g, ', quiero'],
  [/\b(?:en (?:vez|lugar) de|antes que)\b/g, '| no'],
  // "No la MT-07, la MT-09": sin conjunción no es una lista de rechazos.
  [
    /\bno ((?:las?|una?|el) [^,.|]{1,25}), ?(?=(?:las?|una?|el) )(?![^,.]* (?:ni|y|o) )/g,
    'no $1, quiero ',
  ],

  // Límites.
  [/\b(antes de|anterior(?:es)? a) los (?:anos )?(?=2000\b)/g, '$1 '],
  [/\b(antes de|anterior(?:es)? a) los (?:anos )?([789]0)\b/g, '$1 19$2'],
  [/\b(?:hacia|para) (?:arriba|adelante|delante|a?ca)\b/g, 'en adelante'],
  [/\b(?:hacia|para) (?:abajo|atras)\b/g, 'o menos'],
  [/\b(?:como poco|cuanto menos)\b/g, 'al menos'],
  [/\b(?:a lo sumo|a lo mas|tope(?: de)?)(?= \d|$|[,.;])/g, 'maximo'],
  [
    new RegExp(
      `\\b(?:por encima de|superior(?:es)? a|mayor(?:es)? (?:de|a))${NUMBER_NEXT}`,
      'g',
    ),
    'mas de',
  ],
  [
    new RegExp(
      `\\b(?:por debajo de|inferior(?:es)? a|menor(?:es)? (?:de|a))${NUMBER_NEXT}`,
      'g',
    ),
    'menos de',
  ],
  [
    new RegExp(
      `\\bmas (?:viej|antigu)[ao]s? (?:que|del?|a)(?= (?:(?:el|la) )?${YEAR}\\b)`,
      'g',
    ),
    'antes de',
  ],
  [
    new RegExp(
      `\\bmas (?:nuev|modern|recient)[aoe]s? (?:que|del?|a)(?= (?:(?:el|la) )?${YEAR}\\b)`,
      'g',
    ),
    'despues de',
  ],
  // "De 125 sin pasar de 200 kg" no es "de 125 hasta 200 kg".
  [/\b(?:sin|nunca) (?=(?:pas|super|sub|exced|lleg)ar|mas de)/g, 'que no '],
  [new RegExp(`${NO}${BETWEEN} ${PASS}(?= \\d)`, 'g'), '$1 hasta'],
  [
    new RegExp(`${NO}${BETWEEN} baj(?:en?|ar) de(?: l[ao]s)?(?= \\d)`, 'g'),
    '$1 desde',
  ],
  [
    new RegExp(
      `\\b(?:pase|supere|suba|exceda)n?(?: (?:de|a|l[ao]s))*${WITH_UNIT}`,
      'g',
    ),
    'desde',
  ],
  [new RegExp(`\\bbajen? de(?: l[ao]s)?${WITH_UNIT}`, 'g'), 'hasta'],
  [
    new RegExp(
      `${NO}${BETWEEN} (?:mas de|posterior(?:es)? a|despues del?)${NUMBER_NEXT}`,
      'g',
    ),
    '$1 hasta',
  ],
  [
    new RegExp(
      `${NO}${BETWEEN} (?:menos de|anterior(?:es)? a|antes del?)${NUMBER_NEXT}`,
      'g',
    ),
    '$1 desde',
  ],
  // "Que no supere los 6000 euros ni los 200 kilos": el límite vale para los dos.
  [
    /\b(hasta|desde) (\d+(?:\.\d+)? ?[a-z€]+) (?:ni(?: (?:de|a))?(?: l[ao]s)?|y l[ao]s) (?=\d)/g,
    '$1 $2 y $1 ',
  ],

  [
    /\bno (?:llego|alcanzo)(?: bien)?(?: con los pies)? (?:al|el) suelo\b/g,
    'llegar al suelo',
  ],
  // "Que no pese ni gaste mucho", "ni muy cara ni pesada".
  [
    new RegExp(
      `\\b(?:no|ni|sin)(?: (?:quiero|que|me))* ${VERBS}(?: (?:mucho|demasiado|tanto)\\b|(?= *(?:[,.;|]|$|ni (?!\\d))))`,
      'g',
    ),
    'no $1 mucho',
  ],
  [
    /\b(?:no|ni|sin)(?: (?:me gustan?|puedo con|quiero|busco|que|sean?|ser|muy|tan|demasiado|una?|las|motos?|algo))* (?=(?:alt|pesad|car|potente|rapid)[ao]?s?\b)/g,
    'no muy ',
  ],

  // Superlativos.
  [/\b(?:que )?menos (?:car[ao]s?|cuest[ae]n?|valga?n?|vale)\b/g, 'mas barata'],
  [/\b(?:que )?menos (?:pesad[ao]s?|pes[ae]n?)\b/g, 'mas ligera'],
  [/\b(?:que )?mas corr[ae]n?\b/g, 'mas rapida'],
  [/(?<!\bo )\bmas cv\b/g, 'mas caballos'],
  [/\bmenos (?=(?:potente|rapid|alt)[ao]?s?\b)/g, 'poco '],
];

/** Deja una sola forma de pedir, rechazar y limitar, para que las demás reglas no tengan que saberlas todas. */
export const clarify = (text: string) =>
  PLAIN.reduce(
    (plain, [pattern, replacement]) => plain.replace(pattern, replacement),
    withoutDoubts(text),
  )
    .replace(/ +/g, ' ')
    .trim();
