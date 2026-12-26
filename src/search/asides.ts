import { TYPE } from './vocabulary';

const RELATIVE =
  '(?:mujer|marido|novi[oa]|pareja|espos[oa]|hij[oa]s?|herman[oa]s?|amig[oa]s?|padres?|madre|suegr[oa]|cunad[oa]s?|prim[oa]s?|colegas?|vecin[oa]s?|sobrin[oa]s?)';
const UNIT =
  '(?:cc|c\\.c|cv|caballos|kw|nm|kg|kilos|€|euros?|mil|k|km|kms|kilometros|l|litros|cm|mm|anos)(?![a-z])';
const BEHIND = '(?:detras|atras|de (?:paquete|pasajer[oa]|acompanante))';
const NAMED = '(?:una?|la|las|los|el|mi)';
const CLAUSE_END = '(?= *(?:$|[,.;|]))';

/**
 * Lo que se cuenta de uno mismo, de otros o del día a día, y los giros que dicen
 * lo contrario de lo que parecen: nada de eso describe la moto que se busca.
 */
const ASIDES: [RegExp, string | ((...match: string[]) => string)][] = [
  // La edad, aunque falte la palabra "años".
  [
    /\b(tengo|tiene|cumplo|cumple|cumplire|peso|pesa|(?:a |con )?mis) (?:unos )?(\d\d) y pico\b(?! ?(?:cc|cv|€|euros|caballos))/g,
    '$1 $2',
  ],
  [/(?<=\bpes[oa] \d\d) y pico\b/g, ''],
  [/\b(\d+) y pico (?=(?:km|kms|kilometros)\b)/g, '$1 '],
  [
    /\b(tengo|tiene|cumplo|cumple|cumplire|(?:a |con )?mis) ([2-9]\d)(?= *(?:$|[,.;|]|(?:y|que|pero|quiero|busco|para)\b))/g,
    '$1 $2 anos',
  ],
  [
    new RegExp(
      `\\b(jubilad[oa]|${RELATIVE}|moter[oa]|yo) de (?:unos )?[2-9]\\d\\b(?![.\\d]| ?${UNIT})`,
      'g',
    ),
    '$1',
  ],
  [
    new RegExp(
      `\\b(?:soy |es |para )?(?:un |una )?(?:hombre |mujer |persona |senora? |gente |alguien )?mayor(?:es)? de \\d\\d\\b(?: anos)?(?! ?${UNIT})(?<=\\b(?:soy|es|hombre|mujer|persona|senora?|gente|alguien)\\b.*)`,
      'g',
    ),
    '',
  ],
  // Cuánto pesan quienes van a ir en ella.
  [
    new RegExp(
      `(?<!\\bmid[eo]\\b.*)\\b(?:y yo|(?:y )?mi ${RELATIVE})(?: pes[oa])?(?: unos)? (?:[4-9]\\d(?![\\d.])(?: ?(?:kg|kilos)\\b)?|1[0-2]\\d ?(?:kg|kilos)\\b)(?! ?(?:cc|cv|anos)\\b)`,
      'g',
    ),
    '',
  ],
  // Lo que mide quien va detrás no elige el asiento de quien conduce.
  [
    new RegExp(
      `(?<=\\bmido\\b.*)\\b(mi ${RELATIVE})([^.;|\\d]*) 1\\.\\d\\d?(?=,? (?:que )?(?:va|ira|ir|viaja|viajara) ${BEHIND})`,
      'g',
    ),
    '$1$2',
  ],
  [
    new RegExp(
      `(?<=\\bmido\\b.*)\\b(mi ${RELATIVE},? (?:que )?(?:va|ira|ir|viaja|viajara) ${BEHIND}),? (?:y )?(?:mide )?1\\.\\d\\d?`,
      'g',
    ),
    '$1',
  ],
  [
    /\bpersonas de \d{2,3}(?: ?(?:kg|kilos))? y \d{2,3} ?(?:kg|kilos)\b/g,
    'personas',
  ],
  [/(?<!\bno (?:me )?)\bpaso de (?:los )?\d{2,3} ?(?:kg|kilos)\b/g, ''],
  // La edad de la moto de ahora.
  [
    /\bmi (?:moto|scooter|vespa|harley|naked|trail|custom|deportiva) (?:ya )?tiene (?:ya )?\d+ anos\b/g,
    '',
  ],

  // Lo nuevo que no es la moto.
  [
    /\bde nuevo\b|\bnuev[ao] (?:en|por) (?:el|este|la) (?:foro|web|pagina|grupo|sitio)\b|(?<=\balgo) nuevo para mi\b|\b(?:mi|su|un|el) nuevo (?:trabajo|curro|empleo|piso|barrio|puesto|destino)\b/g,
    '',
  ],
  [/\b(?:la|mi) (?:moto|scooter) actual (?:es|era)\b/g, 'tengo '],
  [/\bcon (?:la|mi) (?:moto|scooter) actual voy [a-z]+\b/g, ''],

  // Preguntar por lo que no se encuentra es buscarlo.
  [
    /(?<!\bsi )\bno (?:encuentro|hay|existen?|teneis|conozco|habra|doy con)\b(?: (?:nada|ningun[oa]?|una?|muchas?|muchos|las|los|bien))*(?! (?:que|manera|forma|problema|prisa|duda|limite|mas remedio)\b)/g,
    '',
  ],
  // Giros con un "no" o un "menos" que no rechaza.
  [
    /\bno (?:me )?(?:estaria|vendria|iria|quedaria|esta|estan) (?:nada )?mal\b|\bpor que no\b|\bsin (?:dudarlo|pensarlo|pensarmelo|lugar a dudas?|duda alguna|ninguna duda)\b|\becho (?:mucho |tanto )?de menos\b|\b(?:no hay )?nada (?:mejor que|como)(?= (?:una?|la)\b)/g,
    '',
  ],
  [
    /\b(cual(?: (?:se|me|es|da|hace|tiene))* [a-z]+ menos) (?=(?:la|una?|el) )/g,
    '$1, ',
  ],

  // Lo que tienen o quieren los demás.
  [
    new RegExp(
      `\\b(?:todos )?mis? ${RELATIVE} (?:me )?(?:prefieren?|quieren?|tienen?|llevan?|buscan?|conducen?|usan?)\\b[^,.;|]*?,? (?:pero|y|aunque) (?=(?:yo|a mi)\\b)`,
      'g',
    ),
    '',
  ],
  [
    new RegExp(
      `\\b(?:todos )?mis? ${RELATIVE} (?:tienen?|llevan?|conducen?|usan?) (?!\\d|[^,.;|]*\\b(?:anos|carnet|a-?[12])\\b)[^,.;|]*(?:,| y| pero) (?=(?:quiero|busco|necesito)\\b)`,
      'g',
    ),
    '',
  ],
  [
    new RegExp(
      `\\bme (?:la )?(?:han robado|robaron|han quitado|quitaron)(?: ${NAMED} (?:(?! (?:y|pero|quiero|busco)\\b)[^,.;|])*)?`,
      'g',
    ),
    '',
  ],
  // La moto de antes.
  [/\bmi (?:anterior|antigua|vieja|ultima) moto (?:es|era|fue)\b/g, 'tenia '],
  [/\b(?:llevaba|conducia|usaba) (?=(?:una?|la) )/g, 'tenia '],
  [
    /\b(?:la|moto) que he (?:probado|llevado|conducido) es (?=(?:la|una) )/g,
    'tengo ',
  ],
  // "He probado la MT-07 y no me gusta" la rechaza; "he probado las dos, ¿cuál?" las compara.
  [
    /\b(?:he )?(?:probado|probe) ((?:la|una) [^,.;|]*?),? (?:y|pero) no me (?:ha gustado|gust[ao]|convenc(?:e|io)|ha convencido)\b/g,
    'no quiero $1',
  ],
  [
    /\bhe (?:probado|llevado|conducido|montado|cogido)(?: en)? ((?:la|una) [^,.;|]*? (?:y|o) (?:la|una) [^,.;|]*?),? (?=(?:y |pero )?(?:no se )?(?:cual|con cual|dudo)\b)/g,
    '$1, ',
  ],
  // "Siempre he llevado naked y quiero otra".
  [
    new RegExp(
      `\\b(?:siempre )?he (?:llevado|tenido) (?:una? )?(${TYPE})\\b[^,.;|]*?,? (?:y )?(?:quiero|busco) otra\\b`,
      'g',
    ),
    'quiero una $1',
  ],
  [
    new RegExp(
      `\\b(?:nunca|no) he (?:tenido|llevado|probado|conducido|montado en)(?: nunca)? (?:una? )?(?=${TYPE}\\b(?!.*\\b${TYPE}\\b))`,
      'g',
    ),
    '',
  ],
  [
    /\b(?:nunca|no) he (?:tenido|llevado|probado|conducido|montado en)(?: nunca)? (?:una? )?(?:moto )(?:tan |muy )?(?:grande|potente|de (?:mas de )?\d+(?: ?cc)?)\b/g,
    'soy principiante',
  ],
  // "Llevo años con ganas de una custom".
  [
    /\bllevo (?:[a-z\d]+ ){1,4}(?:con (?:(?:muchas |unas )?ganas|la idea|el gusanillo|la ilusion|el capricho) de|pensando en|sonando con|queriendo|buscando|mirando) (?:(?:comprar(?:me)?|tener|pillar(?:me)?) )?/g,
    'quiero ',
  ],

  // El carnet que se tiene o se tendrá, y cuándo.
  [/\btengo la suerte de (?:tener )?/g, 'tengo '],
  [
    /\b(?:tengo|me surge) una (?:duda|pregunta|consulta|lista de [a-z]+)\b,?/g,
    '',
  ],
  [
    /\b(?:en (?:una?|dos|tres|\d) (?:anos?|mes(?:es)?)|el (?:ano|mes) que viene|pronto) (?:tendre|tengo|me saco|me sacare) el (?:carnet )?a\b(?!-?[12]| [12]\b)/g,
    '',
  ],
  [/\btendre\b/g, 'tengo'],
  [
    /\b(?:en|para) (?:el )?20[2-9]\d (?=(?:me sac|cumpl|tendre|tengo|empiez|quiero|podre))/g,
    '',
  ],
  [
    /(?<=\b(?:compr[a-z]*|pill[a-z]*|estren[a-z]*)(?: [a-z]+)?) (?:en|para) (?:el )?20[2-9]\d\b/g,
    '',
  ],
  [
    /\bdesde (?:el )?(?:ano )?(?:19|20)\d\d (?=(?:que )?no (?:cojo|monto|conduzco|llevo|toco|he)\b)/g,
    '',
  ],
  [/\bpaso del? a-?1 al? a-?2\b/g, 'carnet a2'],

  // Lo que se paga poco a poco o ya se tiene no es el precio.
  [
    /\b\d+ ?(?:€|euros)? ?(?:mensuales|\/ ?mes|anuales)\b|\b(?:doy |con )?\d+(?: ?(?:€|euros))? de entrada\b|\bme dan (?:unos )?\d+(?: ?(?:€|euros))? por (?:la|mi)\b(?:(?! (?:y|pero)\b)[^,.;|])*/g,
    '',
  ],
  [
    /\b(gastar(?:me|nos)?|presupuesto(?: es)?(?: de)?) ((?:entre|de|unos|hasta|(?:no )?mas de|menos de|como mucho) )?(\d{1,2})(?: (y|a|o) (\d{1,2}))?(?= *(?:$|[,.;|]|(?:para|en|y|pero)\b))/g,
    (_, spend, limit = '', from, link, to) =>
      `${spend} ${limit}${from}000${link ? ` ${link} ${to}000` : ''} euros`,
  ],
  [
    /\bgastar(?:(?:me|nos) lo (?:menos|minimo)(?: posible)?|(?:me|nos)? lo (?:menos|minimo)(?: posible)? en (?=(?:la|una|moto)\b))/g,
    'la mas barata ',
  ],
  [
    /\bno (?:quiero |me quiero )?gast[a-z]* (?:mucho|demasiado|tanto) en (?=seguro|mantenimiento|ruedas|revision|taller|averia|reparacion)/g,
    '',
  ],

  // Medidas de otras partes de la moto.
  [
    /\b\d+ ?(?:l|litros) (?:de )?(?:hueco |capacidad )?(?:bajo el (?:asiento|sillin)|de (?:maletero|baul|cofre|carga|equipaje|hueco))\b/g,
    'maletero',
  ],
  [
    /\b\d+ ?(?:mm|milimetros) de (?=recorrido|suspension|distancia|altura libre|disco|horquilla|barra)/g,
    '',
  ],
  [
    /\b(discos?|horquilla|barras?|recorrido)((?: [a-z]+){0,3}?) de \d+ ?(?:mm|milimetros)\b/g,
    '$1$2',
  ],
  [
    /\b(ruedas?|neumaticos?|llantas?|gomas?)( (?:traser|delanter)[ao]s?)? (?:del?|en) (?:unos )?\d{2,3}(?: ?\/ ?\d+)*(?: pulgadas)?\b(?! ?(?:cc|cv|€|euros))/g,
    '$1$2',
  ],
  [/\bgasolina (?:sin plomo )?(?:del? )?9[58]\b/g, 'gasolina'],
  [
    /\b(revision(?:es)?)\b([^,.;|\d]*) cada \d+(?: ?(?:km|kms|kilometros))?\b/g,
    '$1$2',
  ],
  [/\b100 (?:por|x) 100\b/g, ''],

  // Palabras que aquí significan otra cosa.
  [/(?<=\b(?:que|aunque|cuando|si|no)) monte\b/g, ''],
  [/\b(?:acab|termin|sac|estudi|empiez)[a-z]* la carrera\b/g, ''],
  [/\bpuerto (?=usb\b)/g, ''],
  [/\ben el puerto\b/g, ''],
  [
    /\bcentro de gravedad(?: (?:muy )?baj[ao])?\b|\b(?:de )?alta gama\b/g,
    'gama',
  ],
  [/\bcorra lo justo\b/g, 'tranquila'],
  [/\b(?:que )?corra lo suficiente\b/g, ''],
  [/\b(compr[a-z]+) en linea\b/g, '$1'],
  // La trial solo sirve para saltar piedras: quien viaja con ella quería decir trail.
  [
    /\btrial(?=.*\b(?:viaj|autopista|autovia|carretera|cardan|pasajero|maletas)|(?: de)? (?:[4-9]\d\d|1\d{3})\b)/g,
    'trail',
  ],
  [
    /\bvespa((?: (?!con\b|de\b)[a-z]+)?)( \d+)?((?: (?!con\b|de\b)[a-z]+)?) (?:con|de) (?:marchas|cambio manual|embrague)\b/g,
    'vespa px$2',
  ],
  [/ que (?:una )?(?:moto )?(?:con|de) marchas\b/g, ''],
  [
    new RegExp(
      `\\b(?:no tengo (?:todavia |aun )?(?:el )?(?:carnet )?(?:de )?a)${CLAUSE_END}(?<!\\b(?:a-?[12]|am|b|coche)\\b.*)(?!.*\\b(?:a-?[12]|am|b|coche)\\b)`,
      'g',
    ),
    'solo hasta el carnet a2',
  ],
];

/** Quita de la frase lo que no dice nada de la moto que se busca. */
export const withoutAsides = (text: string) =>
  ASIDES.reduce(
    (rest, [pattern, replacement]) =>
      typeof replacement === 'string'
        ? rest.replace(pattern, replacement)
        : rest.replace(pattern, replacement),
    text,
  );
