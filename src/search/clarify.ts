import { withoutAsides } from './asides';
import { THIS_YEAR } from './bikes';
import { MAX, MIN, YEAR } from './reader';
import { type Rewrite, rewrite } from './text';
import { TYPE } from './vocabulary';

/**
 * Texto que se admite entre un "no" y el límite que niega. En "que no sea BMW de menos de 9000" se
 * niega la marca, mientras que en "no quiero una BMW de más de 9000" se busca una BMW.
 */
const BETWEEN = `((?: (?:${[
  '(?:que|de|a|me|se|la|las|los?|el|una?|gustan?|convencen?|interesan?|algo|nada|otr[ao]|motos?|ni|sean?|ser|es|fuera|teng[ao]|haga|puedo|voy|ir|llevar|hace falta)',
  '(?:asiento|deposito|peso|precio|consumo|potencia|cilindrada)',
  '(?!pesad)(?:cuest|cost|gast|pag|pes|consum|corr|val)[a-z]*',
  '(?<=\\b(?:puedo|salga) )(?:por|con)|salga',
  '(?<=\\b(?:no|ni)(?: l[ao]s?| me)? )(?:quiero|busco|necesito|quisiera|gustaria)',
  '(?<=\\b(?:quiero|busco|nada|gustan?|interesan?|convencen?|sea una?|ni una?)(?: una?| ninguna?| las?| los| nada)?(?: de)? )[a-z\\d]+(?= (?:de|que)\\b)',
  '(?<=\\bnada )con|deja[nr]?',
].join('|')})\\b){0,6}?)`;
const NO = '\\b(?:no|nada|sin|ni|nunca|ningun[oa]?)';
const NUMBER_NEXT = '(?= ?(?:(?:el|las?|los|ano|unos) )*\\d)';
const PASS =
  '(?:pas(?:en?|an?|ar(?:[mst]e)?)|super(?:en?|ar|an?)|sub(?:an?|en?|ir)|exced(?:an?|en?|er)|(?:reb|sobrep)as(?:en?|ar))(?: (?:de|a|los|las))*';
const WITH_UNIT =
  '(?= \\d+ ?(?:cc|c\\.c\\.|cv|caballos|kw|nm|kg|kilos|€|euros?|l|litros|mm|cm|km ?\\/ ?h|kmh|k(?:m|ilometros) por hora)(?![a-z]))';
const AMOUNT = '\\d+ ?(?:cc|cv|caballos|kw|nm|kg|kilos|€|euros?)(?![a-z])';
/** "Menos de 500 no". */
const REFUSED = `(?:${AMOUNT}|\\d{3,5}(?= no(?: (?:quiero|me interesan?|me valen?|me sirven?))? *(?:$|[,.;|])))`;
const NO_AFTER =
  'no\\b(?! me (?:import|molest|asust|duel|preocup))(?= *(?:[,.;|]|$)| (?:quiero|quisiera|necesito|puede|puedo|me)\\b)(?: (?:quiero|quisiera|necesito|puede|puedo|ser|gastar(?:me)?|me (?:interesan?|valen?|sirven?|gustan?)|pagar|llevar))*';
const SURELY_BIKES = new RegExp(`\\b(?:${TYPE}|motos?|cosas)$`);
const REJECTS_BIKE = `\\b(?:no (?:quiero|busco|miro|me (?:gustan?|valen?|van?|molan?|interesan?))|no sean?|no(?=(?: una?)? ${TYPE}\\b)|nada de|descart[a-z]*|sin(?: contar)?|salvo|ni)(?: ni)?`;
const ARTICLE = '(?: (?:una?|l[ao]s))?';
/** Una marca o cualquier otro nombre que se pueda rechazar. */
const NAME =
  '(?!(?:nada|otr|ningun|cualquier|lo|todo|motos?|una?|l[ao]s|algo|de|que|pes|cuest|cost|gast|consum|corr|val|teng|mid|pas)[a-z]*)[a-z]+';
const BOTH_BIKES = new RegExp(`\\b${TYPE}\\b.*${SURELY_BIKES.source}`);
/** "Sin electrónica ni maletas" y "no hago autopista ni viajes" no rechazan motos. */
const NOT_BIKES =
  /^sin\b|\bno sean?\b|\b(?:maletas?|baul|carenados?|cupula|parabrisas|cadena|marchas|embrague|electronica|abs|pasajer[oa]s?|ruidos?|vibraciones|averias|problemas|lujos?|viajes|autopistas?|ciudad)$/;

/** Acciones que una moto realiza en mayor o menor medida. */
const VERBS = '(pese|gaste|consuma|cueste|valga|corra)';

/** "El carnet de coche", "el B" o "el del coche", sin incluir el propio coche. */
const CAR_LICENCE =
  '(?:(?:el |mi |su )?(?:carnet?|permiso|licencia) (?:del? )?(?:coche|b)|(?:el )?b(?![- ]?(?:king|\\d))|el del? coche)\\b';
/** Carnet obtenido hace menos de tres años. */
const LATELY =
  '(?:(?:el |la )?(?:ano|mes|semana) pasad[oa]|est[ea] (?:ano|mes|semana|primavera|verano|otono|invierno)|hace (?:poco|nada|(?:unos |un |\\d+ )?(?:mes|meses|semanas|dias)|(?:un|1|dos|2) anos?(?: y medio)?|menos de 3 anos))';

const WILL_GET_A2 =
  '(?:(?:me )?(?:voy a|quiero|pienso|estoy) (?:sacar(?:me)?|sacando(?:me)?)|me (?:saco|sacare)|voy a por|quiero|me apunto|(?<=\\bhasta que )me saque|estoy sacandome) (?:el |al |ya )*(?:carnet )?(?:de )?a-?2\\b(?: (?:(?:este|el proximo) (?:ano|mes|verano)|el (?:ano|mes) que viene|en (?:un ano|\\d+ (?:anos|meses)|[a-z]+)|pronto)\\b)?';
/**
 * Se excluyen "para cuando lo tenga", las motos de 500 y a quien acaba de obtener el B, porque con
 * el carnet actual no puede llevarla.
 */
const NOT_FOR_LATER =
  '(?!.*(?:\\b(?:tenia|tuve|cochenovel|acab[ao] de)\\b|\\b(?:18|19|20) anos\\b.*\\b(?:b|coche)\\b|\\b(?:b|coche),? (?:desde )?(?:este|hace (?:poco|un|1|dos|2|menos|\\d+ mes(?:es)?))\\b|\\bno tengo (?:ni )?(?:el|carnet)\\b|\\bmoto con el\\b|\\bpara (?:cuando|entonces|despues|el a-?2)\\b|(?<![\\d.])[2-9]\\d\\d\\b(?! ?(?:km|kg|kilos|€|euros|mm))))';

/** Características que se mencionan al describir una moto. */
const LIKED =
  '(?:potent|grand|nuev|modern|rapid|veloc|barat|car|pequen|liger|pesad|alt|baj|viej|antigu|bonit|comod|automatic)[aeo]s?';
const DO_NOT_MIND =
  '\\b(?:no (?:(?:me )?(?:hace falta|importa(?:ria)?)|necesito)|(?:me )?da (?:igual|lo mismo))';

/**
 * Expresar una duda no es rechazar, y una característica indiferente no se pide: "no sé qué scooter
 * comprar", "no hace falta que sea nueva".
 */
const withoutDoubts = (text: string) =>
  text
    .replace(
      /\b(?:el|la) (?:cilindrada|precio|marca|peso|potencia|ano|tipo|consumo|altura|color) (?:no (?:me )?importa|(?:me )?da (?:igual|lo mismo))\b/g,
      '|',
    )
    .replace(
      /\bno me (?:importa|preocupa|molesta) no llegar(?: bien)?(?: con los(?: dos)? pies)? al suelo\b/g,
      '',
    )
    // "Más de 200 kilos no me importa".
    .replace(
      new RegExp(
        `\\b(?:mas de ${AMOUNT}|(hasta ${AMOUNT})),? no me (?:importa|molesta|asusta|preocupa|duele)n?\\b`,
        'g',
      ),
      '$1 | ',
    )
    // "No necesito 100 CV, con 70 me vale".
    .replace(
      /\bno (?:necesito|hacen? falta) (?:los |unos )?\d+ ?(cv|caballos|kw)\b,? (?:con|a partir de) (?:unos |los )?(\d+)(?! ?(?:cv|caballos|kw|cc|cil|\d|kg|kilos|€|euros|anos|km))(?=,| (?:me|sobra|basta|tengo|es|ya|voy)| *$)/g,
      'con unos $2 $1',
    )
    // "No hace falta que tenga más de 100 CV" es un máximo, mientras que "no me importa que pese
    // 250 kilos" no pide nada.
    .replace(
      /\b(no (?:necesito|hace falta)) que (?:tenga|corra|pese|llegue a|haga) (?=mas de \d)/g,
      '$1 ',
    )
    .replace(
      /\bno (?:necesito|(?:me )?hace falta) mas de (?=\d)/g,
      'como mucho ',
    )
    .replace(
      new RegExp(
        `${DO_NOT_MIND}(?: que)?(?: no)?(?: (?:pes|gaste|consum|cuest|valg|hag|llegu|corr|teng|and|sea|con)[a-z]*(?: a| de)?)?(?: (?:mas de|menos de|hasta|unos|los|las))* \\d+(?:[.,]\\d+)? ?(?:cv|caballos|kw|kg|kilos|euros|€|litros?|km ?\\/ ?h|kmh|km|kms|kilometros)(?![a-z])(?: (?:de (?:autonomia|peso)|(?:a los|por) (?:cien|100)(?: km)?|a los 100))?`,
        'g',
      ),
      '|',
    )
    // "Me da igual nueva o usada".
    .replace(
      new RegExp(
        `${DO_NOT_MIND}(?: (?:que|si|sea|es|muy|una|moto))* (?:${LIKED}) o (?:que )?(?:no(?: (?:lo sea|tanto))?|(?:de )?segunda mano|usad[ao]|(?:muy )?(?:${LIKED}))\\b`,
        'g',
      ),
      '|',
    )
    // En "No necesito una moto potente" se descartan la moto y sus características, salvo el tipo.
    .replace(
      new RegExp(
        `${DO_NOT_MIND}(?: (?:que|no|sea|es|tenga|lleve|vaya|el|la|los|las|una?|muy|tan|demasiado|con|de)\\b)*(?: (${TYPE}))?(?:(?: (?:motos?|motor|deposito|asiento|autonomia|precio|peso|consumo|potencia|cilindrada))? (?:(?:poc|much)[ao] |gran )?(?:${LIKED})| (?:poc[ao]|gran) (?:deposito|autonomia|potencia|cilindrada|peso|consumo))\\b(?! (?:o|que(?! sea))\\b)(?: ni (?:(?! (?:pero|quiero|busco|solo)\\b)[^,.;|])*)?`,
        'g',
      ),
      (_, type = '') => `| ${type} |`,
    )
    // "De gasolina, que eléctrica no me convence".
    .replace(
      /\b(electric[ao]s?|gasolina|combustion),? (?:que|y|pero|la|las)(?: (?:de|una?|las?|los))* (?:electric[ao]s?|gasolina|combustion) (?:no\b(?! (?:me importa|se\b|lo tengo claro|me decido|hace falta))|nada\b)[^,.;|]*/g,
      '$1 |',
    )
    // "Eléctrica o gasolina me da igual".
    .replace(
      /(?<!\b(?:mejor|prefiero|mas) (?:una? )?)(?:\b(?:(?:lo mismo )?me da(?: igual| lo mismo)?|da (?:igual|lo mismo)|no me importa|ya|tanto|sea|si|es|que) )*\b(?:electric[ao]s?,? (?:o|que|como|y) (?:de |en |a )?(?:gasolina|combustion|termic[ao])|(?:de )?(?:gasolina|combustion|termic[ao]),? (?:o|que|como|y) electric[ao]s?)\b(?:,? (?:me da igual|no me importa|(?:me )?da (?:igual|lo mismo)|(?:las dos|ambas|cualquiera) me (?:valen?|sirven?)))?/g,
      '|',
    )
    // "Por correa no me importa".
    .replace(
      /(?:\b(?:el|la|que|sea|vaya|por|con|de) )*\b(?:cadena|cardan|correa)(?: o (?:cadena|cardan|correa))? (?:no me (?:importa|molesta|disgusta)|(?:me )?da (?:igual|lo mismo))\b/g,
      '|',
    )
    .replace(
      /\b(?:no (?:lo )?(?:se(?= (?:que|cual|si|bien|muy|mucho|nada|exactamente)\b| *[,.;]|$)|tengo (?:nada |muy |del todo )?(?:claro|decidid[oa]|(?:ni |mucha )?idea)|estoy (?:nada |muy |del todo )?(?:segur[oa]|decidid[oa])|me decido|hay duda)|sin (?:ninguna )?duda)\b(?: (?:de|que|cual|si|sea|entre|muy|mucho|nada|bien|exactamente)\b)*/g,
      '|',
    )
    .replace(
      /(?<!\d ?[a-z€]* )\b(?:no (?:(?:me )?(?:hace falta|importa)|necesito|tiene (?:que|por que) ser|es (?:imprescindible|obligatorio|necesario|indispensable|fundamental)(?= (?:que|el|la|los|las|una?)\b))|(?:me )?da (?:igual|lo mismo)|sin importar(?:me)?)\b(?! (?:mucha|tanta|mas|menos|que (?:pase|supere|suba|baje))\b)(?: (?:que|sea|tenga|lleve|vaya|el|la|los|las|una?|muy|con|de|por)\b)*(?: (?!(?:ni|y|pero|para|con|quiero|busco)\b)[a-z\d]+\b(?! (?:o|que(?! sea))\b))?(?: ni (?:(?! (?:pero|quiero|busco|solo)\b)[^,.;|])*)?/g,
      '|',
    );

const PARTS_OF_DECADE: Record<string, [from: number, to: number]> = {
  principios: [0, 3],
  mediados: [4, 6],
  finales: [6, 9],
};

const OPPOSITE: Record<string, string> = {
  car: 'mas barata',
  pesad: 'mas ligera',
  potente: 'menos potente',
  rapid: 'menos potente',
  alt: 'mas baja',
};

const CYLINDERS = ['un', 'dos', 'tres', 'cuatro', '', 'seis'];
const COUNT = '(\\d|un|dos|tres|cuatro|seis) cilindros?\\b';

/** "Más de 2 cilindros" equivale a 3, 4 o 6. */
const listCylinders = (isAllowed: (count: number) => boolean) =>
  [1, 2, 3, 4, 6]
    .filter(isAllowed)
    .map((count) => `${count} cilindro${count > 1 ? 's' : ''}`)
    .join(' o ');

const cylindersIn = (count: string) =>
  Number(count) || CYLINDERS.indexOf(count) + 1;

/** Los deseos también se expresan en pasado: "que pesara", "que costase". */
const PRESENT: Record<string, string> = {
  fu: 'sea',
  tuvi: 'tenga',
  pesa: 'pese',
  costa: 'cueste',
  gasta: 'gaste',
  consumi: 'consuma',
  corri: 'corra',
  lleva: 'lleve',
  pasa: 'pase',
  llega: 'llegue',
  sirvi: 'sirva',
  hici: 'haga',
  vali: 'valga',
  supera: 'supere',
  queda: 'quede',
};
const PAST = new RegExp(
  `\\b(?!fuera de\\b)(${Object.keys(PRESENT).join('|')})(?:e?ra|e?se)n?\\b(?<!(?:^|[,.;|]) ?fuera)(?<!fuera(?= *(?:$|[,.;|]|(?:y|pero)\\b)))`,
  'g',
);
const WOULD: Record<string, string> = {
  querria: 'quiero',
  necesitaria: 'necesito',
  buscaria: 'busco',
  preferiria: 'prefiero',
};

const UNWANTED =
  '(?:no (?:quiero|quisiera) (?:(?:saber )?nada|ni ver(?:l[ao]s?)?)|no l[ao]s? (?:quiero|puedo)(?: ni (?:ver|regalad[ao]s?|en [a-z]+|de [a-z]+|loc[oa]))?|me (?:da|dan) (?:pereza|miedo|asco|repelus)|ni de cona|ni agua|ni (?:verl[ao]s?|en pintura|regalad[ao]s?|de broma|en broma|en suenos|de lejos|por asomo|con un palo|loc[oa])|ni (?:aparezca|asome|se acerque|me l[ao] nombres?|mentarl[ao]|mencionarl[ao]|mirarl[ao])n?|(?:descartad|excluid|vetad|prohibid|eliminad|tachad|desterrad)[ao]s?|aparte|(?<!\\b(?:de|ir|salir|viajar|viajes|rutas?|campo) )fuera)(?= *(?:$|[,.;|]|(?:y|pero)\\b))';
const DRIVE = '(?:cadena|cardan|correa)';
const MEASURED: Record<string, string> = {
  pese: 'peso',
  gaste: 'consumo',
  consuma: 'consumo',
  cueste: 'precio',
  valga: 'precio',
  corra: 'velocidad',
};
const QUALITY =
  '(?:liger|potent|barat|rapid|comod|pequen|grand|nuev|modern|baj|alt|fiabl|agil|tranquil|manejabl)[aeo]?';
/** Convierte una queja sobre la moto en la característica contraria. */
const WITHOUT: Record<string, string> = {
  peso: 'mas ligera',
  'pesa mucho': 'mas ligera',
  precio: 'mas barata',
  consumo: 'que gaste menos',
  'gasta mucho': 'que gaste menos',
  altura: 'mas baja',
  potencia: 'mas potente',
};
/** Reconoce "Que no pese más que la mía" y "tan ligera como la mía". */
const SAME_AS: Record<string, string> = {
  pese: 'el mismo peso',
  gaste: 'el mismo consumo',
  consuma: 'el mismo consumo',
  cueste: 'el mismo precio',
  valga: 'el mismo precio',
  corra: 'la misma velocidad',
  pesad: 'el mismo peso',
  car: 'el mismo precio',
  liger: 'el mismo peso',
  barat: 'el mismo precio',
  potent: 'la misma potencia',
  rapid: 'la misma velocidad',
};
/** Expresiones para pedir un valor inferior o superior al de otra moto en cada dato. */
const BESIDE: Record<string, [below: string, above?: string]> = {
  precio: ['mas barata'],
  peso: ['mas ligera'],
  consumo: ['que gaste menos'],
  potencia: ['menos potente', 'mas potente'],
  cilindrada: ['mas pequena', 'mas grande'],
};
const UNIT_OF: Record<string, string> = {
  peso: 'kg',
  altura: 'mm',
  asiento: 'mm',
  par: 'nm',
  autonomia: 'km de autonomia',
  potencia: 'cv',
  velocidad: 'km/h',
};
/** Dato que cambia al subir o bajar. */
const STEPS: Record<string, [up: string, down: string]> = {
  peso: ['mas pesada', 'mas ligera'],
  potencia: ['mas potente', 'menos potente'],
  cilindrada: ['mas grande', 'mas pequena'],
};

/** Expresiones para pedir un valor bajo, alto, mínimo o máximo de cada dato. */
const GRADES: Record<
  string,
  [low: string, lowest: string, high?: string, highest?: string]
