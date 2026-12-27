import { THIS_YEAR } from './bikes';
import { type Rewrite, rewrite } from './text';
import { TYPE } from './vocabulary';

const RELATIVE =
  '(?:mujer|marido|novi[oa]|pareja|espos[oa]|hij[oa]s?|herman[oa]s?|amig[oa]s?|padres?|madre|suegr[oa]|cunad[oa]s?|prim[oa]s?|colegas?|vecin[oa]s?|sobrin[oa]s?|alumn[oa]s?|companer[oa]s?)';
const UNIT =
  '(?:cc|c\\.c|cv|caballos|kw|nm|kg|kilos|€|euros?|mil|k|km|kms|kilometros|l|litros|cm|mm|anos)(?![a-z])';
const BEHIND = '(?:detras|atras|de (?:paquete|pasajer[oa]|acompanante))';
const NAMED = '(?:una?|la|las|los|el|mi)';
const CLAUSE_END = '(?= *(?:$|[,.;|]))';
/**
 * Datos de quien conduce que siguen a la moto que ya tiene: "y tengo el A2", "y 4000 euros".
 * El resto describe esa moto: "con 15 CV", "Honda", "que compré en 2015".
 */
const RIDER = new RegExp(
  `\\b(?:y|pero) (?!(?:yo|pesa|tiene|es|era|esta|va|da|gasta|consume|corre|cuesta|vale|costo|funciona|sigue|anda|con|del?|se|otra|muy|la compre|unos|casi|motor|${TYPE}|\\d+ ?(?:cc|cv|caballos|kw|nm|kg|kilos|anos|km|litros))\\b)|(?<!\\bque )\\b(?:(?:tengo|tenemos|mido|peso|soy|somos|vivo|voy|vamos|hago|llevo(?! con)|estoy|busco|quiero|pienso|pensaba|llego)|no (?:llego|alcanzo|me|tengo|quiero|soy|puedo)|me (?:gust|encant|mol|hace falta|muevo|saque|saco|da (?:igual|lo mismo|miedo)|voy))|\\b(?:carnet?|permiso|licencia|presupuesto|el a-?[12]?\\b|(?:el|con) b\\b|a-?[12]\\b)|(?<!\\bde )\\bmis? (?!motos?\\b)[a-z]|(?<!\\b(?:costo|costaron|vale|valio|cuesta|por|pague)(?: (?:unos|casi))? )(?<![\\d.])\\b\\d+ ?(?:€|euros?\\b)`,
);

/**
 * Comentarios sobre uno mismo, sobre otras personas o sobre el día a día, y giros que
 * significan lo contrario de lo que parecen. Ninguno describe la moto que se busca. Las
 * frases entre comillas de este fichero son ejemplos de lo que reconoce cada regla.
 */