> = {
  consumo: ['consumo bajo', 'menor consumo'],
  precio: ['barata', 'mas barata'],
  coste: ['barata', 'mas barata'],
  peso: ['ligera', 'mas ligera'],
  asiento: ['asiento bajo', 'asiento mas bajo', 'moto alta', 'mas alta'],
  sillin: ['asiento bajo', 'asiento mas bajo', 'moto alta', 'mas alta'],
  altura: ['asiento bajo', 'asiento mas bajo', 'moto alta', 'mas alta'],
  potencia: ['poco potente', 'menos potente', 'potente', 'mas potente'],
  velocidad: ['poco rapida', 'menos rapida', 'rapida', 'mas rapida'],
  cilindrada: [
    'poca cilindrada',
    'menos cilindrada',
    'gran cilindrada',
    'mas cilindrada',
  ],
  autonomia: ['', '', 'mucha autonomia', 'mas autonomia'],
  deposito: ['', '', 'deposito grande', 'mas deposito'],
  mantenimiento: ['mantenimiento', 'mantenimiento'],
  seguro: ['seguro', 'seguro'],
};
const GRADED = `(?:${Object.keys(GRADES).join('|')})(?: (?:del? )?(?:asiento|sillin|(?:la )?moto|punta|maxima))?`;
const BE = '(?:sea|este|quede|tiene que ser|tenga que ser|debe ser|ha de ser)';
const DEGREE = '((?:(?:lo )?mas |(?:muy|bastante|bien|tan|demasiado|algo) )?)';
const GRADE =
  '(?:(baj[oa]|reducid[oa]|contenid[oa]|ajustad[oa]|pequen[oa]|poc[oa])|alt[oa]|elevad[oa]|grande|buen[oa]|much[oa])(?: posible)?';
const NOT_THAN_ANOTHER =
  '(?! (?:que|de|a) (?:l[ao]s?\\b|una?\\b|mi\\b|el\\b|\\d))';
const grade = (noun: string, isLow: boolean, degree: string) =>
  GRADES[noun.split(' ')[0] ?? '']?.[
    (isLow ? 0 : 2) + (/mas/.test(degree) ? 1 : 0)
  ] || undefined;

/**
 * Convierte cada forma de expresar una idea en la única que leen las demás reglas. Las frases entre
 * comillas son ejemplos del texto que reconoce cada una.
 */