const ASIDES: Rewrite[] = [
  [/\bmi [a-z]+ (?:prefiere|quiere) (la [^,.;|]*?),? y yo (?=la )/g, '$1 o '],
  [/\b(?:estoy|voy) (?:muy |bastante )?content[ao] con (?=mi )/g, ''],
  // La edad, aunque falte la palabra "años".
  [
    /\b(tengo|tiene|cumplo|cumple|cumplire|peso|pesa|(?:a |con )?mis) (?:unos )?(\d\d) y pico\b(?! ?(?:cc|cv|€|euros|caballos))/g,
    '$1 $2',
  ],
  [
    /(?<=\b(?:pes[oa]|(?:persona|hombre|mujer|chic[oa]|ti[oa]|piloto) de) \d{2,3}) y pico\b/g,
    '',
  ],
  [/\b(\d+) y pico (?=(?:km|kms|kilometros)\b)/g, '$1 '],
  [
    /\b(tengo|tiene|cumplo|cumple|cumplire|cumplir|(?:a |con )?mis) (?:casi |ya |unos )*([2-9]\d)(?= *(?:$|[,.;|]|(?:y|que|pero|quiero|busco|para)\b))/g,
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
      `\\b(?:soy |es |para )?(?:un |una )?(?:hombre |mujer |persona |senora? |gente |alguien )?mayor(?:es)? de \\d\\d\\b(?: anos)?(?! ?${UNIT})(?<=\\b(?:soy|es|hombre|mujer|persona|senora?|gente|alguien|mayores)\\b.*)`,
      'g',
    ),
    '',
  ],
  [/\b(?:despues de|tras) (?:mas de |casi |unos )?\d+ anos\b(?! con\b)/g, ''],
  // El peso de las personas que van a ir en la moto.
  [
    new RegExp(
      `(?<!\\bmid[eo]\\b.*)\\b(?:y yo|y ella|(?:y )?mi ${RELATIVE})(?: pes[oa])?(?: unos)? (?:[4-9]\\d(?![\\d.])(?: ?(?:kg|kilos)\\b)?|1[0-2]\\d ?(?:kg|kilos)\\b)(?! ?(?:cc|cv|anos)\\b)`,
      'g',
    ),
    '',
  ],
  // La estatura de quien va de pasajero no determina la altura del asiento.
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
  [/^peso (?=(?:unos )?(?:[4-9]\d|1[0-3]\d) ?(?:kg|kilos)\b)/g, 'yo peso '],
  [
    /\bpersonas de \d{2,3}(?: ?(?:kg|kilos))? y \d{2,3} ?(?:kg|kilos)\b/g,
    'personas',
  ],
  [
    /\b(?:no (?:me )?)?paso de (?:los )?(?:[4-9]\d|1[0-2]\d) ?(?:kg|kilos)\b(?: con (?:el )?equipo)?/g,
    '',
  ],
  // La edad de la moto actual.
  [
    /\bmi (?:moto|scooter|vespa|harley|naked|trail|custom|deportiva) (?:ya )?tiene (?:ya )?\d+ anos\b/g,
    '',
  ],

  // Cosas nuevas que no son la moto.
  [
    /\b(?:sin (?:[a-z]+ )?)?(?:carnet|permiso|licencia) nuev[oa]\b|\bde nuevo\b|\bnuev[ao] (?:en|por) (?:el|este|la) (?:foro|web|pagina|grupo|sitio)\b|(?<=\balgo) nuevo para mi\b|\b(?:mi|su|un|el) nuevo (?:trabajo|curro|empleo|piso|barrio|puesto|destino)\b/g,
    '',
  ],
  [/\b(?:la|mi) (?:moto|scooter) actual (?:es|era)\b/g, 'tengo '],
  [/\bcon (?:la|mi) (?:moto|scooter) actual voy [a-z]+\b/g, ''],

  [/\b(?:no quiero )?embrague (?:dur|pesad|suav)[aeo]\b/g, ''],
  [
    /\bno hay (?:muchas? )?[a-z]+ (?:donde vivo|en mi (?:ciudad|zona|pueblo|isla))\b/g,
    '',
  ],
  [/\bdel \d\d? al \d\d? de [a-z]+\b/g, ''],
  // Preguntar por un modelo que no se encuentra equivale a buscarlo.
  [
    /(?<!\bsi )\bno (?:encuentro|teneis|conozco|doy con)\b(?: (?:nada|ningun[oa]?|una?|muchas?|muchos|las|los|bien))*(?! que\b)|(?<=(?:^|[,.;|]) ?)(?:por que no (?:hay|existen?)|no (?:hay|existen?|habra)(?= (?:ningun|una? )|[^,.;|]*[?]))(?: (?:nada de|ningun[oa]?|una?|muchas))?(?![^,.;|]* que (?:me|no)\b)|\bno (?:entiendo|controlo)(?: (?:nada|mucho))? (?:de|sobre)(?: motos)?\b|\bno se (?:nada|mucho) de(?: motos)?\b/g,
    '',
  ],
  // Giros con un "no" o un "menos" que no expresan un rechazo.
  [
    /\bno (?:me )?(?:estaria|vendria|iria|quedaria|esta|estan) (?:nada )?mal\b|\bpor que no (?=una? |la [a-z-]*\d)|\bsin (?:dudarlo|pensarlo|pensarmelo|lugar a dudas?|duda alguna|ninguna duda)\b|\becho (?:mucho |tanto )?de menos\b|\b(?:no hay )?nada (?:mejor que|como)(?= (?:una?|la)\b)/g,
    '',
  ],
  [
    /\b(cual(?: (?:se|me|es|da|hace|tiene))* [a-z]+ menos) (?=(?:la|una?|el) )/g,
    '$1, ',
  ],

  // La moto de otra persona también sirve de referencia.
  [
    new RegExp(
      `\\bmis? ${RELATIVE} (?:tienen?|llevan?) (una? [^,.;|]*?)(?:,? (?:y |pero )?)(?=(?:yo |me )?(?:quiero|busco|gusta|encanta)\\b.*\\b(?:algo|una|otra) (?:asi|mas|menos|igual|parecid|similar))`,
      'g',
    ),
    'tengo $1 y ',
  ],
  // Lo que tienen o quieren otras personas.
  [
    new RegExp(
      `\\b(?:todos )?mis? ${RELATIVE} (?:me )?(?:(?:prefieren?|quieren?)(?! que\\b)|tienen?|llevan?|van?|buscan?|conducen?|usan?)\\b[^,.;|]*?,? (?:pero|y|aunque) (?=(?:yo|a mi)\\b)`,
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
    /\bme (?:han robado|robaron) (?:la|una) ([^,.;|]*?),? (?:y )?no quiero otra(?: igual)?\b/g,
    'no quiero la $1',
  ],
  [
    /\bme (?:han robado|robaron) (?:la|mi|una) ([^,.;|]*?),? (?:y |pero )?(?=(?:quiero|busco) (?:(?:algo|una) (?:mas|menos|parecid|similar)|otra (?:mas|parecid)))/g,
    'tengo una $1, ',
  ],
  [
    /\bme (?:han robado|robaron) (?:la|mi|una) ([^,.;|]*?),? (?:y |pero )?(?:quiero|busco) otra(?: igual)?(?= *(?:$|[,.;|]))/g,
    'quiero una $1',
  ],
  [
    new RegExp(
      `\\bme (?:la )?(?:han robado|robaron|han quitado|quitaron)(?: ${NAMED} (?:(?! (?:y|pero|quiero|busco)\\b)[^,.;|])*)?`,
      'g',
    ),
    '',
  ],
  [/\bitv de (?:la|mi) [^,.;|]*?(?= y |[,.;|]|$)/g, ''],
  [
    /\b(?:hago (?:el )?reparto|reparto|trabajo|me muevo) con (?=una? )/g,
    'tengo ',
  ],
  [/\b(?:la|mi) actual (?:ya )?(?:se )?me [^,.;|]*/g, ''],
  [
    /\ben (?:el|mi) (?:curro|trabajo|taller|pueblo) (?:tienen|hay|llevan) [^,.;|]*/g,
    '',
  ],
  [/\bvengo de (?:tener|llevar|conducir) /g, 'vengo de '],
  [
    /\b(?:despues de|tras) (?=(?:una?|la|mi) [a-z-]*(?: [a-z]+)? ?\d)/g,
    ', vengo de ',
  ],
  [
    /\b(?:queria|me gustaba) (la [^,.;|]*?),? pero no llego(?: bien)?(?: al suelo)?\b/g,
    'no quiero $1, asiento bajo',
  ],
  [
    /\b(?:vengo de|tengo una|tenia una|tuve una|he tenido(?: una)?|paso de) ([a-z]+(?: davidson)?),? (?:y |pero )?(?:ahora )?(?:quiero|busco) (?:otra|cambiar de|una de otra) marca\b/g,
    'que no sea $1',
  ],
  [
    /\b(aparte de|que no sea) (la [^,.;|]*?) (?:y|o) (la [a-z]*-?\d+[a-z]*)\b/g,
    '$1 $2 ni $3',
  ],
  [
    /\balternativas? a (la [^,.;|]*?) (?:y|o) (la [a-z]*-?\d+[a-z]*)\b/g,
    'alternativa a $1, que no sea $2',
  ],
  [
    new RegExp(
      `\\btengo una (${TYPE}),? (?:y |pero )?(?=(?:quiero|busco) (?:algo|una|otra) (?:igual|parecid|similar))`,
      'g',
    ),
    'una $1, ',
  ],
  [
    /(?<=\btengo una .*\b(?:quiero|busco) )una igual\b(?! (?:que|de|a)\b)/g,
    'algo parecido',
  ],
  // En "Scooter 125: NMAX, PCX o XMAX", la cilindrada corresponde a todas.
  [
    /\bscooters? (?:de )?(125|300|350|400|500)(?: ?cc)?[,:]? ((?:(?:la )?(?:nmax|pcx|xmax|forza|burgman|medley|vision|tricity|agility)(?:, | (?:o|y|u|vs) |(?= *$))){2,})/g,
    (_, size, names = '') =>
      names.replace(/[a-z]{3,}/g, (name) => `${name} ${size}`),
  ],
  [/\b(?:mi |la )?ultima moto que (?:tuve|he tenido) (?:fue|era) /g, 'tuve '],
  [
    /\b(?:he tenido|tuve|tengo|tenia) (?:dos|tres|\d|varias|una?) ([a-z]+(?: davidson)?),? y (?:ya )?no quiero (?:otra|mas|ninguna mas|ni una mas)\b/g,
    'no quiero $1',
  ],
  [/\b(algo|lo|uno|una|moto) mi[oa]\b/g, '$1'],
  [
    /(?<!\bno )\b(?:me da(?: mucho)? (?:miedo|respeto)|no puedo con|temo) el peso\b/g,
    'ligera',
  ],
  [
    /(?<!\b(?:anos?|meses|luego|despues) )\b(?:paso|pasar|subo|salto|cambio) al a\b(?! ?-?\d)/g,
    'carnet a',
  ],
  [
    /\b(?:\d+|dos|tres|un)(?: anos?)? (?:de|con) (?:el )?a-?2\b(?=.*\bcarnet a\b)/g,
    '',
  ],
  [/\bsin (?:subir|aumentar) (?:de |la )?cilindrada\b/g, '| cilindrada'],
  [
    /\b(tengo una [^,.;|]*?) para (?:el |la |ir por (?:el |la )?)?(?:monte|campo|ciudad|carretera|viajar|diario|circuito)(?=,? (?:y |pero )?(?:quiero|busco|necesito)\b)/g,
    '$1',
  ],
  [
    /\bse (?:maneja|mueve|apana) con (?=una? )|\bme (?:manejo|apano) con (?=una? )/g,
    'tengo ',
  ],
  [
    /\bpasar(?:se|me)? a (?:una? )?(?:moto )?(?:de |con |las )?marchas\b/g,
    'con marchas',
  ],
  [
    new RegExp(
      `\\b(?:solo )?(?:he encontrado|encuentro|veo|salen) (?:solo )?(${TYPE})(?: [a-z]+){0,4},? pero no me (?:gustan?|convencen?)\\b`,
      'g',
    ),
    'no quiero $1',
  ],
  [/\bsin ([a-z]+) no (?:la|lo|las|me la) quiero\b/g, 'con $1'],
  [/\bsi ?no (?=una? )/g, ''],
  // Los kilómetros, la velocidad y el peso de quien escribe.
  [
    /\b\d+ ?(?:km|kms|kilometros)? de ida(?:,? y (?:otros )?(?:\d+ )?(?:km |kms |kilometros )?(?:de )?vuelta)?\b/g,
    '',
  ],
  [
    /\b(?:vamos|sumamos|rondamos)(?: (?:casi|unos|los|sobre|en|por))* (?:1[2-9]\d|2[0-4]\d)\b(?: ?(?:kg|kilos))?/g,
    'para dos',
  ],
  [
    /\bno (?:suelo pasar|paso) de (?:los |las )?(?:90|1[0-4]0)\b(?! ?(?:cc|cv|kg|kilos|€|euros))/g,
    '',
  ],
  [/(?<=(?:^|[,.;|]|\by) ?)bajo (?=cada\b|todos\b|al?\b|hasta\b)/g, ''],
  [
    /(?<!\bponga )\b(?:los |a los |a )(?:[89]0|1[0-4]0)\b(?: ?(?:km\/h|kmh))?(?= (?:por|en) (?:autovia|autopista)\b)/g,
    '',
  ],
  [
    /\b(?:alguna )?pistas? (?:facil(?:es)?|de tierra|rotas?)\b|\b(?:alguna|por) pistas?\b/g,
    'campo',
  ],
  [
    /(?<!\b(?:corr|lleg|alcan|punta|velocidad|autonomia|mid|consum|asiento)[^,.;|]*)\b((?:no (?:me )?pas(?:e|en|ar)|sin pasar|menos) de (?:los )?(?:1[6-9]0|2[1-4]0))(?= *(?:$|[,.;|]|(?:y|para|que|con|pero)\b))/g,
    '$1 kilos',
  ],
  [/\bcross (?:de )?(65|85)\b(?! ?(?:cc|kg|kilos|cv))/g, 'cross de $1 cc'],
  [
    /\b(?:si puede ser|preferiblemente|mejor) ([a-z]+),? y si ?no,? (?=(?:una? )?[a-z]+ *(?:$|[,.;|]))/g,
    '$1 o ',
  ],
  // Los años de la moto que ya se tiene.
  [
    new RegExp(
      `(?<=\\b(?:(?:tengo|tenia|tuve|llevo|vengo de|vend[io]|cambi(?:o|ar)) (?:una|la|mi)(?= (?:moto|${TYPE})\\b| (?:[a-z]+ )?[a-z-]*\\d| (?!(?:${RELATIVE}|niet[oa]|nin[oa]|nen[oa]|cri[oa]|chic[oa]|duda|edad|peque[a-z]*|ahijad[oa]|chaval[a-z]*)\\b)[a-z]+ (?:de|que tiene|con) )|la mia|mi moto)(?: (?!(?:y|mi|con|para|por|a)\\b)[a-z\\d-]+){0,3}),?(?:(?: (?:que|y|ya))* tiene(?: ya)?| de| con) (?:1?[0-4]|[5-9]|(?<= de )1[5-9]|[2-9]\\d) anos\\b(?! de)`,
      'g',
    ),
    '',
  ],
  [
    /\bcontrol (?:de )?velocidad(?: (?:de )?crucero)?\b|\bcrucero (?:adaptativo|automatico)\b|\bmodo crucero\b|\bcruise control\b/g,
    'control de crucero',
  ],
  [/(?<=\b(?:velocidad|ritmo)) crucero\b/g, ' de crucero'],
  // "Ir a crucero de 120", "mantener un crucero de 120" y "que mantenga 120 de crucero".
  [
    /\b(?:a|mantener|mantenga|aguante) (?:(?:un )?crucero (?:de|a) (?:unos )?(?:[89]0|1[0-5]0)\b(?! ?cc)(?: ?(?:km ?\/ ?h|kmh))?|(?:unos )?(?:[89]0|1[0-5]0)(?: ?(?:km ?\/ ?h|kmh))? de crucero\b)/g,
    'por autovia',
  ],
  [/(?<!\b(?:de|control) )\bcrucer[oa]s?\b/g, 'custom'],
  [
    /\b(?:del|con el|en el) (?:mismo )?(?:estilo|rollo|corte) de (?=(?:la|una) )/g,
    'como ',
  ],
  [
    /\b(?:se )?me (?:queda|ha quedado|hace) (cort[ao]|pequen[ao]|grande) ((?:la|mi) [^,.;|]+)/g,
    '$2 se me queda $1',
  ],
  [/\b(?:muy |demasiado |una )bestia para mi\b/g, 'muy potente para mi'],
  [/\bsin pasar(?:se|me) de peso\b/g, 'ligera'],
  [
    /\b(?:pero )?las? ([a-z]+) se me van? de (?:precio|presupuesto)\b/g,
    ', no quiero $1 ',
  ],
  [
    /\b(?:llevo|he llevado|he tenido) (?:toda la vida|siempre|muchos anos|anos) (?:en|con|de)? ?([a-z]+?)s? (?:y|pero) (?:ahora )?(?:quiero|busco) (?:cambiar de|otra) marca\b/g,
    'que no sea $1',
  ],
  [
    /\blas (bi|mono|tetra|tri)cilindric[ao]s?\b[^,.;|]*?\b(?:me )?(?:vibran|aburren|cansan)(?: (?:mucho|demasiado))?/g,
    'no quiero $1cilindrica',
  ],
  [
    new RegExp(
      `\\bme (?:aburren|cansan|agobian) (?:las |los )?(?=(?:${TYPE}|(?:bi|mono|tri|tetra)cilindric[ao]s?)\\b)`,
      'g',
    ),
    'no quiero ',
  ],
  [
    new RegExp(
      `\\bllevo (?:desde |toda |anos |muchos |\\d+ )[^,.;|]*?\\b(?:en|con) (?:una? )?${TYPE}\\b(?=.*\\b(?:ahora|quiero|busco)\\b)`,
      'g',
    ),
    '',
  ],
  // Se trata de la talla y no de la cilindrada.
  [
    /\bme (?:queda(?:ba)?|hace|viene|esta) (?:muy |un poco )?pequen[ao](?=[^.;|]*\b(?:mido )?1\.[89]\d?\b)/g,
    'me queda baja',
  ],
  // El carnet se va a ampliar o se indica su fecha.
  [
    /\b(?:con )?el (?:carnet )?a-?2 limitad[ao]\b([^;|]*?\bahora (?:ya )?)puedo (?:con )?(?:todo|todas|cualquiera)\b/g,
    '$1carnet a',
  ],
  // En "Mi carnet de coche es de 2008", el año corresponde al carnet.
  [
    /\b(?:((?:el|carnet?|permiso)(?: del?)? (?:a-?[12]?|b|coche)),? (?:es|(?:que )?(?:me )?l[oa] (?:tengo|saque)|sacado)|(?:me )?saque ((?:el )?(?:carnet?|permiso) (?:del? )?(?:b|coche)|el b)) (?:desde|del?|en) (?:(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) (?:del? )?)?((?:19|20)\d\d)\b/g,
    (_, had, got, year) =>
      /(?:b|coche)$/.test(had ?? got) && Number(year) > THIS_YEAR - 3
        ? 'carnet de cochenovel'
        : (had ?? got),
  ],
  [
    /\b((?:el|carnet)(?: de)? (?:a-?[12]?|b|coche)) desde (?:(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) )?(?:del? )?(?:el )?(?:ano )?((?:19|20)\d\d)\b/g,
    // Con el carnet de coche, tener menos de tres años de antigüedad cambia las motos permitidas.
    (_, licence, year) =>
      /(?:b|coche)$/.test(licence) && Number(year) > THIS_YEAR - 3
        ? 'carnet de cochenovel'
        : licence,
  ],
  [
    /\b((?:el|carnet)(?: de)? (?:a-?[12]?|b|coche)) de hace (?:unos |mas de )?(?:[3-9]|\d\d) anos\b/g,
    '$1',
  ],
  // La moto actual no es la que se busca.
  [
    /\bmi moto(?: actual)? es de (?=\d{3,4} (?:y|pero) )(?!(?:19|20)\d\d)/g,
    'tengo una ',
  ],
  [
    /\b(?:mi moto(?: actual)? (?:es del? (?:unos )?(?=\d+ ?(?:cc|anos)\b|(?:19|20)\d\d\b|(?<=del )\d\d (?!cc|cv))|pesa (?:unos )?\d|tiene (?:unos )?(?=\d+ ?(?:anos|cc|cv)\b))|tengo una moto de (?:unos )?\d+ ?(?:anos|cc) )([^,.;|]*?)(?:,| y| pero) (?=(?:ahora )?(?:quiero|busco|necesito) )(?!.*\b(?:igual|lo mismo|eso|parecid[ao])\b)/g,
    // El texto intermedio solo se conserva si aporta otros datos: "y tengo el A2", "y 4000 euros".
    (_, rest) => {
      const at = rest.search(RIDER);
      return at < 0 ? '' : `${rest.slice(at)}, `;
    },
  ],
  [/\b(vibr)[ae]n? (?:nada )?a (?:los )?\d{2,3}\b/g, '$1e'],
  [/\bme (?:siento|veo) [^,.;|]*? en (?:todas )?las \d[^,.;|]*/g, ''],
  [
    /\b(carretera|asfalto) y (?:algo de |un poco de )?pistas?\b|\bpistas? y (carretera|asfalto)\b/g,
    '$1$2 y campo',
  ],
  [/\bpesamos [^.;|\d]*\d+ y \d+(?: ?(?:kg|kilos))?\b/g, 'para dos'],
  [
    new RegExp(
      `\\bmis ${RELATIVE} (?:van|montan) (?:con|en) (?:motos de )?\\d{3,4}\\b|\\bno quiero (?:quedarme atras|ir como (?:todos|los demas))\\b`,
      'g',
    ),
    '',
  ],
  [/\bviajes de (?:unos )?\d+ ?(?:km|kms|kilometros)\b/g, 'viajes'],
  [/\bdar (?:el|un) salto a (?=(?:mas de )?\d)/g, ''],
  [
    /\bllevo (?:un ano|\d+ anos|unos meses|un tiempo|\d+ meses|mucho|poco) con (?=(?:la|una) )/g,
    'tengo ',
  ],
  [
    /\b(?:quiero|voy a|toca) jubilar (?:la|mi) ([a-z]+) y (?:pillarme|comprar(?:me)?|coger(?:me)?|buscar)\b/g,
    'tengo una $1, quiero',
  ],
  [/\bvengo de (?!(?:una?|la|el|mi)\b)(?=[a-z]+[ -]?\d)/g, 'vengo de la '],
  [/\bcon mi chic[oa]\b/g, 'con mi pareja'],
  [
    /\b(?:voy|ir|llevo|llevar)(?: con)? (?:a )?mis? (?:hij|nin|nen|peque)[a-z]*(?: de \d\d?(?: anos)?)?(?= (?:al?|en|de paquete|detras|atras)\b)/g,
    'para dos',
  ],
  [/\b(?:docil(?:es)?|sin (?:locuras|sustos|sobresaltos))\b/g, 'tranquila'],
  [/\b(\d{4,5}) (?:pavos|lereles|pepinos|napos)\b/g, '$1 euros'],
  [/ y (?:ninguna|nada de|cero|poca) experiencia\b/g, ', soy principiante'],
  [/\brutas cortas\b/g, 'rutas'],
  [/\bsolo (?:voy a )?(?:ir )?por asfalto\b/g, 'por carretera'],
  [
    /\b(?:(?:estoy|ya) )*(?:cansad|hart)[oa] de (?:arreglar|reparar|(?:llevar|meter) al taller) (?=(?:la|mi) )/g,
    'tengo ',
  ],
  [/\bmi (?:vieja|antigua|querida) (?=(?!moto\b)[a-z])/g, 'mi '],
  [/\brutas (?:de|con|por) (?=(?:muchas )?curvas\b)/g, ''],
  [
    /\b(?:quiere|le gusta|le mola) una? ([a-z]+) pero (?:a mi )?me parecen? [^,.;|]*/g,
    'que no sea $1',
  ],
  [/\bvolver a (?:cambiar|las) marchas\b/g, 'con marchas'],
  [/\bviene de (?=una? )/g, 'viene, tengo '],
  [/\btengo una? (?:furgo[a-z]*|coche|remolque) y (?=una? )/g, 'tengo '],
  [
    /\biba a por (la [^,.;|]*?),? (?:pero|y) (?:ahora )?dudo\b/g,
    'algo como $1',
  ],
  [
    /\b(?:(?:y|pero|casi|sus|unos) )*\d{3} (?:kilos|kg) (?:son|es) (?:muchos?|demasiados?)\b/g,
    ' pesa mucho',
  ],
  [
    /\bpara (?:hacer )?\d{3} ?(?:km|kms|kilometros) del? tiron\b/g,
    'para viajes',
  ],
  [/\b\d+ ?(?:km|kms|kilometros) (?:de|del) (?:un )?tiron\b/g, ''],
  [
    /\bme cuesta (?:mucho )?(?:mover|manejar|llevar) (?:las )?motos (?:grandes|pesadas)\b/g,
    'ligera',
  ],
  // Su estatura no se tiene en cuenta para el asiento.
  [
    /\byo mido (?=[12]\S* (?:m )?y (?:mi (?:chic[oa]|mujer|marido|novi[oa]|pareja)|ella|el) [12])/g,
    'yo ',
  ],
  [
    /\b(?:llevo|llevar|llevare) (?:detras|atras|de paquete) a mi (?:chic[oa]|mujer|marido|novi[oa]|pareja),? que mide \d[\d.]*(?: ?(?:m|cm|metros)\b)?/g,
    'para dos',
  ],
  [
    /\b(yo|(?<=\b(?:mido|yo(?: mido)?) \d[\d.]*(?: ?(?:m|cm|metros))?,? (?:y )?)(?:mi (?:chic[oa]|mujer|marido|novi[oa]|pareja)|ella|el)|mi (?:chic[oa]|mujer|marido|novi[oa]|pareja)(?= \d{3} y yo \d{3}\b)) 1([4-9]\d)\b(?! ?(?:cc|kg|kilos|cv|anos|me))/g,
    '$1 1.$2',
  ],
  [
    /(?<!\b(?:con|para) )\bmi (?:chic[oa]|mujer|marido|novi[oa]|pareja)(?:,? (?:que )?mide \d[\d.]*(?: ?(?:m|cm|metros))?,? (?:y |que )?(?:va|viene|ira|iria|montara|(?:se )?(?:monta|sube))(?: a (?:ir|venir|montar))?| (?:se )?(?:monta|sube|sentada|montada|viene|ira))? (?:detras|atras|de paquete)\b/g,
    'para dos',
  ],
  [
    /\bmi (?:chic[oa]|mujer|marido|novi[oa]|pareja) (?:vaya|va|ira) [^,.;|]*?(?:detras|atras|de paquete)\b|\bpara mi y (?:para )?mi (?:chic[oa]|mujer|marido|novi[oa]|pareja)\b/g,
    'para dos',
  ],
  [
    /\b(?:volver|pasar(?:me)?) a la gasolina(?: con)?\b/g,
    'que no sea electrica,',
  ],
  [
    /\bme adelantan (?:hasta )?(?:los |las |todos )*[a-z]+/g,
    'se me queda corta',
  ],
  [
    /\b(?:ir|voy) de [a-z]+ a [a-z]+ (?=(?:todos los dias|a diario|cada dia)\b)/g,
    'carretera ',
  ],
  [
    /\bnunca he (?:conducido|llevado|tenido)(?: (?:una?|nada|moto))?(?= *(?:$|[,.;|]))/g,
    'soy principiante',
  ],
  [
    /\btengo ([ab])(?= *(?:$|[,.;|])| (?:y|desde|sin)\b)/g,
    'tengo el carnet $1',
  ],
  [
    /\bno (?:llego|alcanzo|me llega|me da) (?:a|para) mas de (?=\d)/g,
    'como mucho ',
  ],
  [
    /\b(?:ya )?no puedo con (?:asientos|motos) de mas de (?=\d)/g,
    'asiento de menos de ',
  ],
  [/\bconsumo (?:ridiculo|irrisorio|minimo|infimo)\b/g, 'consumo muy bajo'],
  [
    /\b(?:siempre he (?:tenido|llevado)|he tenido siempre) (?:una? )?([a-z]+?)s? y no quiero cambiar de marca\b/g,
    'quiero $1',
  ],
  [
    /(?<=\b(?:tengo|he tenido|tuve|tenia) una? .*)(?<!\bno (?:quiero )?)\b(?:quiero |busco |me apetece )(?:probar |cambiar de |ir a )(?:otra )?marca\b/g,
    'quiero algo de otra marca',
  ],
  [
    /,? ?(?:\by )?\bque (?:valga|sirva|sea|vaya) (?:bien )?(?:para|con|de) [^,.;|]*? no (?:me )?(?:hace falta|importa)\b/g,
    '',
  ],
  [/\b(?:no (?:muy|tan|demasiado)|sin ser (?:muy )?) ?radical\b/g, 'tranquila'],
  [/\b(?:que )?no (?:sea |este |vaya )?limitada\b/g, ''],
  [
    /\b(no (?:quiero )?(?:pas[a-z]* de|llegu?e a) \d+ ?(?:€|euros|cv|kg|kilos|cc)) ni (?:de|a) (?=\d)/g,
    '$1, como mucho ',
  ],
  [
    /\bsin (?:que sea|ser) (?=(?:una |la )?(?!(?:muy|tan|demasiado|de|una?) )[a-z]{4,})(?:una |la )?/g,
    'que no sea ',
  ],
  [
    /\bcon (?:el|la) (consumo|precio|potencia|peso|autonomia) de (?=(?:la|una?) (?!.* y (?:el|la) (?:consumo|precio|potencia|peso|autonomia)\b))/g,
    'con el mismo $1 que ',
  ],
  [
    /\bcon (\d+ ?(?:cv|caballos|cc|kg|kilos|€|euros)) (?:me (?:quedo|quedaria|quedo muy) cort[oa]|no (?:me )?(?:tengo bastante|llega|basta))\b/g,
    'mas de $1',
  ],
  [
    /\b(?:con )?(\d+ ?(?:cv|caballos|cc|kg|kilos|€|euros)) (?:voy (?:muy |mas que )?sobrad[oa]|(?:ya )?(?:es|son|me parecen?) demasiad[oa]s?)\b/g,
    'como mucho $1',
  ],
  [
    /\b(?:quiero )?cambiar de ([a-z]+(?: davidson| guzzi| enfield)?) a otra marca\b/g,
    'que no sea $1',
  ],
  [
    /\b(no quiero (?:ninguna? |una? )?[a-z]+(?: davidson| guzzi| enfield)?) (?:porque|que) [^,.;|]*\b(?:sali|dio|dej|romp|fall)[^,.;|]*/g,
    '$1',
  ],
  [
    /\bme (?:tiran?|echan?) (?:para )?atras (?:el (?:precio|taller|servicio) de )?(?=las? )/g,
    'no quiero ',
  ],
  [
    new RegExp(
      `\\bme (?:gustan|encantan|molan|flipan) (las (?!(?:${TYPE})\\b)[a-z]+(?: davidson| guzzi| enfield)?) pero (?=son\\b)(?:(?=.*(?:[,;|]|\\b(?:quiero|busco|gustaria)\\b))|(?<=[,;|].*))`,
      'g',
    ),
    '$1 ',
  ],
  [
    new RegExp(`\\bme (?:gustan|encantan) las (${TYPE}) pero (?=la )`, 'g'),
    'quiero una $1, ',
  ],
  [
    new RegExp(
      `\\btodas las (${TYPE}) me (?:quedan|parecen|resultan|vienen) (?:muy |demasiado )?altas\\b`,
      'g',
    ),
    'busco una $1 baja',
  ],
  [
    /\b(?:de|con) (?:una? )?(potencia|cilindrada|peso|precio|consumo) (?:parecid[oa]|similar) a(?:l de)? (?=(?:la|una|mi) )/g,
    'con el mismo $1 que ',
  ],
  [
    /\bde (potencia|cilindrada) (?:parecida|similar)\b(?! a)|\bcon es[ae] (potencia|cilindrada|peso|precio|consumo)\b/g,
    'con el mismo $1$2',
  ],
  [
    /\ben (?:el|mi) (?:garaje|trastero|cochera)(?: para [a-z ]+?)?(?= (?:y|pero) |[,.;|])/g,
    '',
  ],
  [/\b(?:y )?(?:hacia|salia|usaba) [^,.;|]*(?=[,.;|] ?(?:pero )?ahora\b)/g, ''],
  [/\ben (?:el )?(?:19|20)\d\d (?=(?:tuve|tenia|compre|me compre) )/g, ''],
  [
    /\b(?:su|un|el) equivalente (?:actual|modern[oa]|de ahora|de hoy)\b/g,
    'algo parecido pero actual',
  ],
  [
    /\b((?:corra|alcance|coja|pille) (?:al menos |minimo |mas de |hasta )?(?:1\d\d|2\d\d))(?= (?:al menos|como minimo|minimo)\b| *(?:$|[,.;|]))/g,
    '$1 km/h',
  ],
  [
    /\bla ([^,.;|]{2,25}?) se (?:me )?(?:va|sale|dispara) de (?:precio|presupuesto)(?= *[,.;|] *\S)/g,
    'no quiero la $1',
  ],
  [
    /\b[lm]e gusta la ([^,.;|]{2,25}?) pero (?:yo )?prefiero (?:que lleve )?(?=una? )/g,
    'no quiero la $1, quiero ',
  ],
  [
    /\b(?:la )?(?:limitacion|restriccion) del? (?:carnet )?(a-?2)(?: (?:durante )?(?:\d+|un|dos) anos?(?: mas)?)?/g,
    'el carnet $1',
  ],
  [
    /\bme saque el (carnet a)(?: en [a-z]+)?\b|(?<=\bel )(carnet a) recien sacado\b/g,
    'tengo el $1$2,',
  ],
  [/\bnunca he viajado en moto\b/g, ''],
  [
    /\b(?:no me hables de|paso de) (?=(?:la|una) (?![^,.;|]* a )[^,.;|]*\d)/g,
    'no quiero ',
  ],
  [/(?<=^|[,.;|] ?)la ([^,.;|]{2,25}?) no la quiero\b/g, 'no quiero la $1'],
  [
    /(?<=^|[,.;|] ?)(la [^,.;|]{2,25}?) y (la [^,.;|]{2,25}?) no(?: me (?:gustan|convencen)| las quiero)?(?= *(?:$|[,.;|]))/g,
    'no quiero $1 ni $2',
  ],
  [
    /\b(?:que )?no (?:sea|salga) mas cara (?:de|que) (\d+)\b(?: ?(?:€|euros))?/g,
    'como mucho $1 euros',
  ],
  [/\bbastante par\b/g, 'mucho par'],
  [/\bcon menos asiento\b/g, 'con el asiento mas bajo'],
  [
    /\b(?:la )?hermana pequena de (la [^,.;|]*?)(?=$|[,.;|]| (?:para|con|que)\b)/g,
    'algo como $1 pero con menos cilindrada',
  ],
  [
    /\b(?:algo )?(?:parecid[oa] a|tipo|como) (?:(?:la|una) )?vespa(?= *(?:$|[,.;|]|pero\b))/g,
    'scooter',
  ],
  [
    /\btipo (?!harley)(?=[^,.;|]* pero (?:que sea )?(?:japones|italian|europe|american|alemana|inglesa))/g,
    'parecida a ',
  ],
  [
    /\bllevo desde (?:hace \d+ anos|(?:19|20)\d\d) con (?:la|una) (?:misma )?(?=[a-z\d])/g,
    'tengo una ',
  ],
  [/\bmi (?:moto )?actual es (?=una )/g, 'tengo '],
  [/\byo (?:voy )?con mi (?=(?:[a-z]+ )?[a-z\d]+,)/g, 'tengo una '],
  [
    /(?<=^|[,.;|] ?(?:y |pero )?)la ([^,.;|]{2,25}?) me (?:esta (?:matando|destrozando|dejando)|la vendieron)\b[^,.;|]*/g,
    'tengo una $1',
  ],
  [/\bllevo toda la vida (?:con|en) (?!una? |la )[^,.;|]*(?=[,.;|])/g, ''],
  [/\b(?:tengo|llevo) \d+ anos (?:de|en) motos?\b/g, ''],
  [/\btengo (?:una )?moto de (?:49|50)(?: ?cc)?\b/g, ''],
  [/(?<=, ?)aire(?= *(?:$|,))/g, 'refrigerada por aire'],
  [
    /,? ?\bporque (?:estoy |ya )*(?:hasta [a-z ]+? de|hart[oa] de|cansad[oa] de|no (?:quiero|soporto|aguanto)) la cadena\b/g,
    ', no quiero cadena',
  ],
  [
    /\b(?:el )?a-?2 (?:me |se )?(?:caduca|acaba|termina|vence)[^,.;|]*? y (?:paso al (?:carnet )?a|carnet a)\b(?!-?\d)/g,
    'tengo el carnet a',
  ],
  [/(?<=\bcarnet a, .*\b(?:tengo|llevo) una [a-z\d -]{2,20}) limitada\b/g, ''],
  [/\bbobber (?:o|y) (?=custom\b)|(?<=\bcustom) (?:o|y) bobber\b/g, ''],
  [
    /\b((?:da|dan|daba|tengo|sufro|con|sin|mucho|el)(?: de)?) vertigo\b/g,
    '$1 miedo',
  ],
  [/\bkm de pistas?\b(?! de carreras)/g, 'km por el campo'],
  [
    /\bme gustan las (?:cafe racer|scrambler)s?(?: y (?:las )?(?:cafe racer|scrambler)s?)?\b/g,
    'quiero una cafe racer',
  ],
  [new RegExp(`\\b(?:puede ser |que sea |sea )?${TYPE} o no\\b`, 'g'), ''],
  [
    /\bautonomia,? (?:de )?(\d{3}) ?km (?:por lo menos|al menos|(?:como )?minimo)\b/g,
    'autonomia de mas de $1 km',
  ],
  [/\b(?:es |son )?demasiado (?:racing|radical|deportiva)\b/g, ''],
  [
    new RegExp(
      `\\bse (?:marea|queja|cansa|duerme) (?:en|de) la ${TYPE}\\b`,
      'g',
    ),
    '',
  ],
  [/(?<=, )en la [^,.;|]{2,20}? me (?:doy|duele|dejo|clavo)[^,.;|]*$/g, ''],
  [
    /\bhe probado (la [^,.;|]*?) y (la [^,.;|]*?) y (?:las dos )?me parec[a-z]* (?:muy )?(?:sos|abur|fe|pesad|lent|car)[a-z]*/g,
    'no quiero $1 ni $2',
  ],
  [/\bla (?:mia|nuestra) es (?=una? )/g, 'tengo '],
  [/\btenemos (?=(?:una?|la) )/g, 'tengo '],
  [/\b(tengo|tuve|tenia) ya (?=una? )/g, '$1 '],
  [/\b(?:me )?he vendido (?=(?:mi|la|una?) )/g, 'vendi '],
  [/(?<=[,.;|] ?)(?:y )?(?:la )?ultima (?=una )/g, 'tuve '],
  [
    /(?<=[,.;|]) ?he (?:llevado|tenido|conducido) (?:la |una )?[a-z\d-]+ y (?:la |una )?[a-z\d-]+(?= *$)/g,
    '',
  ],
  [/\bsoy de l[oa]s que odian? /g, 'odio '],
  [
    /\b(?:le horrorizan?|(?:(?:mi|a mi) [a-z]+ )?(?:odia|detesta|no soporta|aborrece)|(?:le )?tengo (?:mania|tirria|alergia) a) (?=l[ao]s? )/g,
    'odio ',
  ],
  [
    /\b(l[ao]s [a-z]+(?: davidson| guzzi| enfield)?|l[ao]s de [a-z]+) (?:no son lo|no van conmigo|me sobran|no me pegan)\b/g,
    'no quiero $1',
  ],
  [
    /\b(?:me (?:aburren|cansan|agobian|horrorizan)|no quiero|odio) l[ao]s de (?=(?:cadena|correa|cardan)\b)/g,
    'no quiero ',
  ],
  [
    /\bl[ao]s de (cadena|correa|cardan) (?:me (?:parecen|dan|aburren|cansan))[^,.;|]*/g,
    'no quiero $1',
  ],
  [/\bpor los (?:\d0|(?:trei|cuare|cincue|sese)nta)(?= *[,.;|])/g, ''],
  [
    /(?<!\d )\ba (?:mis|los) (?:[3-8]\d|(?:trei|cuare|cincue|sese)nta)(?= *(?:$|[,.;|]|(?:anos|quiero|busco|me)\b))/g,
    '',
  ],
  [
    /\bsin (?:perder|renunciar a|dejar) (?:l[oa]s? |el )?(?=\d cilindros|(?:bi|tri|tetra)cilindric)/g,
    'con ',
  ],
  [
    /\bla (?:moto|refrigeracion) de aire (?:me|se) (?:asa|quema|achicharra|frie|calienta)[^,.;|]*/g,
    '',
  ],
  [
    /\b(tuve|tenia|teniamos) (una? [^,.;|]*?) en (?:los )?(?:(?:19)?[789]0|anos [a-z\d]+)\b/g,
    '$1 $2',
  ],
  [
    /,? ?(?:\by )?(?:las motos|las) pequenas me (?:quedan|vienen|estan) [a-z]+/g,
    '',
  ],
  [/\b(?<=no (?:sea|quiero) (?:la|una) )tipica /g, ''],
  [
    /\bno me gusta(?:n)? (?:como|el|lo que|la forma en que) (?:suena|sonido de|anda|va|frena|diseno de) (?=la )/g,
    'no quiero ',
  ],
  [
    /(?<!\b(?:finales|mediados|principios) (?:de )?)\b(?:de )?los (?:19)?90 o (?:a )?principios de (?:los )?2000\b/g,
    'entre 1990 y 2003',
  ],
  [
    /\bhe visto (una [^,.;|]*? y una [^,.;|]*?) y no me (?:fio|gust|convenc)[^,.;|]*/g,
    '',
  ],
  [
    /\b(?:queria|quiero|pensaba en) una ((?!moto\b)[a-z]+(?: (?:guzzi|davidson|enfield))?|moto guzzi) (?:por [^,.;|]*? )?pero [^,.;|]*, (?:que |hay |busco )*otras marcas (?:llevan|tienen|hay con|con)\b/g,
    'no quiero $1, con',
  ],
  [
    /\bme (?:gust|encant|mol)[a-z]*(?: mucho)?(?: el (?:estilo|rollo|aire) de)? (la [^,.;|]*?),? pero no (?:esa|esta|quiero esa)\b/g,
    'parecida a $1',
  ],
  [
    /\b(?:tuve|tenia) (?:una?|la) ([^,.;|]*?)(?:,| y) [^,.;|]*? pero (?:ahora )?quiero otra cosa\b/g,
    'no quiero la $1',
  ],
  [
    /\b(?:pero )?(?:que )?no sea una (?:bestia|burrada|barbaridad|animalada) de (?=[12]\d\d\b)(\d+)(?: ?(?:cv|caballos))?/g,
    'menos de $1 cv',
  ],
  // La moto anterior.
  [/\bmi (?:anterior|antigua|vieja|ultima) moto (?:es|era|fue)\b/g, 'tenia '],
  [/\b(?:llevaba|conducia|usaba) (?=(?:una?|la) )/g, 'tenia '],
  [
    /\b(?:la|moto) que he (?:probado|llevado|conducido) es (?=(?:la|una) )/g,
    'tengo ',
  ],
  // "He probado la MT-07 y no me gusta" la rechaza, mientras que "he probado las dos, ¿cuál?" las
  // compara.
  [
    /\b(?:he )?(?:probado|probe) ((?:la|una) (?:(?! (?:y|o) )[^,.;|])*?),? (?:y|pero) no me (?:ha gustado|gust[ao]|convenc(?:e|io)|ha convencido)(?: (?:nada|mucho))?(?= *(?:$|[,.;|]|(?:que|y|busco|quiero)\b))/g,
    'no quiero $1',
  ],
  [
    /\bhe (?:probado|llevado|conducido|montado|cogido)(?: en)? ((?:la|una) [^,.;|]*? (?:y|o) (?:la|una) [^,.;|]*?),? (?=(?:y |pero )?(?:(?:no se )?(?:cual|con cual|dudo)|no me decido|no lo tengo claro)\b)/g,
    '$1, ',
  ],
  // En "Siempre he ido en scooter, quiero una naked", el primer tipo no es el que se pide.
  [
    new RegExp(
      `(?<=^|[,.;|] ?|\\by )(?:(?:siempre|ahora|hasta ahora) )*(?:(?:he ido|voy|llevo|ando|me muevo) (?:siempre )?(?:en |con )?|comparto |me (?:canse|he cansado) de )(?:(?:una?|la|mi) )?(?:moto )?${TYPE}\\b(?:(?! (?:pero|y|que) )[^,.;|])*(?=[,;|].*(?:${TYPE}|marchas)| (?:y|pero) (?:ahora )?(?:quiero|busco|me gustaria|necesito|queria) .*${TYPE})`,
      'g',
    ),
    '',
  ],
  [
    new RegExp(
      `(?<=${TYPE}.*[,;|] ?)(?:(?:siempre|ahora|hasta ahora) )*(?:(?:he ido|voy|llevo|ando|me muevo) (?:siempre )?(?:en |con )?|comparto |me (?:canse|he cansado) de )(?:(?:una?|la|mi) )?(?:moto )?${TYPE}\\b(?! (?:que|de))[^,.;|]*`,
      'g',
    ),
    '',
  ],
  [
    new RegExp(
      `(?<=^|[,;|] ?)la ${TYPE} (?:la (?:uso|tengo|dejo|quiero|utilizo)|es) (?:solo )?(?:para|de) [^,.;|]*?(?=$|[,.;|]| (?:y|pero) )`,
      'g',
    ),
    '',
  ],
  // "Siempre he llevado naked y quiero otra".
  [
    new RegExp(
      `\\b(?:siempre )?he (?:llevado|tenido) (?:(?:una?|varias|muchas|dos|tres) )?(${TYPE})\\b[^,.;|]*?,? (?:y )?(?:quiero|busco) otra(?= *(?:$|[,.;|]|(?:de|con|que|mas|menos|para|pero|igual|parecida)\\b))`,
      'g',
    ),
    'quiero una $1',
  ],
  [
    new RegExp(
      `\\b(?:nunca|no) he (?:tenido|llevado|probado|conducido|montado en)(?: nunca)? (?:una? )?(?=${TYPE}\\b(?:,? (?:cual|que) | (?:y|pero) (?:quiero (?:probar|una)|me (?:encant|gust|llam|atra)[a-z]*)\\b))`,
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

  // El carnet que se tiene o se va a tener, y cuándo.
  [/\btengo la suerte de (?:tener )?/g, 'tengo '],
  [
    /\b(?:tengo|me surge) una? (?:duda|pregunta|consulta|dilema|lista de [a-z]+)\b,?/g,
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

  // Un importe que se paga a plazos o que ya se tiene no es el precio.
  [
    /\b\d+ ?(?:€|euros)? ?(?:mensuales|\/ ?mes|anuales)\b|\b(?:doy |con )?\d+(?: ?(?:€|euros))? de entrada\b|\bme dan (?:unos )?\d+(?: ?(?:€|euros))? por (?:la|mi)\b(?:(?! (?:y|pero)\b)[^,.;|])*/g,
    '',
  ],
  [
    /\b(?:unos |hasta )?\d+ ?(?:(?:€|euros) (?:de|en)|en|de(?= gasolina (?:al|a la|cada|por)\b)) gasolina\b[^,.;|]*/g,
    '',
  ],
  [
    /\b(gastar(?:me|nos)?|presupuesto(?: es)?(?: de)?) ((?:entre|de|unos|hasta|(?:no )?mas de|menos de|como mucho) )?(\d{1,2})(?: (y|a|o) (\d{1,2}))?(?= *(?:$|[,.;|]|(?:para|pero|como mucho|maximo|en (?:una?|la))\b|y\b(?! \d)))/g,
    (_, spend, limit = '', from, link, to) =>
      `${spend} ${limit}${from}000${link ? ` ${link} ${to}000` : ''} euros`,
  ],
  [
    /\bgastar(?:(?:me|nos) lo (?:menos|minimo)(?: posible)?|(?:me|nos)? lo (?:menos|minimo)(?: posible)? en (?=(?:la|una|moto)\b))/g,
    'la mas barata ',
  ],
  [
    /\b(?:no|sin) (?:quiero |me quiero )?gast[a-z]* (?:mucho|demasiado|tanto) en (?=seguro|mantenimiento|ruedas|revision|taller|averia|reparacion)/g,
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
    /(?<!\b(?:\d|dos|tres|cuatro) )\b(ruedas?|neumaticos?|llantas?|gomas?)( (?:traser|delanter)[ao]s?)? (?:del?|en) (?:unos )?\d{2,3}(?: ?\/ ?\d+)*(?: pulgadas)?\b(?! ?(?:cc|cv|€|euros))/g,
    '$1$2',
  ],
  [/\bgasolina (?:sin plomo )?(?:del? )?9[58]\b/g, 'gasolina'],
  [
    /\b(revision(?:es)?)\b([^,.;|\d]*) cada \d+(?: ?(?:km|kms|kilometros))?\b/g,
    '$1$2',
  ],
  [/\b100 (?:por|x) 100\b/g, ''],

  // Palabras que en este contexto tienen otro significado.
  [
    /(?<=\b(?:que|aunque|cuando|si|no)) monte\b(?<!\bmas (?:[a-z]+ ){1,2}que monte)/g,
    '',
  ],
  [/\b(?:acab|termin|sac|estudi|empiez)[a-z]* la carrera\b/g, ''],
  [/\bpuerto (?=usb\b)/g, ''],
  [/\ben el puerto\b/g, ''],
  [/\bcentro de gravedad(?: (?:muy )?baj[ao])?\b/g, 'gravedad'],
  [/\balta gama\b/g, 'gama'],
  [/\bcorra lo justo\b/g, 'tranquila'],
  [/\b(?:que )?corra lo suficiente\b/g, ''],
  [/\b(compr[a-z]+) en linea\b/g, '$1'],
  // Una moto de trial solo sirve para superar obstáculos. Quien quiere viajar con ella se refiere a
  // una trail.
  [
    /\btrial(?=.*\b(?:viaj|autopista|autovia|cardan|pasajero|maletas)|(?: de)? (?:[4-9]\d\d|1\d{3})\b)/g,
    'trail',
  ],
  [
    /\bvespa((?: (?!(?:con|de|por|para|algo|y|pero|quiero|busco)\b)[a-z]+)?)( \d+)?((?: (?!(?:con|de|por|para|algo|y|pero|quiero|busco)\b)[a-z]+)?) (?:con|de) (?:marchas|cambio manual|embrague)\b/g,
    'vespa px$2',
  ],
  [/ que (?:una )?(?:moto )?(?:con|de) marchas\b/g, ''],
  [/\bscooters? (?:con|de) marchas\b/g, 'vespa px'],
  [
    /\b(?:moto )?(?:con|de) marchas o (?:una )?scooter\b|\bscooter o (?:una )?(?:moto )?(?:con|de) marchas\b/g,
    '',
  ],
  [
    new RegExp(
      `\\b(?:no tengo (?:todavia |aun )?(?:el )?(?:carnet )?(?:de )?a)${CLAUSE_END}(?<!\\b(?:a-?[12]|am|b|coche)\\b.*)(?!.*\\b(?:a-?[12]|am|b|coche)\\b)`,
      'g',
    ),
    'solo hasta el carnet a2',
  ],
];

/** Elimina de la frase el texto que no describe la moto que se busca. */
export const withoutAsides = (text: string) => rewrite(text, ASIDES);