const PLAIN: Rewrite[] = [
  // "Ni custom, scooter ni nada de más de 200 kg".
  [
    new RegExp(
      `(\\b(?:no|ni|nada de|sin)\\b[^,.;|\\d]*\\b${TYPE}), ?((?:una? )?${TYPE}) (?=ni (?:nada|ninguna|otra) (?:de|que) )`,
      'g',
    ),
    '$1 ni $2 ',
  ],
  // "Lo que pase de 9000 euros, descartado".
  [
    /(?:,? y|,)? ?(?:todo )?\blo que (?:(?:pas|sub)[ea]|super[ea]|exced[ae]|([a-z]+) mas)(?: (?:de|l[ao]s))* (\d+(?: ?(?:[a-z]+|€))?),? (?:descartad[oa]|fuera(?! de (?!(?:mi )?presupuesto\b))|tampoco(?! (?:me )?(?:importa|asusta|molesta))|ni (?:loco|de broma|mirarlo|hablar)|no (?:lo|la) (?:miro|quiero)|no(?= *(?:$|[,.;|]))|se me va)\b/g,
    (_, verb = 'sea', limit) => ` | que ${verb} hasta ${limit} | `,
  ],
  [
    /(?<=\b(?:no|descart[a-z]*)\b[^.;|]* y (?:todo )?)lo que (?:(?:pas|sub)[ea]|super[ea]|exced[ae])(?: (?:de|l[ao]s))* (?=\d)/g,
    'lo que sea mas de ',
  ],
  // "No quiero una moto pesada o de más de 8000 euros".
  [
    /(?<=\bno (?:quiero|busco) (?:una? |algo )?(?:motos? )?(?:muy )?(?:pesad|grand|car|viej|antigu)[aeo]s?) o (?=(?:de|que [a-z]+) mas de )/g,
    ' ni ',
  ],
  [
    /\bno (?:quiero|busco|miro) ningun(?:a|o) (?=que (?:pes|cuest|cost|gast|consum|val|teng|mid|pas|suba))/g,
    'no quiero motos ',
  ],
  [
    /(?<=\bno (?:quiero|busco|miro)\b[^,.;|]* mas de \d+(?: ?(?:[a-z]+|€))?) o (?=(?:que )?(?:pes|cuest|gast|valg|teng|consum)[a-z]* mas de |de mas de )/g,
    ' ni ',
  ],
  // "Tenía el A2 y me he sacado el A".
  [
    /\b(?:(?:me saque|he tenido|tenia|tuve) )?el a-?2\b(?: (?:en|desde) (?:el )?20\d\d\b)?(?=[^.;|]*?(?:,| y| pero) (?:(?:ahora|ya|me|por fin) )*(?:tengo|he sacado|acabo de sacar(?:me)?|saque) (?:(?:ya|por fin) )?el (?:carnet )?a\b(?![- ]?[12]\b))/g,
    '',
  ],
  [/\bel (?:carnet )?am no me (?:sirve|vale)\b/g, ''],
  // "Descarto scooters y todo lo que pese más de 180".
  [
    new RegExp(
      `(?:(?<=\\b(?:no|ni|nada|sin|fuera)\\b[^.;|]*) y (?:todo |(?=lo que [a-z]+ mas ))|(?<=\\bdescart[a-z]*\\b[^.;|]*) y (?:todo )?)lo que ([a-z]+) (mas|menos) de${NUMBER_NEXT}(?![^,.;|]*\\b(?:no|ni|asusta|asustan)\\b)`,
      'g',
    ),
    (_, verb, limit) => ` | que ${verb} ${limit === 'mas' ? 'hasta' : 'desde'}`,
  ],
  // "Nada de más de 10 años" y "que no tenga más de un año".
  [
    /\b(?:(?:no (?:quiero|busco|miro) )?nada (?:de|con)|(?:que )?no (?:tenga|pase)) mas de (?:(\d\d?) anos|(?:1|un) ano)\b(?! de (?:carnet|permiso|experiencia|garantia)\b)/g,
    (_, age = '1') => `de menos de ${age} anos`,
  ],
  [
    new RegExp(
      `\\b(${TYPE}|motos?|una) de (\\d) ?(?:o|a|-) ?(\\d\\d?) anos\\b(?! de )`,
      'g',
    ),
    '$1 de entre $2 y $3 anos',
  ],
  // "Scooter de 2000 a 3000" no indica años.
  [
    /\bde (20\d\d) (?:a|y) (\d{4,5})\b(?<!\b20[0-3]\d)(?! ?(?:cc|kms?|kilometros?|rpm))/g,
    'entre $1 y $2 euros',
  ],
  [
    /(?<=^|[,.;|] ?)(?!20\d\d\b)([2-9]\d{3}|\d{5}) (?:max|maximo)\b(?! ?(?:cc|\d))/g,
    'hasta $1 euros',
  ],
  [/(?<=\b\d{2,3}) de (?:velocidad )?punta\b/g, ' km/h'],
  [/\bel a dos\b/g, 'el a2'],
  // Se aplica en primer lugar para que "no quiero una de 5 años o más" se lea como "no quiero una
  // de más de 5 años".
  [
    /(?<!\b(?:garantia|carnets?|permiso|licencia|experiencia|(?:tengo|con) el [ab]-?[12]?)\b(?: (?:de|b|a-?[12]?|coche|moto|oficial))* )\b(tenga|con|de(?: hace)?) (?:unos )?(\d\d?) anos (?:(?:como )?minimo|o (mas|menos))\b(?! de (?:garantia|carnet|permiso|experiencia)\b)/g,
    (_, link, age, limit = 'mas') => `${link} ${limit} de ${age} anos`,
  ],
  [PAST, (_, verb = '') => PRESENT[verb] ?? ''],
  [
    new RegExp(`\\b(?:${Object.keys(WOULD).join('|')})\\b`, 'g'),
    (verb) => WOULD[verb] ?? verb,
  ],
  [/\bpesan? (?=(?:menos|mas) de \d{3}\b)/g, 'pese '],
  // "KTM es la única marca que no quiero", "lo único que no quiero es una KTM".
  [
    /\b(?:l[ao]s? |una? )?([a-z\d-]+)(?: y (?:l[ao]s? )?([a-z\d-]+))? (?:es|son) l[ao]s? unic[ao]s?(?: marcas?| motos?| tipos?)? que no (?:quiero|me gustan?)\b/g,
    (_, one, other) => `no quiero ${one}${other ? ` ni ${other}` : ''}`,
  ],
  [
    /\bl[ao] unic[ao](?: marca| moto| tipo| cosa)? que no (?:quiero|me gusta) (?:es|son)\b/g,
    'no quiero',
  ],
  [/\bno quiero otr[ao] (?!cosa\b|marca\b)/g, 'no quiero '],
  [
    /\b(?:el |mi )?(tope|limite|maximo|minimo) (?:son|es|seria|esta en|serian) (?:de )?(?:los |unos )?(?=\d)/g,
    (_, word) => `${word === 'minimo' ? 'minimo' : 'maximo'} `,
  ],
  // "Más de 150 CV no quiero, menos de 100 tampoco".
  [
    /\b((?:mas|menos) de \d+ ?(cv|caballos|kg|kilos|cc|euros|€) no\b[^,.;|]*?),? (?:y |ni )?((?:mas|menos) de \d+) tampoco\b/g,
    '$1, $3 $2 no',
  ],
  [
    /\b(no|ni) (bajo|subo|paso) de (?=\d)/g,
    (_, no, verb = '') =>
      `${no} ${{ bajo: 'baje', subo: 'suba' }[verb] ?? 'pase'} de `,
  ],
  [
    /\b(?:la que (?:tengo|llevo|conduzco)(?: ahora| actualmente)? es|mi (?:actual )?moto(?: actual| de ahora)? es|(?:ahora |actualmente )(?:conduzco|monto|voy con|uso)) (?=(?:una?|la) )/g,
    'tengo ',
  ],
  [
    /(?<!\b(?:da|pese|gaste|consuma|cueste|valga|corra) )\b(?:igual que|identica a|clavada a|calcada a|lo mismo que) (?=(?:la|el|una?|mi)\b[^,.;|]*,? pero\b)/g,
    'como ',
  ],
  // "Por correa mejor que por cadena".
  [
    new RegExp(
      `\\b(?:(?:por|con|de) (${DRIVE}),? mejor que|(?:prefiero|mejor|me gusta mas) (?:(?:por|con|de|la|el) )?(${DRIVE}(?: o ${DRIVE})?) (?:que|a)) (?:(?:por|con|de) )?(?:(?:la|el) )?${DRIVE}(?: o ${DRIVE})?\\b`,
      'g',
    ),
    (_, first, second) => `, si puede ser ${first ?? second},`,
  ],
  [
    /\b(\d) cilindros (o|y) (\d)\b(?! ?(?:cil|cc|cv|\d|mil|anos|litros|euros|€|plazas|marchas|velocidades|ruedas))/g,
    '$1 cilindros o $3 cilindros',
  ],
  [/\bmas de (?=(?:caballos|cv|potencia|par|motor)\b)/g, 'mas '],
  [
    /\b(\d{2,4}) ([a-z]{3,}) (vs|contra) (?:la )?(\d{2,4})(?= *(?:$|[?,.;|]))/g,
    '$1 $2 $3 $4 $2',
  ],
  // "Naked, las custom fuera" sin la coma, y "naked y las custom fuera".
  [
    new RegExp(
      `(?<=(?:^|[,.;|]) ?(?:(?!(?:y|o|e|u|ni|no|que|pero|de|a|con|por|l[ao]s?|el)\\b)[a-z\\d-]+ ){1,3})(?=(?:y )?(?:el|l[ao]s?) (?:(?!(?:y|o|e|u|ni|no|que|pero)\\b)[a-z\\d-]+ ){1,4}${UNWANTED})`,
      'g',
    ),
    ', ',
  ],
  // "De cadena no quiero saber nada", "Honda ni de coña".
  [
    /\bno quiero (?:saber nada|(?:ni )?oir hablar)(?: mas)? (?:del?|con)\b/g,
    'no quiero',
  ],
  [
    new RegExp(
      `(?<=(?:^|[,.;|]) ?(?:(?:y|pero) )?)(?:(?:de|a|con|por) )?((?:(?!(?:y|o|e|u|ni|no|que|pero|tengo|quiero|busco|para)\\b)[a-z\\d-]+ ){1,4}?),? ?(?:es que |que )?${UNWANTED}`,
      'g',
    ),
    'no quiero $1',
  ],
  [
    new RegExp(
      `\\b(?:(?:de|a|con|por) )?(?:(?:el|las?|los|una?) )?([a-z\\d-]+(?: (?:y|o|ni) (?:(?:de|a|con|por) )?(?:(?:el|las?|los|una?) )?[a-z\\d-]+)?),? ${UNWANTED}`,
      'g',
    ),
    (_, names = '') =>
      `no quiero ${names.replace(/ (?:y|o|ni) (?:(?:de|a|con|por) )?/, ' ni ')}`,
  ],
  [
    /\bme parecen? (?:muy |demasiado |un poco )?(?:car|fe|incomod|horribl|aburrid)[aeo]s? (?=(?:las?|los|el) )/g,
    'no quiero ',
  ],
  // "Las BMW son caras", "las custom me aburren".
  [
    /\b(?:las|los) (?!(?:motos?|ruedas|piezas|marcas|cosas|revisiones|viajes|precios|modelos|demas|otras|que)\b)([a-z-]+(?: davidson| guzzi| enfield)?) (?:me (?:aburren|cansan|quedan (?:muy )?(?:grandes|pequenas|altas)|parecen (?:muy )?(?:fe|mal|car|incomod|aburrid|pesad|peligros)[a-z]*)|(?:son|estan) (?:(?:muy |demasiado |un poco |bastante )?(?:car|horribl|horroros|fe|incomod|aburrid|lent|peligros|delicad)[a-z]*(?: para mi)?|(?:muy|demasiado) (?:alt|pesad|grand)[a-z]*(?: para mi)?|(?:alt|pesad|grand)[a-z]* para mi)|me (?:matan|destrozan|machacan|revientan) (?:la|el|las|los) [a-z]+|no van conmigo|no son para mi|se (?:rompen|averian|estropean)(?: (?:mucho|bastante|siempre))?|(?:(?:gastan|cuestan|pesan) (?:mucho|demasiado)|corren (?:muy )?poco)|dan (?:muchos |muchas )?(?:problemas|averias|guerra))(?= *(?:$|[,.;|]|y\b))(?!,? (?:(?:pero|aunque)\b|y (?:me|quiero|busco|aun)\b))/g,
    'no quiero $1',
  ],
  [
    /,? pero son (?:muy |tan |demasiado )?carisim[ao]s?\b|,? pero son (?:muy |tan |demasiado )?car[ao]s?\b/g,
    ', barata',
  ],
  [
    /\bno me (?:han?) (?:fallado|dado (?:problemas|guerra|averias|disgustos))(?: nunca| jamas)?\b/g,
    '',
  ],
  // "La Honda no me dice nada".
  [
    /(?<=(?:^|[,.;|]) ?(?:(?:y|pero) )?(?:(?!(?:y|o|e|u|ni|que|pero|ya|pues|si|yo|porque|aunque|como|dinero|peso|altura|mujer|marido|novi[oa]|padres?|madre)\b)[a-z\d-]+ ){1,5})no me (?:(?:llam|atra|motiv|enamor|entusiasm|apetec|encaj|cuadr|entr|mol|pon|pint|seduc|emocion|transmit|tir|ilusion|agrad|satisfac|inspir|dic|hac|acab|termin|conven|chifl|flip|encant|despiert|peg)[ae]n?|va?n|(?:acab|termin)an? de [a-z]+|result[ae]n? (?:muy )?(?:comod|practic|agradabl|bonit|util|facil)[a-z]*|parecen?(?! (?:mal|fe[ao]|car[ao]|incomod|pesad|peligros))|dan? confianza|fio)(?: [a-z]+){0,4}(?= *(?:$|[,.;|]))/g,
    'no',
  ],
  [
    /\bde (?:l[ao]s? )?([a-z\d-]+) (?:y|o|ni) (?:de )?(?:l[ao]s? )?([a-z\d-]+),? (?:nada|no)(?= *(?:$|[,.;|]))/g,
    'no quiero $1 ni $2',
  ],
  [
    new RegExp(
      `\\bpaso (?:de la|del) (?=${DRIVE}\\b)|\\b(?:que )?no (?:vaya|sea|funcione|tire|lleve transmision) (?:con|por|de|a) (?=${DRIVE}\\b)`,
      'g',
    ),
    'no quiero ',
  ],
  // "Si es Triumph, mejor", "con cardán, pero no es imprescindible".
  [
    /\bsi (?:es|fuera|sea|lleva|tiene|viene|trae|puede ser)(?: con)? (?!posible\b)([^,.;|]+?),? (?:mucho )?mejor(?: que mejor)?(?= *(?:$|[,.;|]|(?:y|pero)\b))/g,
    'si puede ser $1',
  ],
  [
    /\bsi (pes[ae]|gasta|consume|cuesta|corre|hace) ([^,.;|]+?),? (?:mucho )?mejor(?= *(?:$|[,.;|]|(?:y|pero)\b))/g,
    'si puede ser que $1 $2',
  ],
  [/\bsi pudiera ser\b/g, 'si puede ser'],
  [
    /([^,.;|]*?)(?:,? (?:pero|aunque|y))?,? (?:tampoco|no) es (?:algo )?(?:imprescindible|obligatorio|necesario|indispensable|fundamental|excluyente)\b/g,
    (_, wish = '') =>
      /si puede ser|a (?:poder ser|ser posible)|preferi/.test(wish)
        ? wish
        : wish.replace(
            /(?:^|(?<= ))(?:me gustaria (?:que )?|prefiero |quiero )?((?:(?<=(?:gustaria|que|prefiero|quiero) )|(?:con|que (?:sea|fuera|tenga|lleve)|sea|de) )[^,.;|]*)$/,
            ', si puede ser $1',
          ),
  ],
  [
    new RegExp(
      `[,;] ?(?:y )?(?:mejor|preferible|idealmente|(?:lo )?ideal|(?:con )?preferencia por) (?!(?:${TYPE}|una?|si|que|para|de)\\b)([a-z]+(?: ${DRIVE}| (?:o|u) [a-z]+)?)(?= *(?:$|[,.;|]))`,
      'g',
    ),
    ', si puede ser $1',
  ],
  // "Bajar de peso", "la hermana mayor".
  [
    /\b(subir|bajar)(?:le)? (?:un poco )?(?:de|el|la) (peso|potencia|cilindrada)\b/g,
    (_, way, quality = '') => STEPS[quality]?.[way === 'subir' ? 0 : 1] ?? '',
  ],
  [
    /\b(?:la|su) herman(?:a|ita) (mayor|grande|pequena|menor)\b( de\b)?/g,
    (_, size = '', of) =>
      `algo mas ${/mayor|grande/.test(size) ? 'grande' : 'pequena'}${of ? ' que' : ''}`,
  ],
  // "Menos CV que la V4 pero más que la V-Strom".
  [
    /\b(mas|menos) ([a-z]+) que ((?:la|el|una?|mi) [^,.;|]+?),? (pero|y) (mas|menos) que (?=(?:la|el|una?|mi)\b)/g,
    '$1 $2 que $3 $4 $5 $2 que ',
  ],
  [/(\d ?(?:km|kms|kilometros)) (?=autonomia\b)/g, '$1 de '],
  [/\baguant[ea] (?=\d+ ?(?:km|kms|kilometros)\b)/g, 'haga '],
  // "La Hornet 750 o la vieja 600", "¿la 390 Duke pesa más que la 125?".
  [
    /\b(o|y|vs|contra) (?:la|una) (?:viej|antigu|nuev|actual|anterior)[ao]? (?=\d{2,4}\b)/g,
    '$1 la ',
  ],
  [
    /^[¿ ]*(?:la|el|una) ([^,.;|]*\d[^,.;|]*?) (es|pesa|gasta|consume|corre|cuesta|tiene) (mas|menos)( [a-z]+)? que (?:la|el|una) (\d{2,4})[ ?]*$/g,
    '$1 vs $5, la que $3 $2$4',
  ],
  // "220 de peso", "800 de altura", "peso 200".
  [
    /(?<![\d.])(\d{2,4}) de (peso|altura|asiento|par|autonomia|potencia|velocidad)(?: (?:de(?:l)? asiento|punta|maxima|motor))?\b/g,
    (all, value = '', quality = '') => {
      if (UNIT_OF[quality] !== 'mm') return `${value} ${UNIT_OF[quality]}`;
      if (/^[6-9]\d$/.test(value)) return `${value} cm de asiento`;
      return /^[6-9]\d\d$/.test(value) ? `${value} mm` : all;
    },
  ],
  [
    /\bpeso (?:de )?(?:unos )?(1[4-9]\d|[23]\d\d)\b(?! ?(?:kg|kilos|cm))/g,
    'de $1 kg',
  ],
  // Cuando una eléctrica "hace 150", se trata de los kilómetros por carga.
  [
    /(?<=\belectric[ao]s?\b.*)\b(haga|haya|tenga) ((?:mas de |minimo |al menos |unos )?\d{2,3})\b(?! ?(?:km|kms|kilometros|cv|kw|kg|kilos|anos|euros|€|\d))/g,
    '$1 $2 km de autonomia',
  ],
  [
    /\b(?:que )?llegue bien con los pies\b(?: al suelo)?/g,
    'que llegue bien al suelo',
  ],
  [
    /\b(?:de|a) (?:mi|la) ([^,.;|]*?) me (?:gusta|encanta) todo,? (?:menos|salvo|excepto) (?:el|la|que) (peso|precio|consumo|altura|potencia|gasta mucho|pesa mucho)\b/g,
    (_, name, flaw = '') =>
      `tengo una ${name}, quiero algo parecido pero ${WITHOUT[flaw]}`,
  ],
  [
    /(?<=\b(?:touring|turistica|sport turismo|naked|deportiva|custom|trail)\b.*)\b(mas de|minimo|al menos|desde) ([7-9]0|1[0-4]0)\b(?! ?(?:[a-z€]+\b(?<!\b(?:y|pero|para|con|que|hasta|de))|\d))/g,
    '$1 $2 cv',
  ],
  // "Me da pánico que se me caiga".
  [
    /\b(?:(?:me da|tengo|con|y|un poco de|mucho) )*(?:miedo|panico|terror|respeto) (?:a|de|a que|de que|que) (?:se )?(?:me )?(?:cai|caer)[a-z]*(?: (?:la moto|encima|con ella))?\b/g,
    ', ligera',
  ],
  // Que el seguro sea barato no aporta información sobre el precio de la moto.
  [
    /\b(seguro|mantenimiento|taller|revisiones|recambios|repuestos|piezas) (?:que )?(?:(?:no )?(?:sean?|salgan?|cuesten?) )?(?:muy |mas |bastante |tan )?(?:barat|economic|car|asequible)[aoe]?s?\b/g,
    '$1',
  ],
  [
    /\b(?:barat[ao]s?|economic[ao]s?) (?:de|en) (?:seguro|mantenimiento|mantener|asegurar|taller|revisiones|recambios|repuestos|piezas)\b(?: y (?:de|en) (?=(?:consumo|gasolina)\b))?/g,
    (all) =>
      / y (?:de|en) $/.test(all)
        ? 'mantenimiento y consumo bajo '
        : 'mantenimiento',
  ],
  // "Que el consumo sea bajo", "que el precio no sea alto", "que sea baja de peso".
  [
    new RegExp(
      `\\b(?:(?:que|con) )?(?:(?:el|la|un|una) )?(${GRADED}) (?:que )?(no )?(?:me )?${BE} ${DEGREE}${GRADE}${NOT_THAN_ANOTHER}`,
      'g',
    ),
    (all, noun = '', no = '', degree = '', low?: string) =>
      grade(noun, !low !== !no, degree) ?? all,
  ],
  [
    new RegExp(
      `\\b(?:que )?(no (?!${BE} (?:lo )?mas ))?${BE} ${DEGREE}${GRADE} (?:del? |el |la )(${GRADED})\\b${NOT_THAN_ANOTHER}`,
      'g',
    ),
    (all, no = '', degree = '', low = '', noun = '') =>
      grade(noun, !low !== !no, degree) ?? all,
  ],
  [
    /\bno (?:quiero|busco) (?:una? )?(?:alt[oa]s?|elevad[oa]s?|gran(?:des)?) (consumo|potencia|cilindrada|velocidad|precio|peso)s?\b/g,
    (_, noun = '') => grade(noun, true, '') ?? '',
  ],
  [/\bbaj[ao] (?:en|de) (?=(?:consumo|peso|precio)\b)/g, 'bajo '],
  [
    /\b(algo|moto|sea|quiere|y) (?:muy )?baj(?:it)?[oa]\b(?! (?:consumo|precio|mantenimiento|coste|cilindrada|potencia|peso|de)\b)/g,
    '$1 con asiento bajo',
  ],
  // "Naked, baja y barata".
  [/(?<=, ?)baj(?:it)?a(?= *(?:$|[,.;|]|y\b))/g, 'con asiento bajo'],
  [
    /\bprefiero (?:de )?(\d|un|dos|tres|cuatro|seis) cilindros (?:antes que|a|que) (?:de )?(?:\d|un|dos|tres|cuatro|seis)\b(?: cilindros)?/g,
    'si puede ser $1 cilindros',
  ],
  [/\b(?:ahora mismo|actualmente|en la actualidad|hoy por hoy)\b,?/g, ''],
  [
    /\b(?:soy (?:usuari[oa]|duen[oa]|propietari[oa]) de|poseo|estoy con|voy con|uso|monto|conduzco) (?=(?:una?|la) [^,.;|]*(?:\d|,? (?:(?:y|pero) )?(?:quiero|busco|necesito)\b))/g,
    'tengo ',
  ],
  // "He tenido problemas con KTM".
  [
    /\b(?:no|nunca|jamas) (?:he tenido|tuve|tengo) (?:ningun |muchos )?(?:problemas?|averias?) con (?=[a-z])/g,
    '',
  ],
  [
    /\b(?:he tenido|tuve|tengo) (?:muchos |varios |muchas |varias |muy |una )?(?:problemas|averias|disgustos|mala (?:suerte|experiencia)|malas experiencias) con (?!el |mi |las? (?:espalda|rodillas?|cadera|policia|manos?|itv)\b)(?:l[ao]s? |una )?/g,
    'no quiero ',
  ],
  // "He tenido Honda y Yamaha, ahora quiero..." no pide ninguna de las dos marcas.
  [
    /\b(?<!\b(?:no|nunca|jamas) )he (?:tenido|llevado) (?!una? (?:(?! y una? )[^,.;|])*(?:,|$| (?:y|pero) (?:ahora|quiero|busco|necesito|me gustaria)\b)|una? [^.;|]*\d)[^.;|]*?(?=,? (?:(?:y|pero) )?(?:ahora|quiero|busco|necesito|me gustaria)\b)/g,
    '',
  ],
  [/\b(?<!\b(?:no|nunca|jamas) )he tenido (?=una? )/g, 'tenia '],
  // "¿La Duke corre más que la Z400?" pregunta por la velocidad.
  [
    /\bcorre mas que (?=(?:la|una?) [a-z\d-]+(?: [a-z\d-]+)? *[?])/g,
    'mas velocidad que ',
  ],
  // "Que pese como la MT-07", "con lo que cuesta la Z900".
  [
    /\b(pese|gaste|consuma|cueste|valga|corra|mida) (?:como|lo que (?:pesa|gasta|cuesta|corre|mide)) (?=(?:la|una|mi) )/g,
    '$1 lo mismo que ',
  ],
  [
    /\b(?:con|por) lo que (?:cuesta|vale) (?=(?:la|una|mi) )/g,
    'que cueste lo mismo que ',
  ],
  [
    /\b(?:que )?no (pese|gaste|consuma|cueste|valga|corra) mas que (?=(?:la|una|mi) )/g,
    (_, verb = '') => `${SAME_AS[verb]} o menos que `,
  ],
  [
    /\b(?:que )?no (?:sea )?mas (pesad|car)[ao] que (?=(?:la|una|mi) )/g,
    (_, quality = '') => `${SAME_AS[quality]} o menos que `,
  ],
  [
    /(?<!\bno (?:sea |es )?)\btan (liger|barat|potent|rapid)[aeo] como (?=(?:la|una|mi) )/g,
    (_, quality = '') => `con ${SAME_AS[quality]} que `,
  ],
  [
    /\bpor (debajo|encima) de ((?:la|una|mi) [^,.;|]*?) (?:en|de) (precio|peso|potencia|cilindrada|consumo)\b/g,
    (all, way = '', name, noun = '') => {
      const [low, high] = BESIDE[noun] ?? [];
      const wish = way === 'debajo' ? low : high;
      return wish ? `${wish} que ${name}` : all;
    },
  ],
  [/\bno quiero (?:irme|pasarme|subir) (?:a|de) mas de (?=\d)/g, 'hasta '],
  [
    /\bni (?:pagar|gastar(?:me)?) mas de (\d+)\b(?! ?(?:€|euros|mil))/g,
    ', hasta $1 euros',
  ],
  [/\bantes (una? [a-z]+) que (?=una? [a-z]+)/g, 'prefiero $1 antes que '],
  [/\bno quiero cambiar de marca\b/g, 'de la misma marca'],
  [/\bque (?:lleve|tenga|use|compre) (?:mucha|la) gente\b/g, 'mas vendida'],
  [/(\d) u (?=\d)/g, '$1 o '],
  // "Más barata que la que tengo, una Z900".
  [
    /\b(que|a) (?:la|el) (?:moto )?que tengo(?: ahora)?,? (?:que es )?(?:una?|la) (?=[a-z])/g,
    '$1 mi ',
  ],
  [/\bla ([a-z-]*(?: ?[a-z-]*)? ?\d[a-z\d]*) que tengo(?: ahora)?\b/g, 'mi $1'],
  [
    /\bno (?:quiero|busco) (?:una )?(?:moto )?con poca autonomia\b/g,
    'mucha autonomia',
  ],
  [/,? (?:pero )?sin descartar (?=[a-z])/g, ' o '],
  [
    /\baparte de (?:las? )?([a-z-]+),? tambien (?:me gustan?|quiero|busco|miro)(?: las?)?\b/g,
    '$1 o',
  ],
  // "Aparte de potente, que sea ligera" pide las dos características.
  [
    new RegExp(
      `\\baparte de (?:ser |que sea )?((?:muy |una? |la )?(?:${QUALITY}|bonit[ao]|segur[ao]|economic[ao]|practic[ao]|${TYPE}|ciudad|carretera|autopista|campo|viajar)),?(?!.*\\b(?:hay|otr[ao]s?|que mas|que me|recomiend[a-z]*|alternativ[a-z]*)\\b)`,
      'g',
    ),
    '$1,',
  ],
  // "Quiero olvidarme de engrasar la cadena".
  [
    /\b(?:me )?(?:quiero )?(?:que )?(?:me )?olvid(?:ar(?:me)?|e) de (?:(?:engrasar|limpiar|tensar) )?(?=(?:las?|los|el) )/g,
    'que no sea ',
  ],
  [
    /\b(?:aparte de|evit(?:a|ando|ar|o)(?! (?:los |el |tanto )?(?:atasco|trafico))|huyo de|huyendo de|exclu(?:ye|yendo|yo|ir)|descart(?:a|ar)|omit(?:e|iendo)|sin incluir|quita(?:me)?|olvida(?:te de)?|rehuyo|aborrezco) (?=(?:(?:las?|los|el|una?) )?[a-z])/g,
    'que no sea ',
  ],
  [/\btrag(ue|a)\b/g, (_, end) => (end === 'ue' ? 'gaste' : 'gasta')],
  [
    /\b(?:estoy|voy) empezando\b|\bes la primera vez que (?:cojo|llevo|compro|conduzco|monto|voy)(?: en)?(?: una)?(?: moto)?\b|\bjamas he (?:llevado|tenido|conducido|montado|cogido)(?: en)?(?: una)?(?: moto)?\b/g,
    'soy principiante',
  ],
  // "Sin dejar de ser deportiva", "quiero seguir en KTM".
  [
    /\b(?:sin dejar de|(?:que )?(?:no deje de|siga|continue)|(?:quiero |pero )?(?:seguir|continuar)) (?:ser|siendo|(?:en|con)(?: l[ao]s)?)\b/g,
    'que sea',
  ],
  // "De la R6 me mata la postura".
  [
    /\bde (?:la|mi) ([a-z-]*(?: ?[a-z-]*)? ?\d[a-z\d]*) (?=me (?!gusta|encanta|mola)[a-z]+\b)/g,
    'tengo una $1, ',
  ],
  [
    /\b(?:prefiero|mejor|preferiblemente|me gustaria) ([^,.;|]+?),? (?:pero|aunque) (?:(?:si (?:es|son|fuera) [^,.;|]*? )?(?:tampoco|no) (?:pasa nada|me importa|hay problema)|(?:me vale|no (?:descarto|me cierro a)) (?:otr|cualquier)[a-z]*)/g,
    'si puede ser $1',
  ],
  // "Menos las de cadena".
  [
    new RegExp(
      `(?<=^|[,;|] ?|\\b(?:trail|naked|custom|deportiva|scooter|touring|una|moto|cualquiera|todas)s?,? (?:y )?)menos (?:las|los) (?:de |con )?(?=${DRIVE}|motor)`,
      'g',
    ),
    'no quiero ',
  ],
  // "Con las motos pequeñas parezco un oso".
  [
    /\b(?:con|en|encima de) (?:las |una )?(?:motos? )?pequenas? (?:parezco|voy|estoy|me siento|no (?:quepo|entro))\b(?: (?!(?:y|pero|quiero|busco)\b)[a-z]+)*/g,
    'moto grande',
  ],
  // "Que no sea la MT-07, la Z650 ni la SV650" descarta todas.
  [
    /(?<=\bno [^.;|]*\b(?:la|el) [^,.;|]+), (?=(?:(?:la|el) [^,.;|]+, )*(?:la|el) [^,.;|]+ ni (?:la|el) )/g,
    ' ni ',
  ],
  // "No me gustan la MT-07, la Z650 y la V-Strom" también las descarta todas.
  [
    /\bno me [a-z]+n (?:la|el) (?:(?! (?:pero|aunque|sino|y (?!(?:la|el)\b))\b)[^,.;|])+(?:, (?:la|el) (?:(?! (?:pero|aunque|sino|y (?!(?:la|el)\b))\b)[^,.;|])+)* y (?:la|el) (?=[^,.;|])(?![^,.;|]* si\b)/g,
    (list) => list.replace(/(?:,| y) (?=(?:la|el) )/g, ' ni '),
  ],
  // "En las naked voy encogido" pide otro tipo de moto.
  [
    new RegExp(
      `\\ben (?:las|los) (?=(?:${TYPE}) (?:voy|me siento) (?:muy |un poco )?(?:encogid|apretad|incomod)[ao]\\b)`,
      'g',
    ),
    'no quiero ',
  ],
  // Con el A1, la moto puede parecer grande, pero no serlo.
  [/\bque parezca una moto (?:mas )?grande\b/g, 'que parezca grande'],
  [
    /\band[ea]n? (?=(?:a )?(?:mas de |unos )?(?:[89]\d|1\d\d|2\d\d)\b(?! ?(?:cv|caballos|cc|kg|kilos)))/g,
    'corra ',
  ],
  [
    /\bcorra (?:a )?(?:unos )?(1\d\d|2\d\d)\b(?! ?(?:[a-z€]+\b(?<!\b(?:y|pero|para|con|que))|\d))/g,
    'llegue a $1 km/h',
  ],
  [
    /\b([2346]|dos|tres|cuatro|seis) (?:cil(?:indros)? )?en linea\b/g,
    '$1 cilindros en linea',
  ],
  [/\btricilindros?\b/g, '3 cilindros'],
  [/\bmono (?=de \d)/g, '1 cilindro '],
  [/\b(una|moto) trialera\b/g, '$1 trial'],
  [/\b(?:por|con|de) eje\b/g, 'por cardan'],
  [
    /\b(la|las) ([a-z]+) (?:mas grande|con mas cc)\b(?! (?:que|de)\b)/g,
    '$1 $2 de mas cilindrada',
  ],
  [/\b(la|las) ([a-z]+) con menos altura\b/g, '$1 $2 mas baja'],
  // "Una Panigale V2, no la V4" y "Z900 pero no la RS".
  [
    /\b(panigale|multi(?:strada)?|streetfighter)( v-?[24])?,? (?:pero )?no (?:quiero |busco |me gusta )?la (v-?[24])\b/g,
    (_, name, version = '', other) =>
      `${name}${version}, no quiero ${name} ${other}`,
  ],
  [
    /\b(z-? ?(?:650|900)|s ?1000|cbr-? ?(?:600|1000)|tracer (?:9|900)|mt-? ?(?:09|10)|street triple|gs(?: \d{3,4})?|\d{3,4} gs)( ?(?:x?r|f|gt))?,? (?:pero )?no (?:quiero |busco |me gusta )?la (rs|gt|rr|sp|adventure)\b/g,
    (_, name, version = '', other) =>
      `${name}${version}, no quiero ${name} ${other}`,
  ],
  [
    /(?<=[a-z\d]),? (?:pero )?no la (?:v-?[24]|rs|gt|rr|sp)(?= *(?:$|[,.;|]))/g,
    '',
  ],
  [
    /\b(no (?:quiero |busco |sea )?|ni |nada de |sin )(?:(?:una?|las?|los|el) )?v-?[24]s?\b/g,
    '$1motor en v',
  ],
  // "Harto de engrasar la cadena".
  [
    /\b(?:(?:estoy |por)?(?:hart|cansad|aburrid)[oa] de|paso de|no quiero|sin(?: tener que)?|odio|no me gusta) (?:andar |estar )?(?:engras|limpi|tens|ajust|cambi|manten)(?:ar|er|ando|iendo)(?:la)? (?:la |una )?cadena\b/g,
    'no quiero cadena',
  ],
  [/(?<=\S,? (?:y )?)a(?=[ .]*$)(?<=\b(?:y|,) a)/g, 'carnet a'],
  [/\bnada de (\d{3}) ?(kg|kilos)\b/g, 'menos de $1 $2'],
  [
    /(?<=\d ?(?:km|kms|kilometros) )sin (?:cargar|recargar|enchufar)(?:la)?\b/g,
    'de autonomia',
  ],
  [
    /\bpes(a|aba) (?:un quintal|una tonelada|una burrada|lo suyo)\b/g,
    'pes$1 mucho',
  ],
  [/\bcroser[ao]\b/g, 'cross'],
  [/\bfacilit[ao]s?\b/g, 'facil'],
  [/(?<!\bme )\btir[ae] mas\b(?! (?:a|hacia)\b)/g, 'es mas potente'],
  // El carnet de coche no permite llevar una 125 hasta los tres años de antigüedad.
  [
    new RegExp(
      `\\b(?:(?:(?:llevo|tengo desde hace|hace) (?:menos de 3|casi 3|un|1|2|dos)|menos de 3) anos?(?: y (?:medio|pico))?|llevo (?:unos )?(?:(?:[12]?\\d|3[0-5]) )?mes(?:es)?) (?:con |que (?:tengo|me saque) )${CAR_LICENCE}`,
      'g',
    ),
    'carnet de cochenovel',
  ],
  [
    new RegExp(
      `\\b(?:tengo desde hace (?:un|1|2|dos) anos? |desde hace (?:un|1|2|dos) anos? tengo |me faltan? [^,.;|]*? para los (?:3|tres) anos (?:de|con) |(?:aun |todavia )?no (?:(?:llego a(?: los)?|tengo|llevo) (?:los )?(?:3|tres) anos (?:de|con)|hace (?:3|tres) anos que tengo) )${CAR_LICENCE}`,
      'g',
    ),
    'carnet de cochenovel',
  ],
  // La moto actual: "llevo años con una 883", "de la Vespa 300 quiero pasar a...".
  [
    /\bllevo (?:ya )?(?:(?:casi|unos|varios|muchos|bastantes|un|una|dos|tres|cuatro|cinco|media|toda la|\d+) )*(?:anos?|mes(?:es)?|semanas?|vida|temporadas?|(?:mucho |bastante )?tiempo)(?: ya)? con (?:(?:el|la|mi) )?(?=(?:carnet|a-?[12]?|una?)\b)/g,
    (words) => (/(?:el|la|mi) $/.test(words) ? 'tengo el ' : 'tengo '),
  ],
  [
    /\b(tengo|conduzco) (?:ya )?(?:desde hace|hace)(?: [a-z\d]+){1,3}? (?=(?:una?|la|mi) )/g,
    '$1 ',
  ],
  [
    /\bde (?:la|una|mi) ([^,.;|]*?\d[^,.;|]*?|[a-z-]+) (?:me )?(quiero|quisiera|gustaria|toca) (?:pasar|saltar|cambiar|subir|ir)(?:me)? a\b/g,
    'tengo una $1, $2',
  ],
  // "Dar el salto desde una CB125R", "pasar de la MT-07 a algo más ligero". Si se cita otro modelo,
  // se comparan.
  [
    /\b(?:quiero |busco |para )?(dar (?:el|un) salto) (?:de|desde) (?=(?:una?|la|mi) )(?!.* a (?:la|una?) [a-z-]* ?\d)([^,.;|]*?\d[a-z\d-]*(?: (?!(?:a|y|de|con|que|para|pero|quiero|busco)\b)[a-z\d]+)*)/g,
    'tengo $2 y quiero $1',
  ],
  [
    new RegExp(
      `\\b(?:pasar|subir|saltar) (?:de|desde) (?=(?:una?|la|mi) (?:[a-z][^,.;|]*\\d|\\d+ [a-z])[a-z\\d ]*? a (?:algo|otra|(?:una? )?${TYPE})\\b)`,
      'g',
    ),
    'cambiar de ',
  ],
  [
    /\b(?:me )?(?:aburr[ei]o?|cans[aeo]|estoy (?:hart|cansad|aburrid)[ao]) (?:ya )?(?:(?:de|con) )?(?:la|mi) (?=[^,.;|]*(?:[,.;|]|\by\b|\bpero\b))/g,
    'tengo una ',
  ],
  [
    /\b(?:algo|una?|la) igual(?=,? (?:pero|y|con)\b)|(?<=\b(?:quiero|busco|gustaria) )lo mismo(?=,? (?:pero|y|con)\b)/g,
    'algo parecido',
  ],
  // Lo que también se admite no se pide.
  [
    /,? ?\b(?:aunque|pero) (?:una?|la|el|las|los)?(?: ?[a-z\d-]+){1,3} tambien (?:me )?(?:vale|valen|sirve|sirven|gusta|gustan|podria valer)\b/g,
    '',
  ],
  [
    /\b(?:prefiero|mejor|preferiblemente) (?:una? )?([^,.;|]+?),? (?:pero|aunque) (?:si no(?: hay)?,? )?(?:me (?:vale|sirve)|acepto|admito|no descarto) (?:tambien )?(?:cualquier|otr)[a-z]*(?: marcas?)?/g,
    'si puede ser $1',
  ],
  [
    new RegExp(
      `\\b(?:(?:mejor|prefiero|me importa mas|que sea|sea|mas|que) )*(?:una )?(${QUALITY})(?: (?:antes|mas))? (?:que|a) (?:(?:que|sea|mas) )*${QUALITY}\\b(?! (?:que|de)\\b)`,
      'g',
    ),
    '$1',
  ],
  [
    new RegExp(
      `\\b(?:que sea )?(?:mas|prefiero) (?:una )?((?:${QUALITY}|${TYPE}|practic[ao])) (?:que|a) (?:una )?${TYPE}(?= *(?:$|[,.;|]|(?:y|pero|para)\\b))`,
      'g',
    ),
    '$1',
  ],
  // "El peso no me asusta" no rechaza ni pide nada.
  [
    /(?:\b(?:el (?:peso|consumo|precio|tamano)|la (?:altura|potencia|velocidad|cilindrada)) )?(?<!\bque )\bno me (?:dan? miedo|asustan?|imponen?|acojonan?|preocupan?)\b(?: (?:el (?:peso|consumo|precio|tamano)|la (?:altura|potencia|velocidad|cilindrada))\b)?/g,
    '',
  ],
  [
    /\b(?:que )?no (?:me )?(?:(?:de|da) miedo|asust[ae]|impon(?:e|ga)|acojon[ae])\b(?! (?:la|el|ir|que)\b)/g,
    'tranquila',
  ],
  [
    /\bno (?:me )?paso de (?:los )?(?=\d)|\bno (?:tenemos|disponemos de|dispongo de) mas (?:de|que) (?=\d)|\b(?:sin|no quiero) (?:irme|irnos|salirme|pasarme|pasarnos) (?:de|a) (?:los |las )?(?=\d)/g,
    'como mucho ',
  ],
  [/\b(sin [a-z]+) (de (?:antes|despues) de) (?=(?:19|20)\d\d\b)/g, '$1, $2 '],
  [
    /(?<=\b(?:vs|versus|contra)\b.*),? (?:y|o) si no,? (?=(?:la|el|una) )/g,
    ' vs ',
  ],
  [
    /\b(?:luego |despues )?(?:me )?(?:sirva|valga)(?: tambien)?(?: para)? cuando (?:me )?(?:saque|tenga) el (?:carnet )?a\b(?!-?\d)/g,
    'sea limitable',
  ],
  // "Que pese parecido", "que no gaste más", "con una potencia similar".
  [
    /\b(pese|gaste|consuma|cueste|valga|corra) (?:lo mismo|parecido|similar|igual|mas o menos (?:igual|lo mismo))\b(?! (?:de|a) \d)/g,
    (_, verb = '') => `con el mismo ${MEASURED[verb]}`,
  ],
  [
    /\bno (pese|gaste|consuma|cueste|valga) (mucho )?mas\b(?! (?:del?|d|q|que)\b| ?\d)/g,
    (_, verb = '', much) =>
      `con el mismo ${MEASURED[verb]} o ${much ? 'algo mas' : 'menos'}`,
  ],
  [
    /\b(?:una? )?(peso|potencia|consumo|precio|velocidad|autonomia|cilindrada) (?:muy )?(?:parecid[oa]|similar)\b(?! a \d)/g,
    'el mismo $1',
  ],
  [/\b(?:el |del )?mismo (?:rollo|estilo)\b/g, 'del mismo estilo'],
  // "Que pueda ir por autopista a 120".
  [
    /\b(?:mantenga|se ponga a|aguante|sostenga) (?:los |unos )?(?:[89]0|1[0-5]0)\b(?: ?(?:km ?\/ ?h|kmh))?(?= (?:en|por) (?:autovia|autopista|carretera)\b)/g,
    'vaya',
  ],
  [
    /(?<=\b(?:ir|vaya|rodar|mantener(?:se)?|circular|crucero|viajar|autopista|autovia|carretera)\b(?:(?! que )[^,.;|\d])*) a (?:unos )?(?:[89]0|1[0-5]0)\b(?! ?(?:cc|cv|kg|kilos|euros|€|\d|km\b(?! ?\/)))(?: ?(?:km ?\/ ?h|kmh))?/g,
    '',
  ],
  // Repostar poco equivale a tener autonomía, y no repostar nunca, a ser eléctrica.
  [
    /\b(\d+ ?(?:km|kms|kilometros)) (?:que )?(?:no|sin) (?:(?:tenga|tener|haya|haber) que )?(?:echar(?:le)? gasolina|repostar)\b/g,
    '$1 de autonomia',
  ],
  [
    /\b(?:que )?(?:no|sin) (?:(?:tenga|tener|haya|haber) que )?(?:estar )?echa(?:r|ndo)(?:le)? gasolina (?:a (?:diario|menudo|cada)|cada|tod[ao]s?|tanto|tan|mucho|continuamente|constantemente|siempre)\b[^,.;|]*|\b(?:(?:que |para )?no (?:quiero )?(?:me |se )?|odio )qued(?:ar(?:me|se)?|e) (?:tirad[oa] )?sin (?:gasolina|combustible)\b[^,.;|]*/g,
    'mucha autonomia',
  ],
  [
    /\b(?:que )?(?:no|sin) (?:(?:tenga|tener|haya|haber) que )?echar(?:le)? gasolina\b/g,
    'electrica',
  ],
  [
    /\b(?:(?:sin|no de) (?:problemas|lios|fallos) (?:de|con)(?: la)?|con) baterias?(?= de litio)|\b(?:sin|no de) (?:problemas|lios|fallos) (?:de|con)(?: la)? baterias?\b/g,
    '',
  ],
  [
    /\b(?:no|sin) gast[a-z]* (?:casi|apenas) (?:gasolina|combustible)\b/g,
    'bajo consumo',
  ],
  [/\bsin contar (?:con )?(?=[a-z])/g, 'que no sea '],
  // "Prefiero dos cilindros, pero no me cierro".
  [
    /\b(?:prefiero|mejor|preferiblemente) ([^,.;|]+?),? (?:pero|aunque) no me cierro\b[^,.;|]*/g,
    'si puede ser $1',
  ],
  // "Tuve una Bandit 600 y una Fazer 600".
  [
    /\b(tengo|tenia|tuve) (una? [^,.;|]*?\d[^,.;|]*?),? y (?:(?:tambien|antes|luego|despues) )?(?=una? [a-z-]+ ?\d)/g,
    '$1 $2, $1 ',
  ],
  [/(?<=\b\d{3}) (?:en|de) (?:orden de marcha|vacio)\b/g, ' kg'],
  [
    new RegExp(
      `\\b(?:cambiar|sustituir) (?:la |el )?${DRIVE} por (?:la |el |una? )?(?=${DRIVE}\\b)`,
      'g',
    ),
    'quiero ',
  ],
  [/\b(anterior|posterior)(es)? al? (?=9\d\b)/g, '$1$2 a 19'],
  [
    /\b(?:una )?(?:motos? )?que no (?:se )?pued[ae] (?=(?:limitar|llevar)\b)(?<=\bno (?:quiero|busco) .*)/g,
    '| que se pueda ',
  ],
  // Quien se está sacando el A no busca una moto de A2.
  [/\b(?:me )?pas(?:o|ar|arme) del? a-?2 al? a\b/g, 'tengo el carnet a, '],
  [
    /\ba-?2\b(?=.*\bya (?:me saco|me he sacado|tengo|saque) (?:el )?(?:carnet )?a\b)/g,
    '',
  ],
  [
    /(?<=\ba-?2\b.*)\b(?:me )?(?:sirva|valga) para (?:los dos|ambos)(?: carnets?)?\b/g,
    'limitable',
  ],
  // Hasta que se obtiene el A2 se aplica el carnet actual, salvo que la moto sea para más adelante.
  [
    new RegExp(
      `^${NOT_FOR_LATER}(.*\\b(?:el|carnet|permiso|tengo|con)(?: (?:carnet|permiso|del?))* (?:a-?1|b|coche)\\b[^;|]*?)(?:[,.]? (?:y|pero|aunque|que|hasta|luego|ahora|me|el ano que viene|en (?:breve|nada|[a-z]+)))*,? ${WILL_GET_A2}`,
      'g',
    ),
    '$1',
  ],
  [
    new RegExp(
      `^${NOT_FOR_LATER}(.*)\\b${WILL_GET_A2},? (?:(?:y|pero|ahora|de momento|por ahora) )*(?=(?:solo )?tengo (?:solo )?(?:el )?(?:carnet )?(?:de )?(?:a-?1|b|coche)\\b)`,
      'g',
    ),
    '$1',
  ],
  [
    /(?<=\b(?:tengo|con) (?:el )?(?:a-?1|b)\b[^;|]*?),? y el a-?2 (?:en|dentro de) (?:un|uno|\d+) (?:anos?|mes(?:es)?)\b/g,
    '',
  ],
  // Hasta que se obtiene el A2 se aplica el A1.
  [
    /(?<=(?<!\b(?:no (?:tengo|quiero|me interesa)|tuve|tenia) (?:el )?)\ba-?1\b[^.;|]*?),? (?:(?:y|pero|para) )?(?:(?:en|dentro de) (?:un|uno|\d+) (?:anos?|mes(?:es)?)|cuando|hasta que|luego|mas adelante)\b(?:(?! (?:saque|cumpli|aprobe|obtuve)\b)[^,.;|])*?\ba-?2\b/g,
    '',
  ],
  [
    new RegExp(
      `\\b(?:me )?(?:(?:saque|he sacado|aprobe) ${CAR_LICENCE} ${LATELY}|acab[ao] de (?:sacar(?:me)?|aprobar) ${CAR_LICENCE}(?! hace))\\b|${CAR_LICENCE}(?: (?:nuevo|reciente|recien sacado|de menos de 3 anos|desde (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?! (?:del? )?\\d|,? (?:(?:de )?hace (?:(?:[3-9]|\\d\\d) anos|muchos|bastantes|varios)|de los)\\b))|,? (?:y )?me lo saque ${LATELY})\\b`,
      'g',
    ),
    'carnet de cochenovel',
  ],
  // Con esa edad no puede tener el carnet desde hace tres años.
  [
    new RegExp(
      `(?<=\\b(?:(?:tengo|tiene|(?<=^|[,.;|] ?|\\bllevar )con|cumpli(?:r|do)|\\b(?:(?:hij|niet|sobrin|herman|prim|chic|novi|amig|alumn|vecin|cunad|novat)[oa]|companer[oa]|chaval[a]?|persona|joven|mujer|hombre|alguien|soy)(?: [a-z]+)? de) (?:18|19|20)(?: anos)?|(?:^|[,.;|] ?)(?:18|19|20) anos(?! con\\b)),? (?:(?:y|con|tengo|tiene) )*)${CAR_LICENCE}(?! del? \\d{4}\\b)(?: ${LATELY}\\b)?`,
      'g',
    ),
    'carnet de cochenovel',
  ],
  [
    /\b(?:(?:carnet?|permiso|licencia) (?:del? )?(?:coche|b)|(?:el|con) b)(?:,? (?:(?:me )?lo )?(?:tengo|saque|sacado) (?:desde|en|del?)| desde|(?<=(?:^|[,.;|] ?|\b(?:tengo|tiene|mi) )(?:el )?(?:carnet?|permiso|licencia|b)\b[a-z ]*) del?|(?<=\b(?:dieron|dio) [a-z ]*) en) (?:el )?(20\d\d)\b(?! ?(?:€|euros|cc)| (?:en adelante|para arriba|o (?:mas|posterior)))/g,
    (words, year) =>
      Number(year) > THIS_YEAR - 3 ? 'carnet de cochenovel' : words,
  ],
  [
    /\b(carnet?|permiso|licencia) (?:del? )?(?:coche|b)\b,? (?:con|de) (?:menos de 3|casi 3|un|1|2|dos) anos?\b/g,
    '$1 de cochenovel',
  ],
  [
    /\b(?:tengo|tiene|llevo|lleva) el b (?:un|1|2|dos) anos?\b(?! (?:de|sin|con)\b)/g,
    'carnet de cochenovel',
  ],
  [
    /\b(carnet?|permiso|licencia|(?:tengo|tiene|saco|y) el) (?:del? )?(?:coche|b)\b,? (?:(?:desde|de|que me saque|que tengo desde|recien|sacado|aprobado) )?(?:el ano pasado|este ano|hace (?:poco|(?:unos |\d+ )?meses|(?:un|1|dos|2) anos?|menos de 3 anos)|recien (?:sacado|aprobado))\b/g,
    '$1 de cochenovel',
  ],
  [
    /\b(?:(?:me )?acab[ao] de sacar(?:me)?|recien sacad[ao]|(?:tengo|tiene|con) (?:18|19|20) anos(?: y| con|,)?(?: tengo| tiene)?)(?: el| mi)? (carnet?|permiso|licencia) (?:del? )?(?:coche|b)\b(?! (?:desde )?hace)/g,
    '$1 de cochenovel',
  ],
  [
    /^((?:tengo |con )?(?:el )?(?:carnet )?a-?[12]?) desde (?:el )?(?:ano )?(?:19|20)\d\d\b/g,
    '$1',
  ],
  [
    /\b(teng[oa]|tiene) ((?:el |la |mi )?(?:carnet?|permiso|licencia|a-?[12]?)\b[^,.;|]*?) y (?=(?:una?|la) )/g,
    '$1 $2, tengo ',
  ],
  [
    /(?:^(?:(?:una |motos? )(?:de )?)?|\b(?:busco|quiero) (?:una )?(?:moto )?(?:de )?|\buna moto (?:de )?)turismo\b(?! (?:deportiv|veloce|leggera|technica))/g,
    'touring o sport turismo',
  ],
  // "Honda si puede ser, y si no, Yamaha".
  [
    /(?: (?:si (?:puede ser|es posible)|a (?:poder ser|ser posible)))?(?:,? (?:y|o|pero)|,) si no(?: (?:puede ser|hay))?,? (?!(?:es|pes[ae]|gast[ae]|cuest[ae]|consum[ae]|val[eg]a?|super[ae]|pas[ae]|lleg[au]e?|baj[ae]|sub[ea]|corre|hay|tiene|tengo|lleva|me|te|se|la|lo|importa|puede|puedo|quiero)\b)(?=[a-z])/g,
    ' o ',
  ],
  [
    /(?<=\b(?:una?|motos?|tipo|o|y) )sport(?= *(?:$|[,.;|]|(?:para|de|con|que|o|y)\b))/g,
    'deportiva',
  ],
  [
    // "Una sport turismo, pero tampoco me importa que sea trail".
    new RegExp(
      `\\b(${TYPE}\\b[^,.;|]*?),? (?:(?:y|pero|aunque) )?(?:tampoco|no) me (?:importa|importaria|molesta) (?:que sea )?(?:una? )?(?=${TYPE}\\b)`,
      'g',
    ),
    '$1 o ',
  ],
  [
    /\b(?:de |a )?(principios|mediados|finales) de (?:los )?(?:anos )?(?:19)?90 (?:o|y|a|hasta) (?:a )?(principios|mediados|finales) de (?:los )?(?:anos )?2000\b/g,
    (_, from, to) =>
      `entre ${1990 + (PARTS_OF_DECADE[from]?.[0] ?? 0)} y ${2000 + (PARTS_OF_DECADE[to]?.[1] ?? 9)}`,
  ],
  [/\btampoco\b/g, 'no'],
  [
    /\b(?:que )?mas se vend[ae]n?\b|\b(?:que )?se vend[ae]n? (?:mucho|(?:muy )?bien|mas)\b/g,
    'mas vendida',
  ],
  [
    /\b(?:a|que) (?:las?|una) (?:motos? )?(?:de ahora|de hoy(?: en dia)?|actual(?:es)?|modernas?)(?= *(?:$|[,.;|]))/g,
    '',
  ],
  // Motos que todavía se venden y motos que no son antiguas.
  [
    /\b(?:(?:que )?(?:este )?a la venta|(?:que )?se (?:siga|sigue) vendiendo|(?:que )?se vend[ae]|a estrenar|del? concesionario|recien salid[ao]|de ultima generacion|recientes?|del ultimo ano|de ahora)\b/g,
    'actual',
  ],
  [
    /\b(?:que )?no (?:tenga (?:muchos|tantos) anos|este (?:muy )?(?:anticuad|desfasad|obsolet)[ao])\b|\b(?:de )?los ultimos anos\b|\b(?:relativamente|mas o menos) (?:nuev[ao]|modern[ao]|actual)\b/g,
    'no muy antigua',
  ],
  // La moto antigua que se va a sustituir no es la que se busca.
  [
    new RegExp(
      `\\b(?:jubil(?:ar|o)|retir(?:ar|o)|vend(?:er|o|i)|(?<!que )me compre|(?<!que (?:me )?)compre|herede|deshacerme de|tir(?:ar|o)|dar de baja) (?:(?:la|una|mi) )?(?:${TYPE}|moto) (?:muy )?(?:antigu|viej)[ao]\\b`,
      'g',
    ),
    '',
  ],
  [
    new RegExp(
      `(?<!\\b(?:mi|no|ni)\\b[^,.;|]*)\\b(${TYPE}|motos?) (?:que sea )?(?:muy |bien )?(?:antigu|viej)[ao]s?(?= *(?:$|[,.;|]|(?:de|para|con|y)\\b))(?!.*(?:\\d{4}|\\b(?:los|anos) \\d0)\\b)`,
      'g',
    ),
    '$1 anterior a 2005',
  ],
  [/\bdeposito de (?:gasolina|combustible)\b/g, 'deposito'],
  [/\b(?:con )?radiador\b/g, 'refrigeracion liquida'],
  [/\bpar (?:motor )?(?:alto|elevado)\b/g, 'mucho par'],
  [/\bcilindrada elevada\b/g, 'gran cilindrada'],
  [/\bcilindrada reducida\b|\bmotor (?:muy )?pequeno\b/g, 'poca cilindrada'],
  [/\btamano median?o\b/g, 'media cilindrada'],
  [/\b(motos?|una?) (?:racing|rr|tipo r)(?= *(?:$|[,.;|]))/g, '$1 deportiva'],
  [/\bmoto gt\b/g, 'una gt'],
  [/\b(?:de )?(?:dual ?sport|doble proposito)\b/g, 'trail'],
  // "¿Cuál gasta menos y corre más?"
  [
    /\b((?:gasta|consume|pesa|cuesta|corre) (?:mas|menos)) y ((?:gasta|consume|pesa|cuesta|corre) (?:mas|menos))\b(?! (?:de|que)\b| ?\d)/g,
    '$1 y la que $2',
  ],
  // "La del precio más bajo", "la que gasta menos".
  [
    /\b(?:con |de |del )?(?:(?:el|la) )?(?:(?:menor|minimo) (?:precio|coste)|(?:precio|coste) (?:mas (?:bajo|barato|economico)|minimo))\b(?! (?:de )?\d)/g,
    'la mas barata',
  ],
  [
    /\bconsumo mas bajo\b|\bmas (?:ahorrador(?:[ao]s?|es)?|eficientes?)\b|\bmenos (?:gaston|tragon|bebedor)[ao]?s?\b/g,
    'menor consumo',
  ],
  [/\bpeso mas bajo\b/g, 'menor peso'],
  [/\bpotencia mas baja\b/g, 'menos potente'],
  [/\bmayor (?=(?:velocidad|potencia|par)\b(?! (?:de|que|a)\b))/g, 'mas '],
  [
    /\bmas (?:km|kms|kilometros) (?:haga|hace|recorra|recorre)\b(?: (?:con|por) (?:un |cada )?(?:deposito|tanque))?/g,
    'mas autonomia',
  ],
  [
    /\b((?:las?|el|los|cual(?:es)?)(?: (?!que\b)[a-z]+){0,2} (?:que )?)((?:gast|consum|pes|cuest|corr)[ae]n?) (mas|menos)\b(?! (?:de|que)\b| ?\d)/g,
    '$1que $3 $2',
  ],
  [
    /\bque((?: (?!(?:que|no)\b)[a-z\d]+){0,5}) (gasta|consume|pesa|cuesta|corre) (mas|menos)\b(?! (?:de|que)\b| ?\d)/g,
    'la$1 que $3 $2',
  ],
  [
    /\bautonomia (?:muy )?(?:alta|larga|grande|amplia)\b|\b(?:gran|larga|amplia|alta) autonomia\b/g,
    'mucha autonomia',
  ],
  [/\b(potencia|velocidad) (?:muy )?(?:alta|elevada)\b/g, 'mucha $1'],
  [/\b(?:de |con )?altas prestaciones\b/g, 'potente'],
  [
    /\b((?:gran|buen|mucho|mas) )tanque\b|\btanque (?=(?:muy |mas )?(?:grande|enorme|de \d))/g,
    '$1deposito ',
  ],
  // Sin esta regla, "Scooter 125 máx" se confunde con el modelo «125 Max».
  [
    new RegExp(`\\b(${TYPE}|motos?) (?:de )?(\\d+) max(?= *(?:$|[,.;|]))`, 'g'),
    '$1 hasta $2',
  ],
  // "Tengo una 125 y quiero subir de cilindrada", "de scooter a naked".
  [
    /\b(?:subir|pasar|cambiar|saltar) de (?:una |la )?(\d{2,4})(?: ?cc)? a algo (?:mas (?:grande|gordo)|mayor|superior)\b|\b(?:tengo|vengo de|llevo|de) (?:una?|la|mi) (\d{2,4})(?: ?cc)?,? (?:(?:y|pero) )?(?:quiero |busco )?(?:algo |una )?(?:de )?mas (?:cilindrada|grande)\b(?! que)/g,
    (_, from, owned) => `mas de ${from ?? owned} cc`,
  ],
  [
    new RegExp(
      `\\b(?:de (?:la |el |una? )?${TYPE} a (?:(?:la|el|una?) )?(?=${TYPE}\\b)|(?:dej(?:o|ar)|vend(?:o|er)|jubil(?:o|ar)|quitarme|abandonar) (?:de )?(?:el|la|mi|una?) ${TYPE}\\b)`,
      'g',
    ),
    '| ',
  ],
  [/\bmt que no sea (?:la )?(?=0?\d)/g, 'mt que no sea la mt '],
  [
    new RegExp(
      `\\b(?:que )?(?:no (?:quiero |sea |tenga |lleve |pase )*(?:de )?mas de|hasta|(?:como )?maximo|como mucho) ${COUNT}|\\b${COUNT} (?:o menos|como mucho|(?:como )?maximo)\\b`,
      'g',
    ),
    (_, before, after) =>
      listCylinders((count) => count <= cylindersIn(before ?? after ?? '')),
  ],
  [
    new RegExp(
      `\\b(?:que )?(?:no (?:quiero |sea |tenga |lleve |baje )*(?:de )?menos de|al menos|por lo menos|(?:como )?minimo|desde|a partir de) ${COUNT}|\\b${COUNT} (?:o mas|(?:como )?minimo|por lo menos|al menos)\\b`,
      'g',
    ),
    (_, before, after) =>
      listCylinders((count) => count >= cylindersIn(before ?? after ?? '')),
  ],
  [
    new RegExp(`\\bmas de ${COUNT}`, 'g'),
    (_, limit = '') => listCylinders((count) => count > cylindersIn(limit)),
  ],
  [
    new RegExp(`\\bmenos de ${COUNT}`, 'g'),
    (_, limit = '') => listCylinders((count) => count < cylindersIn(limit)),
  ],
  [
    /\bno (?:quiero )?(?:que )?(?:sea )?(?:una )?(?:moto )?(?:muy |tan |demasiado )?(?:grande ni (?:muy |tan |demasiado )?pequena|pequena ni (?:muy |tan |demasiado )?grande)\b/g,
    'media cilindrada',
  ],
  [/\b(gaste|consuma|cueste|valga|corra|pese)n\b/g, '$1'],
  [
    /(?<=\b(?:mido 1\.[89]\d?|alt[ao])\b.*)\b(?:que )?no (?:se |me ){1,2}quede (?:muy )?pequena\b/g,
    '',
  ],
  [
    /\b(?:no (?:quiero|busco) (?:una? )?(?:motos? )?que no corra|(?:que )?no (?:sea|vaya) (?:muy |tan )?lenta|(?:que )?no (?:quiero que )?(?:se |me ){1,2}quede (?:muy )?(?:cort|pequen)[ao](?: de (?:potencia|motor))?|con (?:chicha|patada(?! de)|empuje|punch|brio)|con (?:mucho|buen) empuje)\b/g,
    'potente',
  ],
  [
    /\b(?:que )?no (?:sea|quiero) (?:una )?(?:moto )?(?:muy |tan |demasiado )?pequena\b(?! (?:ni|cilindrada))(?<!\bni\b.*)/g,
    'moto grande',
  ],
  [/\b(?:que )?no (?:se )?me (?:quede|venga) grande\b/g, 'ligera'],
  [/\brelajad([ao])\b/g, 'tranquil$1'],
  // "No quiero una naked que gaste mucho" pide una naked con bajo consumo.
  [
    /\bno (?:quiero|busco) (?:(?:una?|ninguna) )?((?:(?!motos?\b|nada\b|algo\b|que\b)[a-z]+ )?)(?:motos? |algo |nada )?que (?=(?:gaste|consuma|cueste|valga|corra|pese|beba|chupe)n? (?:mucho|demasiado|tanto)\b)/g,
    '$1que no ',
  ],
  // "25 km con un litro" son 4 litros a los 100.
  [
    /\b(?:haga |hacer )?(?:unos |mas de |al menos |minimo )?(\d\d) ?(?:km|kms|kilometros) ?(?:\/ ?l|(?:(?:con|por|al) (?:un |cada )?|el |cada |)litro)\b/g,
    (_, km) => `consumo de hasta ${(100 / Number(km)).toFixed(1)} litros`,
  ],
  // "Honda, no".
  [/\b([a-z\d-]+), no(?= *(?:$|[,.;|]))/g, '$1 no'],
  [/\bpoquit(?=[ao]s?\b)/g, 'poc'],
  [
    /\blivian[ao]s?\b|\b(?:poco|nada) pesad[ao]s?\b|\b(?:de |con )?(?:peso (?:contenido|reducido|bajo|justo)|(?:bajo|sin (?:mucho|demasiado)) peso)\b/g,
    'ligera',
  ],
  [/\bpese lo justo\b/g, 'pese poco'],
  [
    /\b(?:a|de|con) baterias?\b|\benchufables?\b|\b(?:de )?(?:cero|0) emisiones\b|\b(?:sin|no gaste|nada de) gasolina\b/g,
    'electrica',
  ],
  [
    /(?<!electric.*)(?!.*electric)\b(?:de (?:gasolina|combustion|explosion)|termicas?)\b(?<!\b(?:no|sin|nada|economica|gast[a-z]*|consum[a-z]*|ahorr[a-z]*|poc[ao]|much[ao])\b[^,.;|]*)/g,
    'que no sea electrica',
  ],
  [/\bcincuentillas?\b/g, 'ciclomotor'],
  [
    /\b(?:para limitar|(?:admita |con )?limitacion)(?= (?:(?:al?|para)(?: el)? )?a-?2\b)/g,
    'limitable',
  ],
  [
    /\b(?:(?:que )?se parezcan? a|rival(?:es)? (?:de|para)|competencia (?:de|para)|competidor[ae]s? de|(?:equivalente|semejante)s? a|en la linea de)(?= (?:la|una?|mi) [a-z])/g,
    'parecida a',
  ],
  [/\bpor (?=(?:cadena|cardan|correa)\b)/g, 'de '],
  [/\b(cadena|correa)s\b/g, '$1'],
  [/\btrack ?-?days?\b/g, 'circuito'],
  [/\b(?<!para )todo terrenos?\b/g, 'todoterreno'],
  [/\b(motos?|motor|una) twin\b/g, '$1 bicilindrica'],
  [/\bpar de cilindros\b/g, '2 cilindros'],
  [
    /\bmono ?cilindr(?:o|ic[ao])s?\b|\b(motos?|motor|una|la) mono\b(?! cil)/g,
    '$1 1 cilindro',
  ],
  [
    /\bcuatro ?cilindric[ao]s?\b|(?<!\b(?:pinzas?|frenos?|discos?)\b[^,.;|]*)\b(?:4|cuatro) ?(?:cil|pistones)\b/g,
    '4 cilindros',
  ],
  [
    /\b(?:vuelta al mundo|(?:tragar|devorar|comer) (?:km|kms|kilometros))\b/g,
    'viajar',
  ],
  [
    /\b(ir|viajar|viajes|rodar) (?:siempre |mucho )?(?:acompanad[ao]|dos|2)(?= *(?:$|[,.;|]|(?:y|con|por)\b))/g,
    '$1 con pasajero',
  ],
  [
    /\bbiplaza\b|\bsomos (?:una )?(?:pareja|dos(?! (?:amig|herman|colega)))\b|\bllevar a (?:alguien|otra persona|gente)(?: detras)?\b|\bquepa(?:n|mos) (?:los |las )?dos\b(?= *(?:$|[,.;|]|(?:y|con)\b))|\bpara mi (?:pareja|mujer|marido|novi[oa]) y (?:para )?mi\b/g,
    'llevar pasajero',
  ],
  [
    /\bcamper[ao]s?\b|\bpara todo ?terreno\b|\b(?:salir(?:me)?|fuera) del asfalto\b/g,
    'campo',
  ],
  // "Que ande mucho" significa que corra.
  [/\b(?:ande|tire)n?(?= +(?:mucho|poco|bastante|demasiado|bien)\b)/g, 'corra'],
  [/\bcorra (?:mas bien )?poco\b/g, 'no corra mucho'],
  [/\bcorra bastante\b/g, 'corra mucho'],
  [
    /\b(?:con |de )?(?:pocos (?:caballos|cv)|(?:potencia|velocidad) (?:contenida|moderada|baja|justa|tranquila|limitada))\b|\bnada (?:potente|rapid[ao])s?\b/g,
    'poco potente',
  ],
  [
    /\bcon (?:muchos |bastantes )?(?:caballos|cv)\b|\bcon (?:mucho )?(?:nervio|genio)\b|\bcaner[ao]s?\b/g,
    'potente',
  ],
  [
    /\b(?:con |de )?(?:poca altura(?: (?:de|del) asiento)?|altura (?:de asiento )?baja)\b|\bpaticort[ao]\b|\bpara baj[ao]s\b(?! (?:velocidad|revolucion|presupuesto|precio|consumo)[a-z]*)/g,
    'asiento bajo',
  ],
  [
    /\b(?:de |con )?(?:el )?asiento alto\b|\bsea alta(?! (?:de )?(?:cilindrada|gama))\b|\bpiernas largas\b|\bpara alt[ao]s\b(?! (?:velocidad|revolucion|presupuesto|precio)[a-z]*)/g,
    'moto alta',
  ],
  [
    /\b(?:tengo )?poca experiencia\b|\b(?:recien|acab[ao] de|me acabo de|acaban de) (?:sacad[ao]|saca[a-z]*|obtener|aprobar)(?: (?:de|me))?(?: (?:el|la|mi))? (?:carnet?|permiso|licencia)\b(?! (?:del? )?a-?[12m]?\b)|\b(?:me )?estreno\b|\bdebuta[a-z]*\b|\binexpert[ao]s?\b|\bde (?:iniciacion|inicio)\b/g,
    'principiante',
  ],
  [
    /\b(?:(?:que )?no (?:sea )?(?:muy |tan |demasiado )?|(?:muy )?poco |nada )(?:una? )?(?:gaston|tragon|bebedor)[ao]?s?\b|\b(?<!\bmas )(?:muy )?eficientes?\b|\b(?:gast|consum)[ae]n? lo (?:justo|imprescindible)\b|\bahorrador[ao]s?\b|\bconsumo (?:ajustado|moderado|razonable|justo)\b/g,
    'bajo consumo',
  ],
  [
    /\b(?:poco|nada) car[ao]s?\b|\b(?:cueste|valga) (?:muy )?poco\b|\bbien de precio\b|\bprecio (?:contenido|reducido|razonable|economico|asequible|moderado)\b|\b(?:muy )?(?:poco|escaso) presupuesto\b|(?<!\bno (?:ando|voy|estoy) )\bjust[oa] de (?:dinero|pasta|presupuesto)\b|\blow ?cost\b|\btirad[ao] de precio\b|\bno me quiero gastar mucho\b(?! en)/g,
    'barata',
  ],
  [/\bla capital\b/g, 'la ciudad'],
  [/\b(?:(?:a|con) excepcion del?|exceptuando)\b/g, 'salvo'],
  // "Los scooters los descarto" y "de scooters, nada".
  [
    /\b([a-z\d-]+),? (?:(?:me )?l[ao]s? )?descart(?:o|ad[ao]s?)(?= *(?:$|[,.;|]))/g,
    '$1 no',
  ],
  [/\bde (?:l[ao]s? )?([a-z\d-]+),? nada(?= *(?:$|[,.;|]))/g, 'no quiero $1'],
  [/\b((?:an|pos)terior(?:es)?) al\b/g, '$1 a'],
  [/\bprevi[ao]s? al?\b/g, 'anterior a'],
  [/\bo mas (?:viej|antigu)[ao]s?\b/g, 'o anterior'],
  // "Los 90s" y "la década de 1990".
  [/\b(?:los |anos )*([789]0)s\b/g, 'los $1'],
  [/\b(?:la )?decada de (?:los )?(?:anos )?(?:19)?([789]0)\b/g, 'los $1'],
  [/\b(?:la )?decada (?:de|del) (?:los )?2000\b/g, 'los 2000'],
  [
    /\bsin limites?(?: de (?:presupuesto|precio|dinero|cilindrada|potencia))?(?! de)\b:?|\b(?:el )?(?:dinero|precio|presupuesto) no es (?:un )?problema\b/g,
    ', ',
  ],
  [/\bsin (?:montar|conducir|coger (?:una )?moto)\b/g, ' '],
  [/\bpar abajo\b/g, 'par'],
  [/\bde las (?:de antes|antiguas|viejas)\b/g, 'anterior a 2005'],
  [/\bbaratill(?=[ao]s?\b)/g, 'barat'],
  [/\biniciarme\b/g, 'empezar'],
  [/\btriciclo\b/g, 'moto de 3 ruedas'],
  // "Más por campo que por carretera".
  [
    /\bmas (?:por |de |para )?(campo|carretera|asfalto|ciudad|pistas?|monte|tierra|autovia|autopista|curvas|rutas?|viajes?|viajar) que (?:por |de |para )?(?:el |la )?(?:campo|carretera|asfalto|ciudad|pistas?|monte|tierra|autovia|autopista|curvas|rutas?|viajes?|viajar)\b/g,
    (_, place = '') => `por ${place === 'asfalto' ? 'carretera' : place}`,
  ],
  [
    /\b(?:tengo|sumo|con) (\d\d) (?:palos|primaveras|castanas)\b/g,
    'tengo $1 anos',
  ],
  [
    /\b(?:soy |es )?ex (?:de |propietari[oa] de |dueno de )(?:una? |la )?(?=[a-z\d])/g,
    'vengo de una ',
  ],
  [/\b(\d) cil\b/g, '$1 cilindros'],
  [/\bturismeras?\b/g, 'touring'],
  [
    /\b((?:trail|naked|deportiva|custom|touring)s?) (o|ni) turismo\b/g,
    '$1 $2 touring',
  ],
  [
    /(?:\b(?:estoy |por)?hart[oa] )de (?:engrasar|limpiar|tensar)(?:la)?\b/g,
    '',
  ],
  // Las excepciones no se pueden aplicar, por lo que se muestra un aviso.
  [
    /(?<=\b(?:no|sin|nada|ni|nunca)\b.*?),? (?:salvo|excepto|a menos|a no ser|menos)(?: que (?:sea|pese|tenga|gaste|cueste|lleve)| si (?:es|pes[ae]|tiene|gasta|cuesta|lleva))\b[^,.;|]*/g,
    ' | excepcionante',
  ],
  [
    new RegExp(
      `(?<=\\bno\\b[^,.;|]*\\b${TYPE}),? (?:salvo|excepto|menos) (?:la|el|las|una?) [^,.;|]*`,
      'g',
    ),
    ' | excepcionante',
  ],
  [/\bcon par\b(?! (?:de|como|igual|superior))/g, 'con mucho par'],
  // "Máximo 75 CV y 200 kg" incluye dos máximos.
  [
    /\b(max\.?|maximo|como mucho|hasta) (\d+ ?(?:cv|caballos|kw|cc)) y (?=\d+ ?(?:kg|kilos|€|euros)(?![a-z]| *min))/g,
    '$1 $2 y $1 ',
  ],
  // "La Crossrunner o la Multistrada 950, o algo así".
  [
    /^(?:busco |quiero )?(?:(?:una?|la) )?(?=[^,.;|]*\d)([^,.;|]+ o [^,.;|]+?),? o (?:algo|alguna) (?:asi|parecid[oa]|similar)\b/g,
    'tipo $1',
  ],
  // "Nada de Gold Wing ni Harley".
  [
    /\bnada de (?!(?:carenad|marchas|gasolina|eso|esto|mantenimiento|mecanica|motos))/g,
    'no quiero ',
  ],
  [
    /\b(?:la|el|un|carnet|permiso|licencia) (?:de )?a 2(?=$|[ ,.;|](?! ?\d))/g,
    'carnet a2',
  ],
  [/\b(?:tengo|con) la (?=a-?2\b)/g, 'carnet '],
  [
    /\brecorrer (?=(?:toda )?(?:espana|europa|marruecos|portugal|italia|francia|el mundo|la peninsula|los (?:alpes|pirineos))\b)/g,
    'viajar por ',
  ],
  // "Sin salirme del A2".
  [
    /\b(?:sin (?:que )?|que no |no )(?:me |se )?(?:salir(?:me|se)?|salg[ao]|pasar(?:me|se)?|pase) del? (?=(?:carnet |limite (?:del? )?)?a-?[12]\b)/g,
    ', para el ',
  ],
  [
    /\bdentro del? (?:limite (?:del? )?)?(?=(?:carnet )?a-?[12]\b)/g,
    'para el ',
  ],
  [
    /\b(deportiva|naked|trail|custom|moto) (?:de )?mil\b(?! ?(?:€|euros|\d|cc|y pico))/g,
    '$1 de 1000 cc',
  ],
  // Una pregunta que se responde con una negación: "¿me caben 300 kilos? No".
  [/(?:^|(?<=[,.;|]))[^,.;|?]*\?+ ?no,/g, ''],
  [
    /\b(la|las) ([a-z]+) de precio minimo\b(?! (?:de )?\d+ ?(?:€|euros))/g,
    '$1 $2 mas barata',
  ],
  [/\bmenos alt[ao]s? (?=que )/g, 'mas baja '],
  [/\bno llego al? (?=1\.\d|1\d\d ?cm\b)/g, 'mido '],
  [/\bno llega al? (?=1\.\d|1\d\d ?cm\b)/g, 'mide '],
  [
    /\basiento bajo,? (?=(?:de )?(?:menos de|hasta|maximo) \d{2,3}\b(?! ?(?:€|euros|cc|kg|kilos|cv|caballos|anos)))/g,
    'asiento ',
  ],
  [
    /\blimitad([ao]s?) de (\d\d)\b(?! ?(?:cv|kw|caballos))/g,
    'limitad$1 de $2 cv',
  ],
  [/\bcorren? (?=(?:mas de|hasta) \d)/g, 'corra '],
  [/\btengo (\d+ ?(?:cv|caballos|cc)) y (?:quiero|busco) mas\b/g, 'mas de $1'],
  [/\b(no baje de) (?:los )?(\d+) o (?:los )?\d+\b/g, '$1 $2'],
  [/\bprecio minimo (?:de )?(?=\d)/g, 'precio de mas de '],
  // "Asiento a 0,80 m".
  [
    /(?<![\d.])0\.([6-9]\d?) ?(?:m|metros?)\b/g,
    (_, part = '') => `${part.padEnd(2, '0')} cm`,
  ],
  [/\bno quiere(?= )/g, 'no quiero'],
  [
    /\b(?:que )?no (?:me|nos|te) (?:arruin[ea]|dejen? sin (?:un duro|blanca|un euro|dinero))\b/g,
    'barata',
  ],
  [/\bsolo,? (?:y )?sin (?:pasajero|paquete|acompanante)\b/g, 'solo'],
  [/\bsin que sea\b/g, ', que no sea'],
  [/\bsin prisas?\b/g, ', '],
  [/\b(?:(?:por|para) (?:su|mi|el) )?\d+ cumpleanos\b/g, ', '],
  // "Después de años con una 125" se refiere a la moto anterior.
  [
    /\b(?:despues de|tras) (?:[a-z\d]+ ){0,3}con (?:(?:una?|la|mi) )?(?=[a-z\d])/g,
    ', vengo de una ',
  ],
  [/\b(?:quitarme|deshacerme de|librarme de) (?=(?:la|mi)\b)/g, 'vender '],
  [/\b(quiero|busco|toca|voy a) vender (?=(?:la|mi)\b)/g, 'vendo '],
  [
    /\bno (?:(?:que )?sea|quiero) ni (?=(?:muy|tan|demasiado)\b)(?!muy (?:grande|pequena) ni)/g,
    'no ',
  ],
  [/ ni (?=(?:muy|tan|demasiado) (?!grande|pequen)[a-z])/g, ', no '],
  [
    /\bno (?:quiero )?(?:gastar|gaste) (?:mucho|demasiado|tanto) en (?:gasolina|combustible|gasofa)\b,?/g,
    'bajo consumo, ',
  ],
  [
    /\b(?:cueste|valga|gastar(?:me)?|dejarme) (?:un (?:dineral|rinon|ojo(?: de la cara)?|pastizal)|una (?:pasta|fortuna|millonada))\b/g,
    'cueste mucho',
  ],
  [
    /\bparec(?:e|en|ida|idas) (?:a las )?(?:muy )?antiguas?\b|\bcon pinta (?:de )?antigua\b/g,
    'clasica',
  ],
  [
    /\bel asiento no (?:este|quede|pase|suba|supere)(?: (?:a|de|los|mas))* (?=\d)/g,
    'asiento hasta ',
  ],
  [/\bcrosser[ao]s?\b/g, 'cross'],
  [
    /\bno lleg(?:o|a) (?:bien )?al suelo con (?:las?|una|mi) /g,
    'llegar al suelo, no quiero ',
  ],
  [
    /\bno lleg[oa] (?:bien )?al suelo\b|\bllego (?:mejor|bien) al suelo\b|\bpiernas cortas\b/g,
    'llegar al suelo',
  ],
  [
    /\bno (?:quiero (?:una )?(?:moto )?que )?corra (?=quiero|busco|prefiero)/g,
    'no corra mucho, ',
  ],
  [
    /\bno (?:quiero|busco) (?:un |una )(?:burra|tanque|mastodonte|trasto|mamotreto|armatoste|tocho|armario|muerto)(?= *(?:$|[,.;|]))|\b(?:que )?no sea (?:una? )?(?:burra|tanque|mastodonte|trasto|mamotreto|armatoste|tocho|armario|muerto|muy gord[ao])\b|\b(?:que )?no pese (?:una barbaridad|un monton|un huevo|una tonelada)\b/g,
    'no pese mucho',
  ],
  [/\bno sea (?:muy )?enorme\b/g, 'no sea muy grande'],
  [
    /\b(?:de )?(?:los |anos )+(?:19)?80 (?:o|y) (?:los )?(?:19)?90\b(?! ?(?:cc|cv|caballos|kw|kg|kilos|km))/g,
    ', entre 1980 y 1999',
  ],
  [
    new RegExp(`(\\b${TYPE} no) (?=(?:pero|que|con|para|mido|soy)\\b)`, 'g'),
    '$1, ',
  ],
  // "De 1000 no más de 4 litros" no es un intervalo.
  [
    /(?<=[a-z\d€])(?<!\b(?:y|e|o|ni|que|pero|si|es|sea|esta|aunque|una?|moto|algo)) (?=no (?:mas de \d|(?:muy|tan) [a-z]))/g,
    ', ',
  ],
  [
    /\b(no (?:pese|gaste|consuma|cueste|valga|corra|chupe|beba) (?:mucho|demasiado|tanto)) (?=[a-z\d])(?!(?:y|e|o|ni|no|pero|de|en|al|a|por|para)\b)/g,
    '$1, ',
  ],
  // "Menos de 100 CV no quiero deportivas" contiene dos frases.
  [
    /(?<=[a-z\d€]) (?<!\b(?:y|e|o|que|si|pero|pues|yo|porque|aunque|como|cuando) )(?=(?:no (?:(?:quiero|busco) (?!(?:y|pero|nada|ni|mucho|gastar|pagar)\b)|me (?:gustan?|van?|convencen?|molan?) (?:las?|los|el) |puedo (?:gastar|pagar) )|odio |detesto |paso de )[a-z\d])/g,
    ', ',
  ],
  // "No quiero una moto con cadena" rechaza la cadena.
  [
    /\bno (?:quiero|busco) (?:(?:una?|ninguna|la) )?(?:motos? )?(?:que (?:lleve|tenga) |con )(?!(?:mas|menos|mucho|poco|carnet|el|la)\b|\d)/g,
    'no quiero ',
  ],
  [/\bno (?:quiero|busco) (?:una )?motos? para\b/g, 'no para'],
  // "No quiero cadena con más de 15 litros" y "no quiero KTM que gaste menos de 5".
  [
    /\b((?:no (?:quiero|busco)|que no (?:sea|lleve|tenga)|sin|ni|nada) (?:de )?(?:cadena|cardan|correa)) (?=[a-z\d])(?!(?:y|e|o|ni|no|si)\b)/g,
    '$1, ',
  ],
  [
    /\b((?:no (?:quiero|busco|me gustan?)|paso de|odio|nada de) (?:(?:una|las?|los) )?(?!(?:motos?|nada|algo|cosas?|una?|que)\b)[a-z]+) (?=que (?:no|(?:gaste|consuma|pese|cueste|valga) (?:menos|poco))\b)/g,
    '$1, ',
  ],
  [
    /\b(no (?:quiero|busco) (?:(?! ni )[a-z ])+?) con (?=(?:mas|menos) de \d)/g,
    '$1 de ',
  ],
  [
    /\b(no (?:quiero|busco) (?:una )?[a-z]+) con (?=(?:cadena|cardan|correa)\b)/g,
    '$1 ni ',
  ],
  // "No tan cara como la Z900".
  [
    /\bno (?:sea )?tan (car|pesad|potente|rapid|alt)[ao]? como (?=(?:la|una|mi)\b)/g,
    (_, quality) => `${OPPOSITE[quality]} que `,
  ],
  [
    /\bmas grande que una (?=\d{2,4}\b(?: ?cc)?(?! [a-z]+\b(?<!\b(?:y|pero|para|que|con|de))))/g,
    'de mas de ',
  ],
  [
    /\bmas pequena que una (?=\d{2,4}\b(?: ?cc)?(?! [a-z]+\b(?<!\b(?:y|pero|para|que|con|de))))/g,
    'de menos de ',
  ],
  [/\bburros\b/g, 'caballos'],
  [/(\d) kilos de par\b/g, '$1 kgm de par'],
  [/(\d) ?por hora\b/g, '$1 km/h'],
  [/\btop speed\b/g, 'velocidad maxima'],
  [/(?<=\d) (?:l |litros )?a los 100\b(?! ?km\/h)/g, ' litros'],
  [
    /\b(?:buena|mucha) autonomia,? (?=(?:de )?(?:mas de|minimo|al menos|unos) \d)/g,
    'autonomia ',
  ],
  // "Una V4" es un motor, mientras que "Panigale V4" es un nombre.
  [
    /(?:^|\b(una|motor|motos?|nakeds?|deportivas?|trails?|customs?|algo|en)) ?\bv([24])\b(?=(?: (?:de|que|con|para)\b[^|]*| (?:naked|deportiva|trail|custom)\b[^|]*)?$)/g,
    (_, noun, cylinders) =>
      `${noun === 'en' ? '' : (noun ?? '')} ${cylinders === '2' ? 'bicilindrica' : 'cuatro cilindros'} en v`,
  ],
  [
    /^(?!.*\b(?:panigale|multi(?:strada)?|streetfighter|hypermotard|monster|desertx|tuono|rsv|x?diavel|superleggera|fighter|srv|voxan|ducati|aprilia|norton|rs|vs|versus|contra)\b)(.*?)\bv([24])\b/g,
    (_, before, cylinders) =>
      `${before}${cylinders === '2' ? 'bicilindrica' : 'cuatro cilindros'} en v`,
  ],
  // Una deportiva sin carenado es una naked. En una naked, este dato es redundante.
  [
    /(?<=\b(?:como|tipo) [^|]*\bpero (?:la quiero |que sea )?)sin carenado\b/g,
    'naked',
  ],
  [
    /(?<=\b(?:naked|deportiva)s?\b[^|]*) (?:nada de|sin|que no (?:sea|lleve)) carenad[ao]s?\b/g,
    ' ',
  ],
  [
    /\b(?:nada de|sin|que no (?:sea|lleve)) carenad[ao]s?\b/g,
    'que no sea carenada',
  ],
  [
    /\b(?:me gustan? )?(?:la |las |una )?(vespa|harley)s?\b([^.;|]*?)\b(?:alg(?:o|una) (?:asi|parecid[ao]|similar|por el estilo)|(?<=o )(?:similar|parecid[ao]))\b/g,
    // "Una Vespa o algo así" también admite la Vespa.
    (_, brand, link) =>
      `${brand === 'vespa' ? 'scooter' : 'custom'}${/^(?: [a-z\d-]+){0,2},? o $/.test(link ?? '') ? `, a ser posible ${brand}` : ` que no sea ${brand}`}, `,
  ],
  [/\bjapo\b/g, 'japonesa'],
  [
    /(?<!\b(?:como|tipo|parecid[oa]|que)\b.*)\bmenos (?:potencia|caballos|cv)\b(?= *$)/g,
    'la menos potente',
  ],
  [/\b(?:menos|menor|minima) altura (?:de|del) asiento\b/g, 'asiento mas bajo'],
  [/\b(?:pa'?lante|pa delante|parriba|pa arriba)\b/g, 'o mas'],
  [/\bpa'? ?ca\b/g, 'en adelante'],
  [
    /\b(?:entre |del? )?(?:el )?(?:19)?(9\d) (?:y|a|al|hasta) (?:el )?((?:19|20)\d\d)\b/g,
    'entre 19$1 y $2',
  ],
  [/(?:^|\buna )mil (?=de\b)/g, 'una de 1000 cc '],
  [/\bmi (?:pareja|mujer|marido|novi[oa]) y yo\b/g, 'con mi pareja'],
  [/\bsobre (\d\d) (\d\d)(?= ?(?:cv|caballos)\b)/g, 'de $1 a $2'],
  [/\b(?:estilo|aire|look) (?:antiguo|vintage|clasico|retro)\b/g, 'clasica'],
  [/\bclasica moderna\b/g, 'clasica'],
  [/\bpoco asiento\b/g, 'asiento bajo'],
  [/\bpal\b/g, 'para el'],
  [/\bpa\b/g, 'para'],
  [/\btacos\b/g, 'anos'],
  [/\btngo\b/g, 'tengo'],
  [/\bporq\b/g, 'porque'],
  [/(?<=\b(?:diarios|dia|ir|pasear|moverme|viajar|rodar) )x\b/g, 'por'],
  [/\bcualqiera\b/g, 'cualquiera'],
  [/\bbaratit([ao]s?)\b/g, 'barat$1'],
  [/\b(asiento|sillin) bajit[ao]\b/g, '$1 bajo'],
  [/\bneoclasic([ao]s?)\b/g, 'clasic$1'],
  [/\bme (?:mola|flipa|chifla|pirra)(n?)\b/g, 'me gusta$1'],
  // "Una GT para viajar" y "una RR de litro" indican tipos y no modelos.
  [
    /\b(una?|las?|alguna) gt(?= *(?:$|[,.;|]|(?:para|de|con|que|y|o)\b))/g,
    '$1 touring o sport turismo',
  ],
  [
    /(?<!\d )\brr (?=(?:japonesa )?de (?:litro|(?!(?:19|20)\d\d)\d{3,4})\b)/g,
    'deportiva ',
  ],
  [
    /\bhace (?:mucho|muchos anos|anos|\d+ anos|tiempo) que no (?:monto|cojo|conduzco|llevo|toco)(?: (?:en )?(?:una )?moto)?\b/g,
    '',
  ],
  [/\bsin (?:ir )?(?:ahogad[ao]|forzad[ao]|sufrir)\b/g, ''],
  [
    /\b(?:(?:casi )?todas|muchas|la mayoria) (?:se )?me (?:quedan|van|parecen|vienen) (?:muy |demasiado )?(alt|grand|pequen)[aeo]s\b/g,
    (_, size) => (size === 'pequen' ? '' : ', asiento bajo,'),
  ],
  [/\bno (gaste|consuma) (?:(?:casi|practicamente) )?nada\b/g, '$1 muy poco'],
  [/\bpresu\b/g, 'presupuesto'],
  [/,? (?:(?:muchas )?gracias|por ?fa(?:vor)?)\b/g, ''],
  [/(?<!\d )\bd(?= [a-z\d])/g, 'de'],
  [/\bcn(?! ?\d)/g, 'con'],
  [/\b(?:beb|chup|trag)(?:a|e|an|en)\b/g, 'gaste'],
  [/\bcrossovers?\b/g, 'sport turismo o trail'],
  [/\bneo ?r?retro\b/g, 'retro'],
  [/\bquepa en\b/g, 'pese hasta'],
  [/(?<!\b(?:lo|la) )\bsumo\b(?! \d)/g, 'supermoto'],
  [/\btetra\b/g, 'tetracilindrica'],
  [/\basfaltic([ao]s?)\b/g, 'para carretera'],
  [/\b(?:de calle|que ronden? (?:l[ao]s )?)\b/g, ''],
  [
    /\b(?:no )?(?:(?:sea|muy|tan|demasiado) )*car[ao]s? de (?:mantener|mantenimiento|seguro)\b/g,
    'mantenimiento',
  ],
  [
    /\b(una|las) r(?= (?:de (?:litro|\d{3,4})|que|ni|pero)\b| *(?:$|[,.;|]))/g,
    '$1 deportiva',
  ],
  [
    /\b(?:(?:motos?|una|las|tipo)(?: es[ao]s)?) de carreras?\b/g,
    'una deportiva',
  ],
  [/(?<!keeway )\bcruisers?\b(?! \d)/g, 'custom'],
  [
    /(?<=\b(?:custom|naked|trail|deportiva|motor|retro) )v-?(2|4)\b/g,
    '$1 cilindros en v',
  ],
  [
    /(?<!\bgast[a-z]* )\b(?:nada de|sin|no (?:(?:quiero|use|sea|de) )*)gasolina\b/g,
    'electrica',
  ],
  // "¿Qué custom hay ahora?"
  [/\b(hay|vend[ae]n?)((?: [a-z]+){0,2}) (?:ahora|hoy)\b/g, '$1$2 actual'],
  [/\b(?:ahora|hoy) (?=(?:hay|vend[ae]n?)\b)/g, 'actual '],
  [
    / sin (?:limit(?:es?|acion(?:es)?)|problemas?|prisas?|pasar[ms]e)\b(?! de)/g,
    '',
  ],
  // Moto que se limita ahora y se deslimita más adelante.
  [
    /\b(?:luego|despues|mas adelante|en (?:(?:un|1|dos|2) anos?|el futuro))\b[^,.;|]*\bsin limitar(?:la)?\b/g,
    'limitable',
  ],
  [/(?<=\btengo (?:ya )?el (?:carnet )?a\b.*?),? no (?:el )?a-?2\b/g, ''],
  // Moto que sale de fábrica con la potencia del A2.
  [
    /\bsin (?:tener que )?limitar(?:la)?\b(?=.*\ba-?2\b)|(?<=\ba-?2\b.*)\bsin (?:tener que )?limitar(?:la)?\b/g,
    'hasta 35 kw',
  ],
  [/,? ?\beso si\b,?/g, ''],
  // Una característica que se tolera no se pide: "aunque no sea muy potente".
  [
    /,? ?\baunque (?:no )?(?:(?:sea|tenga)(?! (?:solo )?(?:con |para )?(?:el )?(?:carnet )?(?:de )?a-?[12]?\b)|gaste|pese|cueste|corra|haya|me)\b(?:(?! pero\b)[^,.;|])*/g,
    ' | ',
  ],
  // "8000 euros, aunque podría estirarme a 9000".
  [
    /\b\d{4,5}(?: ?(?:€|euros))?,? (?:aunque |pero |y )?(?:me )?(?:podria|puedo) (?:estirar(?:me)?|llegar|subir|alargar(?:me)?) (?:a|hasta) (?:los )?(\d{4,5})(?: ?(?:€|euros))?/g,
    'hasta $1 euros',
  ],
  // "Al principio pensaba en una scooter, pero mejor una naked".
  [
    /\b(?:(?:al principio|primero|antes) )?(?:estaba )?(?:pens(?:aba|e|ando)|queria|miraba|mirando|iba (?:a por|buscando)|habia pensado)\b[^.;|]*?,? (?=(?:(?:pero|aunque) (?:(?:al final|ahora|creo que|casi) )*|y (?:(?:al final|ahora|creo que|casi) )+)(?:mejor|prefiero(?! l[ao] mas)|quiero|busco|me gusta)\b)/g,
    '| ',
  ],
  [
    /\b(?:me da (?:mucho |algo de |un poco de )?miedo|no (?:me gusta|quiero)) (?:correr|ir rapido|(?:la|tanta|mucha) (?:velocidad|potencia))\b/g,
    'no corra mucho',
  ],
  [
    /\b(?:(?:estoy |ya )?(?:hart|cansad)[oa] de|(?:para )?evit(?:ar|o|ando)) (?:los |el |tanto )?(?:atascos?|trafico)\b/g,
    'para ciudad',
  ],
  [
    /\b(?:me da miedo|no quiero) quedar(?:me)? cort[oa](?: de (?:potencia|motor))?\b/g,
    'potente',
  ],
  // Los miedos y las molestias también son rechazos.
  [
    /(?<!\bno )\b(?:me (?:da|dan) (?:mucho |algo de |un poco de )?(?:miedo|respeto|pereza|panico|terror|pavor|yuyu|mal rollo)|me (?:asusta|agobia|cansa|horroriza)n?|temo|tengo miedo (?:a|de)|(?:(?:estoy|ya|me he|he) )*(?:hart|cansad|aburrid|hartad)[oa] de)\b/g,
    'no quiero',
  ],
  [
    /\b(?:que )?(?:para )?(?:no|sin) (?:(?:tenga|tener|haya) que )?(?:estar )?(?:par(?:ar|ando)|pas(?:ar|ando)|estar)(?: siempre)? (?:en|por) (?:el |los )?(taller|mecanico|semaforos?)\b[^,.;|]*/g,
    (_, place = '') => (place.startsWith('sem') ? '' : 'fiable'),
  ],
  [/\b(?:que )?no me dej[ea]n? tirad[oa]\b/g, 'fiable'],
  [
    /\bque no (?:se (?:me )?(?:rompa|averie|estropee)|(?:me )?de problemas)\b(?: (?:nunca|jamas))?/g,
    'fiable',
  ],
  // "No tener que parar a repostar cada dos por tres".
  [
    /(?<!\d ?(?:km|kms|kilometros) )\b(?:para )?(?:no|sin) (?:(?:haya que|tenga que|tener que|haber que|estar|andar) )*(?:par(?:ar|ando)|repost(?:ar|ando)|echando gasolina)\b(?:(?! (?:pero|y|que)\b)[^,.;|])*/g,
    'mucha autonomia',
  ],
  // "Líquida, no por aire".
  [/\bno (?:por|de) (?=(?:aire|agua|liquid[oa])\b)/g, 'no refrigeracion por '],
  [
    /\bllevo (?:mucho|\d+ anos|anos) sin (?:moto|tocar|coger|llevar)(?: (?:una?|en))?(?: moto)?\b/g,
    '|',
  ],
  [/\bxa\b/g, 'para'],
  [/\btb\b/g, 'tambien'],
  [/\b(?:la )?uni\b/g, 'universidad'],
  [/\b(?:1 ?\/ ?4|un cuarto) de litro\b/g, '250 cc'],
  [/\b(?:3 ?\/ ?4|tres cuartos) de litro\b/g, '750 cc'],
  [/,? ?\bmas o menos\b/g, ''],
  [
    /\b(?:alrededor de|en torno a|cerca de|aproximadamente|aprox\.?|(?:algo|un (?:poco|pelin)) (?=(?:mas|menos) de \d))/g,
    '',
  ],
  [/\btirando a\b/g, 'algo'],
  [/\b(?:en|de) orden de marcha\b/g, ''],
  [
    /\b(motos?|trails?|nakeds?|customs?|scooters?|deportivas?) media(?:na|s)?\b(?! cilindrada)/g,
    '$1 media cilindrada',
  ],
  [
    /\b(customs?|nakeds?|deportivas?|touring|turisticas?|en v) gord[ao]s?\b/g,
    '$1 gran cilindrada',
  ],
  [
    /\bno (?:(?:quiero|que|sea|una?|las|me gustan?) )*automatic[ao]s?\b/g,
    'con marchas',
  ],
  [/\ben (?:primavera|verano|otono|invierno)\b/g, ''],
  [/\bpoquisim([oa])\b/g, 'muy poc$1'],
  [/\bpotentisima?o?s?\b/g, 'muy potente'],
  [/\b(barat|liger|rapid|baj|alt|car|pesad)[a-z]*isim([oa]s?)\b/g, 'muy $1$2'],
  [
    /\bcuanto menos (?:gast|consum)[a-z]*(?: gasolina)?,? mejor\b/g,
    'consumo muy bajo',
  ],
  // "Cuanto menos gaste, mejor" y "que gaste lo menos posible".
  [
    /\bcuanto (mas|menos) ((?!\d)[a-z]+)(?: (?:potencia|gasolina))?(?: y (?:mas )?([a-z]+))?,? mejor\b/g,
    'la que $1 $2 $3',
  ],
  [/\b(?:lo|el) minimo\b(?! (?:de )?\d)/g, 'lo menos'],
  [
    /\b(?:que )?(?:gast|consum)[a-z]* lo menos(?: posible)?\b/g,
    'consumo muy bajo',
  ],
  [
    /\b(?:que )?((?:gast|consum|pes|cuest|corr)[a-z]*) lo (mas|menos)(?: posible)?\b/g,
    'la que $2 $1',
  ],
  [/\blo (mas|menos) ([a-z]+) posible\b/g, 'la $1 $2'],
  [
    /\bque ((?:gast|consum|pes|cuest|corr)[a-z]*) (?:lo|el) maximo posible\b/g,
    (_, verb) => `la que ${verb.startsWith('corr') ? 'mas' : 'menos'} ${verb}`,
  ],
  // "Más potente que 100 CV" y "más ligera que 200 kg".
  [
    /\b(?:algo )?mas (?:potente|rapid[ao]|grande) que(?= (?:los )?\d)/g,
    'mas de',
  ],
  [
    /\b(?:algo )?(?:mas pesad|menos liger)[ao] que(?= (?:los )?\d)/g,
    'pese mas de',
  ],
  [
    /\b(?:algo )?(?:mas liger|menos pesad)[ao] que(?= (?:los )?\d)/g,
    'pese menos de',
  ],
  [
    /\b(?:algo )?(?:mas barat|menos car)[ao] que(?= (?:los )?\d)/g,
    'cueste menos de',
  ],
  // "Con 50 CV me sobra", "me sobra con 50 CV" y "50 CV, no quiero más".
  [new RegExp(`\\b(?:me )?(?:sobran?|basta) con (?=${AMOUNT})`, 'g'), 'hasta '],
  [
    new RegExp(
      `\\b(?:con )?(${AMOUNT}),? (?:me (?:sobran?|basta)|(?:y )?no (?:quiero|necesito|hace falta) mas)\\b(?! (?:de|que|[a-z]+[ao]s?)\\b)`,
      'g',
    ),
    'hasta $1',
  ],
  // "<200kg", ">70cv" y "2018+".
  [/ ?[<≤] ?=? ?(?=\d)/g, ' menos de '],
  [/ ?[>≥] ?=? ?(?=\d)/g, ' mas de '],
  [/(?<![a-z\d.])(\d{2,4})\+/g, 'desde $1'],
  [new RegExp(`(${AMOUNT})\\+`, 'g'), 'desde $1'],
  [new RegExp(`(?<!\\S)\\+ ?(?:de )?(?=${AMOUNT})`, 'g'), 'mas de '],
  [
    new RegExp(
      `(?<=^|[a-z,] )-(?: ?de )?(?=${AMOUNT})|(?<!\\b(?:al|lo|como|cuanto) )\\bmenos (?=${AMOUNT})`,
      'g',
    ),
    'menos de ',
  ],
  [
    /\b(?:nunca|no) he (?:tenido|llevado|conducido|montado en)(?: nunca)?(?: una)? moto(?: nunca)?\b|\bno tengo (?:mucha |ninguna )?experiencia\b|\bsin mucha experiencia\b/g,
    'principiante',
  ],
  [
    /\b((?:mid[oe]|altura|estatura)(?: de| es)?) ([12]) (\d\d)\b(?! ?(?:cv|cc))/g,
    '$1 $2.$3',
  ],
  [/\bv[- ]?twin\b/g, 'bicilindrica en v'],
  [/\bno (?:soy|es) (?:muy |tan |demasiado )?(?=alt[oa]\b)/g, 'no muy '],
  [
    /\b((?:no|sin) (?:quiero )?gastarme (?:mucho|demasiado)|(?:no|sin) (?:quiero )?gastar mucho(?= en una?\b))(?! dinero)/g,
    '$1 dinero',
  ],
  [
    /\b(?:a )?(principios|mediados|finales) de (?:los )?(?:anos )?(?:19)?([789]0|2000)\b/g,
    (_, part, decade) => {
      const start = decade === '2000' ? 2000 : 1900 + Number(decade);
      const [from, to] = PARTS_OF_DECADE[part] ?? [0, 9];
      return `entre ${start + from} y ${start + to}`;
    },
  ],
  // "De los 90 para atrás".
  [
    /\b(?:de )?(?:los |anos )+(?:19)?([789]0) (?:(?:para|hacia) (?:atras|abajo)|o antes)\b/g,
    'hasta 19$1',
  ],
  [
    /\b(?:de )?(?:los |anos |el )+2000 (?:(?:para|hacia) (?:atras|abajo)|o antes)\b/g,
    'hasta el ano 2000',
  ],
  // "De los 80 y los 90" y "de los 90 o los 2000".
  [
    /\b(?:los|anos) (?:19)?(?<from>[78]0) (?:o|y|a) (?:de )?(?:los )?(?:19)?(?<to>[89])0\b(?! ?[a-z€])/g,
    'entre 19$<from> y 19$<to>9',
  ],
  [
    /\b(?:los|anos) (?:19)?(?<from>[789]0) (?:o|y|a|hasta) (?:de )?(?:los )?2000\b(?! ?(?:cc|cv|€|euros))/g,
    'entre 19$<from> y 2009',
  ],
  [
    /\b(?:desde|de) (?:los |anos )+(?:19)?([789]0) (?:hasta|a) (?:los |anos )+(?:19)?([789])0\b(?! ?(?:cc|cv|caballos|kg|kilos))/g,
    'entre 19$1 y 19$29',
  ],
  [
    /\b(?:desde|a partir de) (?:los |anos )+(?:19)?([789]0)\b(?! ?(?:cc|cv|caballos|kw|kg|kilos|€|euros|km|mil))/g,
    'desde 19$1',
  ],
  [
    /\b(?:desde|a partir de) (?:los |anos )+2000\b(?! ?(?:cc|€|euros))/g,
    'desde 2000',
  ],
  [
    /\b(?:los |anos )+(?:19)?([789]0) (?=(?:en|para|hacia) (?:adelante|delante|arriba|aca)\b|o mas\b)/g,
    '19$1 ',
  ],
  [
    /\b(?:los |anos )+2000 (?=(?:en|para|hacia) (?:adelante|delante|arriba|aca)\b|o mas\b|(?:a|al|hasta) (?:el )?20\d\d)/g,
    '2000 ',
  ],
  // En una trail, "50/50" significa asfalto y campo.
  [/\b(?:50 ?\/ ?50|[6-9]0 ?\/ ?[1-4]0)\b/g, ''],
  // "MT07/09".
  [/(?<=\d{2}) ?\/ ?(?=\d{2,4}\b)/g, ' o '],
  [
    /\bno (?:es )?tanto (?:una? )?([^,.;|]+?) (?:como|sino) (?=una? )/g,
    'que no sea $1, ',
  ],
  [
    /\b(?:luego|despues|mas adelante|en el futuro)? ?(?:la |se )?(?:pueda |poder )?(?:deslimitar(?:la|se)?|quitar(?:le)? (?:la limitacion|el limitador))\b/g,
    ' limitable',
  ],
  // Los nombres de las carreteras no son cilindradas ni carnets. «Moto de carretera A2» sí indica
  // el carnet, pero no «por carretera A2» ni «carretera A2 Madrid».
  [
    /\b(nacional|(?:carretera(?! a[12]\b)|(?<=\b(?:la|por|mucha) )carretera|carretera(?= a[12] (?:(?:a|hacia|direccion) )?(?:madrid|barcelona|zaragoza|burgos|guadalajara|lleida|lerida|irun)\b)|autovia|autopista|ruta)(?= (?:[amn]|ap)-?\d)|ruta(?= \d\d\b)) (?:n|a|ap|m)?-?\d+\b(?! ?(?:km|kms|kilometros)\b)/g,
    '$1',
  ],
  // La M-30 rodea el centro de Madrid.
  [/\b(?:por|para|en) la m-?30\b/g, 'por ciudad y autovia'],
  [/\b(?:por|para|en) la (?:a|ap|n|m)-?\d+\b/g, 'por autovia'],
  [/\b(?:tipo|estilo|rollo) (?:una? )?harley\b/g, 'custom'],
  // "Retro tipo Triumph pero más barata" no busca una Triumph.
  [
    new RegExp(
      `\\b(${TYPE}) (?:tipo|estilo) (triumph|ducati|bmw|honda|yamaha|kawasaki|suzuki|ktm)(?= pero (?:mas (?:barat|economic)[ao]|de otra marca)\\b)`,
      'g',
    ),
    '$1 que no sea $2',
  ],
  [/(?<!\b(?:que|cual|cuales)(?: [a-z]+)? )\bes mejor que(?= l[ao]s? )/g, 'o'],
  [
    /\b([1-4]|dos|tres) (?:o|y|a) ([2-4]|dos|tres|cuatro) cilindros\b/g,
    (_, few = '', many) =>
      `${few} cilindro${few === '1' ? '' : 's'} o ${many} cilindros`,
  ],
  // Una moto de 95 CV solo se puede llevar con el A2 si se limita.
  [
    /\blimitad[ao]s?\b(?=.*\b(?:[5-9]\d|1\d\d) ?(?:cv|caballos))|(?<=\b(?:[5-9]\d|1\d\d) ?(?:cv|caballos)\b.*)\blimitad[ao]s?\b/g,
    'limitable',
  ],
  [
    /\blimitar(?:la)? (?:al?|para)(?: el)?(?: carnet)? (?=a-?2\b)/g,
    'limitable ',
  ],
  // Con el A2 se puede llevar una moto limitada a 35 kW, que son 48 CV.
  [
    /\blimit(?:ables?|ad[ao]s?|ar(?:la)?)(?: (?:a|al|para|hasta|en|el|carnet))+ (?:35 ?kw|4[78](?: ?(?:cv|caballos))?)\b/g,
    'limitable a2',
  ],
  // "De 600 u 800".
  [/(?<=\d(?: ?cc)? )u(?= \d{3}\b)/g, 'o'],
  [
    /\b(?:los |de )*primeros (?:anos )?(?:de los |del? )?2000\b/g,
    'entre 2000 y 2004',
  ],
  [/\bdel ([012]\d) al ([012]\d)\b(?! ?(?:cc|cv|%|de\b))/g, 'de 20$1 a 20$2'],
  // "Del 98" y "del 18".
  [/\bdel (?:ano )?'?(9\d)(?![\d.])/g, 'del 19$1'],
  [
    /\bdel (?:ano )?'?([012]\d)(?![\d.%]| ?(?:de|cc|cv|kw|kg|kilos|euros|€|litros|por ciento)(?![a-z]))/g,
    'del 20$1',
  ],
  // En "60 CV mínimo 7000 euros máximo", cada límite corresponde al número anterior.
  [
    /(\d+ ?[a-z€]*?) (max|min)[a-z.]*(?:,? (?:y )?)(\d+ ?[a-z€]*?) (max|min)[a-z.]*(?= *(?:$|[,.;|]|y\b))/g,
    '$2 $1, $4 $3',
  ],

  [/\b(teng[oa]|tiene) (\d\d anos) y (?=una? )/g, '$1 $2, $1 '],
  // Las motos que se han tenido no son las que se buscan.
  [
    /\b(?:nunca |no |ya )?he (?:tenido|llevado|probado|montado|conducido|cogido|pillado|manejado|usado)\b(?:(?!\b(?:y|pero) (?!(?:una?|la|en)\b))[^,.;|])*/g,
    '| ',
  ],

  // La fecha del carnet no es la de la moto.
  [
    /(\b(?:carnet?|licencia|permiso|(?:saque|sacado|saco) el)(?: (?:carnet?|del?|moto|coche|a1|a2|a|b|sacado|aprobado))*|\b(?:a1|a2|a|b) (?:sacado|aprobado)) (?:desde|en|del?) (?:el )?(?:ano )?(?:19|20)\d\d\b/g,
    '$1',
  ],
  [/\bllevo [a-z]+ndo\b[^,.;|\d]* desde (?:el )?(?:19|20)\d\d\b/g, '| '],
  [
    /\b(?:naci|nacid[oa]|soy|(?:mi primera moto (?=fue|era|la|en)|empece|empezo|aprendi|conduzco|monto|voy en moto|ando en moto)\b[^,.;|\d]*?) ?(?:desde|en|del?) (?:el )?(?:ano )?(?:(?:19|20)\d\d|[5-9]\d)\b(?! ?(?:cc|cv|caballos|kw|kg|kilos|€|euros))/g,
    '| ',
  ],
  [
    /\b(desde|a partir de|posterior(?:es)? a|despues de) (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) (?:del? )?(?=(?:19|20)\d\d\b)/g,
    '$1 ',
  ],
  // La fecha del viaje tampoco: "en agosto de 2027".
  [
    new RegExp(
      `\\b(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|verano|invierno|otono|(?<!\\b(?:vespa|et4|la|una) )primavera)(?: del?)? ${YEAR}\\b`,
      'g',
    ),
    '',
  ],
  // Reconoce "llevo 3 años con una 125", pero no "con el A2".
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
    /\b(?:no (?:quiero|busco|me (?:gustan?|vale))|nada|ningun[oa]?)(?: (?:nada|otra|cosa|ningun[oa]?|una?(?= (?:moto|marca))|motos?|marcas?))*,? (?:que no sean?|mas que)\b/g,
    'solo',
  ],

  [/\bno la quiero automatica\b|\bque tenga marchas\b/g, 'con marchas'],
  // El A2 también permite llevar las motos de A1.
  [/\ba-?1 (?:o|y|u) (?:el )?a-?2\b|\ba-?2 (?:o|y|u) (?:el )?a-?1\b/g, 'a2'],

  // Sin carenado se descartan los tipos que lo llevan siempre.
  [
    /(?<!(?:deportiv|turismo|touring).*)\bno (?:quiero )?(?:que )?(?:(?:sea|tenga|lleve) )?caren(?:ada|ado|aje)\b(?!.*(?:deportiv|turismo|touring))/g,
    'que no sea deportiva ni sport-turismo ni touring ni scooter',
  ],
  [
    /\b(?:no (?:quiero )?(?:que )?(?:(?:sea|tenga|lleve) )?(?:de |con )?|nada de |sin )(?:(?:cambio de|cambiar(?: de)?) )?(?:marchas|embrague)\b(?! (?:dur|pesad|suave))/g,
    'automatica',
  ],
  [
    /\b(?:sin|no tengo)(?: el| ningun)? carnet de moto\b(?=.*\b(?:coche|b)\b)|(?<=\b(?:coche|b)\b.*)\b(?:sin|no tengo)(?: el| ningun)? carnet de moto\b/g,
    '',
  ],

  // Rechazos.
  [/\bjamas\b/g, 'nunca'],
  [/\bnada (?=(?:muy|demasiado) )/g, 'no '],
  [
    /\bni (?:en pintura|hablar|loc[oa]|de broma|regalad[ao]|muert[oa])\b/g,
    'no',
  ],
  [/\bno quiero (?:acabar|terminar) con\b/g, 'no quiero'],
  [/\bapenas tengo experiencia\b/g, 'principiante'],
  [/\bapenas (?=mid[oe]\b|tengo \d|\d)/g, ''],
  [/\b(?:apenas|casi (?:no|nunca))\b/g, 'no'],
  [/ no (?=[a-z\d]+ si\b)/g, ' no, '],
  [
    /\b((?:no|ni)(?: (?:quiero|que|sea|ni))*) (?:muy|tan|demasiado) (?=deportiv)/g,
    '$1 ',
  ],
  [
    /\b(?:descart(?:a|o|ar|ad[oa]s?|ando)|(?<!para )evit(?:o|ar|ando)|olvidate de|detesto|aborrezco|odio|no (?:soporto|aguanto|me (?:valen?|sirven?)(?= [a-z\d]))|paso de(?! (?:(?:una?|mi|la)\b|(?:los )?\d)))\b|(?<=^|[,.;] ?)fuera\b(?! de\b)/g,
    'no quiero',
  ],
  [
    /\b(?:excepto|salvo|quitando|(?:tod[oa]s?|cualquier(?:a| cosa)) menos)\b(?! de\b)/g,
    'salvo',
  ],
  [/\b(?:distint[oa]|diferente)s? (?:a|de)\b/g, 'que no sea'],
  [/\bsino(?: que)?\b/g, ', quiero'],
  [/\b(?:en (?:vez|lugar) de|antes que)\b/g, '| no'],
  // En "No la MT-07, la MT-09" no hay conjunción, por lo que no es una lista de rechazos.
  [
    /\bno ((?:las?|una?|el) [^,.|]{1,25}), ?(?=(?:las?|una?|el) )(?![^,.]* (?:ni|y|o) )/g,
    'no $1, quiero ',
  ],

  // "No quiero la MT-07, Z900 vs CB650R".
  [/\bno ([^.|]*), ?(?=[^,.|]*\b(?:vs|versus|contra)\b)/g, 'no $1, quiero '],

  // Límites.
  [/\b(antes de|anterior(?:es)? a) los (?:anos )?(?=2000\b)/g, '$1 '],
  [/\b(antes de|anterior(?:es)? a) los (?:anos )?([789]0)\b/g, '$1 19$2'],
  [/\b(?:hacia|para) (?:arriba|adelante|delante|a?ca)\b/g, 'en adelante'],
  [/\b(?:(?:a partir )?del? )?((?:19|20)\d\d) en adelante\b/g, 'desde $1'],
  [/\b(?:hacia|para) (?:abajo|atras)\b/g, 'o menos'],
  [/\bcomo poco\b|\bcuanto menos\b(?! (?!de )[a-z])/g, 'al menos'],
  [/\b(?:a lo sumo|a lo mas|tope(?: de)?)(?= \d|$|[,.;])/g, 'maximo'],
  [
    new RegExp(
      `\\b(?:por encima de|superior(?:es)? a|mayor(?:es)? (?:de|a)|mas alt[ao]s? (?:de|que))${NUMBER_NEXT}`,
      'g',
    ),
    'mas de',
  ],
  [
    new RegExp(
      `\\b(?:por debajo de|inferior(?:es)? a|menor(?:es)? (?:de|a)|mas baj[ao]s? (?:de|que))${NUMBER_NEXT}`,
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
  [
    /\bno (?:llego a(?: los)?|(?:puedo|quiero) (?:gastar|pagar)(?:me)?|tengo mas que|(?:cueste|valga)) (?=\d{4,5}(?! ?(?!€|euros)[a-z\d]))/g,
    'hasta ',
  ],
  // "Más de 200 kilos no".
  [
    new RegExp(`\\b(?:mas de|desde) (${REFUSED}) ${NO_AFTER}`, 'g'),
    'hasta $1 | ',
  ],
  [
    new RegExp(`\\b(?:menos de|hasta) (${REFUSED}) ${NO_AFTER}`, 'g'),
    'desde $1 | ',
  ],
  // "De 125 sin pasar de 200 kg" no significa "de 125 hasta 200 kg".
  [/\b(?:sin|nunca) (?=(?:pas|super|sub|exced|lleg)ar|mas de)/g, 'que no '],
  [
    new RegExp(
      `${NO}${BETWEEN} llegu?(?:en?|ar)(?: (?:de|a|los|las))*(?= \\d)`,
      'g',
    ),
    '$1 menos de',
  ],
  [new RegExp(`${NO}${BETWEEN} ${PASS}(?= \\d)`, 'g'), '$1 hasta'],
  [
    new RegExp(`${NO}${BETWEEN} baj(?:en?|ar) del?(?: l[ao]s)?(?= \\d)`, 'g'),
    '$1 desde',
  ],
  [
    new RegExp(
      `\\b(?:pase|supere|suba|exceda)n?(?: (?:de|a|al|l[ao]s))*${WITH_UNIT}`,
      'g',
    ),
    'mas de',
  ],
  [
    new RegExp(
      `\\b(?:llegue|alcance)n?(?: (?:de|a|al|l[ao]s))*${WITH_UNIT}`,
      'g',
    ),
    'desde',
  ],
  [new RegExp(`\\bbajen? de(?: l[ao]s)?${WITH_UNIT}`, 'g'), 'menos de'],
  // "Que no sea de 2015 en adelante".
  [
    new RegExp(
      `${NO}${BETWEEN} (desde|hasta) (${YEAR})\\b(?! ?(?:€|eur|cc))`,
      'g',
    ),
    (_, words, limit, year) =>
      `${words} ${limit === 'desde' ? `hasta ${Number(year) - 1}` : `desde ${Number(year) + 1}`}`,
  ],
  // "Ni custom ni una scooter de más de 200 kg" descarta los dos tipos, y el límite se aplica a
  // todas las motos.
  [
    new RegExp(
      `(${REJECTS_BIKE}${ARTICLE} (?:(?:${TYPE}|${NAME})(?:, ?(?:una? )?${TYPE})*(?: ni${ARTICLE} (?:${TYPE}|${NAME}))+|${TYPE} [oy]${ARTICLE} (?:${TYPE}|motos?))) (?:(de|con|que (?:(pese|cueste|valga|gaste|consuma)|tenga)n?) )?(mas|menos(?= de (?:\\d+ ?(?:cc|cv|caballos|kw|nm)\\b|(?:19|20)\\d\\d\\b(?! ?(?:€|euros?|eur|km))|\\d{3}\\b(?! ?(?:€|euros?|eur|kg|kilos|km|mm|cm|l|litros))))) de${NUMBER_NEXT}(?= (?:unos )?[\\d.]+ ?(cc|cv|caballos|kw|nm)?)`,
      'g',
    ),
    (all, refused, link, verb = '', limit, power) => {
      const isNotSo = /\bno sean?\b/.test(refused);
      // "Que no sea Honda ni Yamaha, con más de 100 CV" y "sin electrónica ni maletas, de menos de 200 kg".
      const isWanted =
        (verb && limit === 'menos') ||
        (power && !link && !refused.endsWith(' con')) ||
        (isNotSo && (power || link === 'con')) ||
        (link === 'con'
          ? !BOTH_BIKES.test(refused)
          : !SURELY_BIKES.test(refused) && NOT_BIKES.test(refused));
      return isWanted
        ? all
        : `${refused} | que ${verb} ${limit === 'mas' ? 'hasta' : 'desde'}`;
    },
  ],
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
  // "Nada de tanques de 250 kilos".
  [
    /\b((?:no|nada|sin|ni|nunca)\b[^,.;|\d]*(?<!\b(?:mas|menos)) )de (?=\d+ ?(?:kg|kilos|€|euros?)(?![a-z]))/g,
    '$1hasta ',
  ],
  // En "Que no supere los 6000 euros ni los 200 kilos", el límite se aplica a los dos datos.
  [
    /\b(hasta|desde) (\d+(?:\.\d+)? ?[a-z€]+) (?:ni(?: (?:de|a))?(?: l[ao]s)?|y l[ao]s) (?=\d)/g,
    '$1 $2 y $1 ',
  ],

  [
    /\bno (?:llego|alcanzo)(?: bien)?(?: con los(?: dos)? pies(?: (?:al|el) suelo)?| (?:al|el) suelo)\b/g,
    'llegar al suelo',
  ],
  // "Que no pese 200 kilos".
  [
    /\bno (?:quiero )?(?:que )?(pese|gaste|consuma|mida|cueste|valga)n? (?=(?:los )?\d)/g,
    '$1 hasta ',
  ],
  [
    /\b(?:no (?:quiero )?(?:que )?(?:sea )?)?ni (?:muy |tan )?(?:grande ni (?:muy |tan )?pequena|pequena ni (?:muy |tan )?grande)\b/g,
    'media cilindrada',
  ],
  [
    /\b(?:no|ni) (?:quiero |busco )?(?:que )?(?:sea )?(?:una moto )?(?:muy |tan |demasiado )?grande\b/g,
    'ligera',
  ],
  // "Que no pese ni gaste mucho", "ni muy cara ni pesada".
  [
    new RegExp(
      `\\b(?:no|ni|sin)(?: (?:quiero|que|me))* ${VERBS}(?: (?:mucho|demasiado|tanto)\\b|(?= *(?:[,.;|]|$|(?:y|pero)\\b|ni (?!\\d))))`,
      'g',
    ),
    'no $1 mucho',
  ],
  [
    /\b(?:no|ni|sin)(?: (?:me gustan?|puedo con|quiero|busco|que|sean?|ser|muy|tan|demasiado|una?|las|motos?|algo))* (?=(?:alt[ao]s?(?! (?:consumo|potencia|cilindrada|velocidad|precio|peso|gama)s?)|(?:pesad|car|potente|rapid)[ao]?s?)\b)/g,
    'no muy ',
  ],

  // "Menos de 2000" no indica ni un año ni una cilindrada.
  [
    /\bscooters? (?:[a-z\d]+ +)?(?:de )?(?:hasta|maximo|como mucho|menos de) 1900\b(?! ?(?:cc|c\. ?c|cm|cub|de c|€|euros|centi))/g,
    '$& euros',
  ],
  [
    /(?<!\b(?:19|20)\d\d )\b((?:menos de|hasta|maximo(?: de)?|max\.?|como mucho) (?:1500|2000|2500)|tengo(?: unos)? [12]\d00)(?![\d.]| ?(?!(?:y|o|pero|con|para|por|en|que)\b)[a-z€])/g,
    '$1 euros',
  ],
  // Superlativos.
  [/\bcorr[ae] mas\b(?! de \d)/g, 'mas rapida'],
  [/\b(?:que )?menos (?:car[ao]s?|cuest[ae]n?|valga?n?|vale)\b/g, 'mas barata'],
  [/\b(?:que )?menos (?:pesad[ao]s?|pes[ae]n?)\b/g, 'mas ligera'],
  [/\b(?:que )?mas corr[ae]n?\b/g, 'mas rapida'],
  [/(?<!\bo )\bmas cv\b/g, 'mas caballos'],
  [
    /(?<!\b(?:la|las|deportiva|naked|trail|custom|moto) )\bmenos (?=potentes?\b(?! que\b))|(?<!\b(?:la|las|cual)\b(?: [a-z\d]+){0,3} )\bmenos (?=(?:rapid|alt)[ao]s?\b(?! que\b))/g,
    'poco ',
  ],
  // "Me saco el A el mes que viene".
  [/\bel a\b(?! ?(?:-|\d|[12]\b))/g, 'el carnet a,'],
  [/\b(deposito|asiento|consumo)(?: de)?, +(?=(?:hasta|desde) \d)/g, '$1 '],
  // "Que corra como mucho 160 km/h" es solo un límite y no pide que corra.
  [
    /\b(?<!\bno (?:que )?)(?:(?:que )?corra,?|(?:con )?(?:una? )?(?:potencia|velocidad(?: maxima| punta)?),?)(?= +(?:(?:que|de|al?|por|no|nunca|sin|lo|mas|menos|sea|como|sumo|maximo|minimo|max|min|mucho|tope|hasta|desde|encima|debajo|superior|inferior|mayor|menor|partir|unos|[.<>=]) *)*\d+ ?(?:km ?\/ ?h|kmh|k(?:m|ilometros) por hora|cv|caballos|kw)(?![a-z]))/g,
    '',
  ],
];

const LAST_LIMIT = new RegExp(
  `\\b(\\d+) ?(cc|cv|caballos|kw|kg|kilos|euros|€)((?: como minimo| o mas)?,? ?(?:(?:y|pero|e) )?(?:que )?(?:${MAX}|${MIN}) ?)(\\d+)(?![\\d.]| ?[a-z€])`,
  'g',
);

const FIRST_LIMIT = new RegExp(
  `\\b((?:${MIN}) (?!${YEAR}\\b)(\\d+))(,? (?:(?:y|pero) )?(?:${MAX}) (\\d+) ?(cc|cv|caballos|kw|kg|kilos|euros|€)(?![a-z]))`,
  'g',
);

/** Dos valores tan distintos no son límites del mismo dato. */
const isFarFrom = (a: string, b: string) =>
  Number(a) > Number(b) * 4 || Number(a) * 4 < Number(b);

/**
 * En "Al menos 70 cv pero no más de 100", el segundo límite se expresa en la misma unidad, salvo
 * que parezca un precio o un año.
 */
const repeatUnits = (text: string) =>
  text
    .replace(FIRST_LIMIT, (all, first, value, rest, limit, unit) =>
      // "Velocidad de más de 280 y menos de 200 kilos" se refiere a dos datos distintos.
      isFarFrom(limit, value) || Number(value) >= Number(limit)
        ? all
        : `${first} ${unit}${rest}`,
    )
    .replace(LAST_LIMIT, (all, value, unit, link, limit, offset, whole) => {
      const isPrice = Number(limit) > 1500 && !/€|euros/.test(unit);
      const isYear = new RegExp(`^${YEAR}$`).test(limit);
      // En "De 100 CV y menos de 200", la primera cifra no es un límite.
      const isLimit =
        / (?:como minimo|o mas)/.test(link) ||
        new RegExp(`(?:${MAX}|${MIN}) ?(?:los )?$`).test(
          whole.slice(0, offset),
        );
      return !isLimit || isPrice || isYear || isFarFrom(limit, value)
        ? all
        : `${value} ${unit}${link}${limit} ${unit}`;
    });

/** "1000 y pico" indica un valor algo superior. */
const withoutAndSome = (text: string) =>
  text.replace(
    /(?<![\d.])\b(?:de |unos )?(\d+) ?([a-z€]+)? y pico(?: de)?(?: (cc|cv|caballos|kilos|kg|euros|€)(?![a-z]))?/g,
    (_, value, before, after = before ?? '') => {
      const limit = `${Math.round(value * 1.2)} ${after}`;
      return /€|euro/.test(after)
        ? `hasta ${limit}`
        : `entre ${value} y ${limit}`;
    },
  );

/**
 * Unifica las formas de pedir, rechazar y limitar, para que las demás reglas no tengan que
 * reconocerlas todas.
 */
export const clarify = (text: string) =>
  repeatUnits(
    rewrite(
      withoutDoubts(
        withoutAndSome(
          withoutAsides(
            text.replace(/\b(?:q|ke)\b/g, 'que').replace(/\be (?=h?i)/g, 'y '),
          )
            .replace(/\bmil y pico\b/g, '1000 y pico')
            // Medir "1,70 y pico" equivale a medir 1,70.
            .replace(
              /(?<=\.\d+ ?(?:m|metros)?|\b(?:mid[oe]|altura|estatura)(?: [a-z]+)? \d+ ?(?:cm)?) y (?:pico|algo)\b/g,
              '',
            ),
        ),
      ),
      PLAIN,
    )
      .replace(/ +/g, ' ')
      .trim(),
  );
