import type { Category } from '~/catalog/schema';
import { THIS_YEAR } from './bikes';
import {
  anyLicence,
  type Criterion,
  equals,
  isMoped,
  isNoneOf,
  limitable,
  madeBetween,
  most,
  popular,
  prefer,
  ridableWith,
  suits,
  usesA2,
  within,
} from './criteria';
import type { Range } from './reader';

// 'sport-touring' va antes que 'touring' para que este no tome parte del nombre, y 'classic' antes
// que 'naked' porque una "naked retro" es una clásica.
export const CATEGORY_WORDS: [Category, string][] = [
  [
    'sport-touring',
    'sport[ -]?(?:touring|turismo|tourer)|turismo deportiv[oa]',
  ],
  [
    'classic',
    '(?:nakeds? )?(?:clasic[oa]s?|(?:neo[ -]?)?retro|cafe racers?|scramblers?|vintage)(?: nakeds?)?',
  ],
  ['naked', '(?:h[iy]per|super)?na[kq]u?(?:eds?|es)|desnudas?|roadsters?'],
  [
    'sport',
    '(?:super|hiper)?deporti[vb][oa]s?|superbikes?|supersport|carenadas?',
  ],
  ['touring', '(?:gran )?touring|tourers?|gran turismo|turisticas?'],
  [
    'adventure',
    '(?:maxi ?)?trail(?:era)?s?|todoterrenos?|adventure|aventur(?:as?|eras?)',
  ],
  ['custom', 'custo[mn]s?|cruisers?|choppers?|bobbers?'],
  ['scooter', '(?:maxi ?)?e?s[ckq](?:oo|o|u)t+ers?'],
  ['enduro', 'enduros?'],
  ['supermoto', 'supermotos?|super motos?|supermotards?|motards?'],
  ['cross', '(?:moto ?)?cross'],
  ['trial', 'trial'],
];

/** Es el único indicio del catálogo, porque las scooters no llevan marchas. */
export const automatic = suits('Automática (solo consta en los scooters)', {
  scooter: 1,
});

export const calm = prefer('powerKw', 15, 90, 'Potencia tranquila');
export const roadPower = prefer('powerKw', 45, 11, 'Potencia para carretera');

type Rule = [pattern: string, criteria: Criterion[]];

/** Se mantiene separada de `RULES` porque "no tengo el A2" no pide una moto que no sea de A2. */
export const LICENCE_RULES: Rule[] = [
  [
    '\\b(?:limitables?|pued[ae]n? limitar(?:se)?)\\b(?: (?:(?:a|al|para)(?: el)? )?(?:carnet )?a-?2\\b)?|\\ba-?2 limitables?\\b',
    [limitable],
  ],
  [
    '\\ba-?2\\b|(?<!\\b(?:presupuesto|dinero|velocidad|edicion|serie|espacio|experiencia|tiempo|uso)(?: muy| algo| bastante| es)* )\\blimitad[ao]s?\\b',
    [ridableWith('A2', 'Carnet A2'), usesA2],
  ],
  ['\\ba-?1\\b', [ridableWith('A1', 'Carnet A1')]],
  [
    '\\b(?:carnet|carne|permiso|licencia) (?:del? )?(?:coche|b)\\b|\\b(?:el|solo) (?:b|de coche)\\b',
    [
      ridableWith(
        'A1',
        'Carnet de coche con más de 3 años',
        'Con el B hacen falta tres años de carnet.',
      ),
    ],
  ],
  [
    '\\bcochenovel\\b',
    [
      ridableWith(
        'AM',
        'Carnet de coche con menos de 3 años: solo ciclomotores y triciclos',
        'Con el B desde hace menos de tres años todavía no puedes llevar una moto de 125, solo ciclomotores y vehículos homologados como triciclo. Hasta los 21 años, el triciclo no puede pasar de 15 kW.',
      ),
    ],
  ],
  [
    '\\b(?:carnet|carne|permiso|licencia|el) (?:de )?am\\b|\\bciclomotor(?:es)?\\b',
    [ridableWith('AM', 'Carnet AM'), isMoped],
  ],
  // Con esas edades no se puede llevar ninguna moto mayor.
  ['\\b15 anos\\b', [ridableWith('AM', 'Carnet AM, por la edad'), isMoped]],
  [
    '\\b(?:carnet|carne|permiso|licencia|el|saque el|saco el) a\\b(?= *(?:[,.;|?]|$|(?:y|pero|para|que|desde|hace|quiero|busco|con|sin|de|hasta)\\b))',
    [anyLicence],
  ],
  ['\\b1[67] anos\\b', [ridableWith('A1', 'Carnet A1, por la edad')]],
  // El carnet A no se puede obtener hasta los 20 años.
  ['\\b1[89] anos\\b', [ridableWith('A2', 'Carnet A2, por la edad')]],
];

// El texto intermedio no se consume, porque se lee aparte: "la honda más potente".
const THE_MOST =
  '(?<=^(?:mas [a-z]+)?[ |y]*|^ *(?:(?!(?:algo|una?|mucho|poco|otra|pero|busco|quiero|necesito|prefiero|tengo|que|sea|para)\\b)[a-z\\d|]+ +){1,5}|\\b(?:el|las?|los|cual(?:es)?)\\b(?: +(?!(?:mas|algo|una?|pero|quiero|busco)\\b)[a-z\\d|]+){0,5} +)mas ';
const THE_LEAST = THE_MOST.replace(/mas $/, 'menos ');
// "Más económica de consumo" no pide la más barata.
const NOT_THAN =
  '\\b(?! (?:que (?:una?|las?|el|los|mi)|de (?:consumo|gasolina))\\b| \\| parecido)';

/** Circular a diario por autovía no equivale a circular por ciudad. */
const NO_MOTORWAY = '(?!.*\\bauto(?:via|pista))(?<!\\bauto(?:via|pista)\\b.*)';

/** Tamaño expresado sin cifras. */
const aboutSize = (range: Range, label: string): Criterion => ({
  ...within('displacementCc', range, label),
  isVague: true,
});

const layoutV = equals('engineLayout', 'v', 'Motor en V');
/** Si la ficha no incluye el dato, a veces figura en el nombre: "Panigale V4". */
const inV: Criterion = {
  ...layoutV,
  score: (bike) =>
    layoutV.score(bike) ?? (/\bV[24]\b/.test(bike.model) ? 1 : undefined),
};

/** Palabras que designan un tipo de moto. */
export const TYPE = `(?:${CATEGORY_WORDS.map(([, words]) => words).join('|')})`;

/** Los usuarios no distinguen la refrigeración por aire de la refrigeración por aire y aceite. */
const byAir: Criterion = {
  ...equals('cooling', 'air', 'Refrigeración por aire'),
  score: ({ specs: { cooling } }) => cooling && Number(cooling !== 'liquid'),
};

const onRoad = suits('Carretera', {
  'sport-touring': 1,
  naked: 0.9,
  touring: 0.9,
  sport: 0.9,
  adventure: 0.8,
  classic: 0.7,
  custom: 0.7,
  supermoto: 0.4,
  scooter: 0.3,
});

export const RULES: Rule[] = [
  [
    `${THE_MOST}potentes?${NOT_THAN}|\\bmas (?:potencia|caballos)${NOT_THAN}`,
    [most('powerKw', 'max', 'La más potente')],
  ],
  [
    '\\bmenos potentes?\\b(?! que\\b)',
    [most('powerKw', 'min', 'La menos potente')],
  ],
  [`\\bmas par${NOT_THAN}`, [most('torqueNm', 'max', 'La de más par')]],
  [
    `${THE_LEAST}rapid[ao]s?${NOT_THAN}|\\bque menos corr[ae]n?\\b`,
    [most('topSpeedKmh', 'min', 'La menos rápida')],
  ],
  [
    `${THE_MOST}(?:rapid|veloz)[a-z]*${NOT_THAN}|\\bmas velocidad(?: (?:punta|maxima))?${NOT_THAN}`,
    [most('topSpeedKmh', 'max', 'La más rápida')],
  ],
  [
    `${THE_MOST}liger[ao]s?${NOT_THAN}|\\b(?:menos|menor) peso${NOT_THAN}`,
    [most('weightKg', 'min', 'La más ligera')],
  ],
  [
    `${THE_MOST}(?:barat|economic)[ao]s?${NOT_THAN}`,
    [most('priceEur', 'min', 'La más barata')],
  ],
  [
    `${THE_MOST}baj[ao]s?${NOT_THAN}|${THE_LEAST}alt[ao]s?${NOT_THAN}`,
    [most('seatHeightMm', 'min', 'La de asiento más bajo')],
  ],
  [
    `${THE_MOST}alt[ao]s?${NOT_THAN}`,
    [most('seatHeightMm', 'max', 'La de asiento más alto')],
  ],
  [
    `\\b(?:mas|mayor) cilindrada${NOT_THAN}(?! (?:de|a) \\d)`,
    [most('displacementCc', 'max', 'La de más cilindrada')],
  ],
  [`${THE_MOST}car[ao]s?${NOT_THAN}`, [most('priceEur', 'max', 'La más cara')]],
  // Es el único indicio del catálogo, porque los scooters no llevan marchas.
  [
    '\\bcon marchas\\b|(?<!cambio |automatico )\\bde marchas\\b|(?<=\\b\\d{3} )marchas\\b|\\bcambio manual\\b',
    [{ ...isNoneOf(['scooter']), label: 'Con marchas: que no sea scooter' }],
  ],
  [
    '\\b(?:monocilindric[ao]s?|(?:un|1|solo) cilindro)\\b',
    [equals('cylinders', 1, 'Un cilindro')],
  ],
  [
    '\\b(?:bicilindric[ao]s?|(?<!mas de )(?:dos|2) cilindros)\\b',
    [equals('cylinders', 2, 'Dos cilindros')],
  ],
  [
    '\\b(?:tricilindric[ao]s?|(?:tres|3) cilindros)\\b',
    [equals('cylinders', 3, 'Tres cilindros')],
  ],
  [
    '\\b(?:tetracilindric[ao]s?|(?:cuatro|4) cilindros)\\b',
    [equals('cylinders', 4, 'Cuatro cilindros')],
  ],
  ['\\b(?:seis|6) cilindros\\b', [equals('cylinders', 6, 'Seis cilindros')]],
  ['\\ben linea\\b', [equals('engineLayout', 'inline', 'Motor en línea')]],
  ['\\bboxer\\b', [equals('engineLayout', 'boxer', 'Motor bóxer')]],
  ['\\b(?:motor )?en v\\b', [inV]],
  ['\\bcardan\\b', [equals('finalDrive', 'shaft', 'Transmisión por cardán')]],
  [
    '\\b(?:refrigera[a-z]* )?(?:liquida|(?:por|(?<!motos? )de) (?:agua|liquido))\\b',
    [equals('cooling', 'liquid', 'Refrigeración líquida')],
  ],
  ['\\b(?:refrigera[a-z]* (?:(?:por|de) )?|(?:por|de) )aire\\b', [byAir]],
  ['\\bcadena\\b', [equals('finalDrive', 'chain', 'Transmisión por cadena')]],
  ['\\bcorrea\\b', [equals('finalDrive', 'belt', 'Transmisión por correa')]],
  [
    '\\bconsum[a-z]* mu[iy] (?:bajo|poco|reducido)|\\bmuy (?:bajo|poco) consumo|\\b(?:gaste|consuma) muy poco',
    [prefer('consumptionL100Km', 2, 7, 'Consumo muy bajo', 5)],
  ],
  [
    '\\b(?:no|sin) (?:quiero )?(?:gast|consum)[a-z]* (?:mucho|mucha|demasiad[oa]|nada)(?: (?:en )?gasolina)?(?! dinero)|\\bconsumo (?:bajo|reducido|contenido|minimo)|\\b(?:bajo|poco|buen|mejor) consumo|\\b(?:gast|consum)[a-z]* (?:poco|poca|menos)\\b(?! dinero)(?: gasolina)?|\\bahorr(?!ad|os)[a-z]*(?: en)?(?: gasolina)?|\\beconomica de (?:consumo|gasolina)|\\bmecher[oa]\\b',
    [prefer('consumptionL100Km', 2, 7, 'Consumo bajo', 3)],
  ],
  [
    '\\b(?:muy |mas )?(?:liger[ao]s?|ligerit[ao]|manejables?|agil(?:es)?)\\b|\\bpoco peso\\b|\\bmenos (?:peso|kilos)\\b(?! de)|\\bpes[ae]n? (?:poco|menos)\\b(?! de)|\\bmotos? pequen(?:it)?as?\\b|(?:\\||\\balgo) *(?:muy |mas )?pequen(?:it)?[ao]s?\\b|\\bno (?:pese mucho|muy pesad[ao]s?)\\b|\\bfacil(?:es)? (?:de|para) aparcar\\b',
    [prefer('weightKg', 110, 260, 'Ligera')],
  ],
  [
    '\\b(?:no muy|poco) (?:potente|rapid[ao])s?\\b|\\bpoca potencia\\b|\\b(?:no|sin) (?:[a-z]+ ){0,3}(?:mucha|tanta|demasiada) potencia\\b|\\bno corra mucho\\b|\\btranquil(?:it)?[ao]s?\\b|\\bsuavecit[ao]s?\\b|\\bsuav(?:es?|it[ao]s?)\\b',
    [calm],
  ],
  [
    '(?<!\\bcarg[a-z]* (?:muy |mas )?)\\b(?:muy |mas )?(?:potentes?|rapid[ao]s?|veloz|veloces)\\b|\\b(?:mucha|buena|bastante|con|tenga|quiero|busco) (?:potencia|velocidad(?: punta)?)\\b(?! *(?:minima|maxima|superior|inferior|mayor|menor|entre|de|desde|hasta|mas|menos|\\|))|\\bcorra mucho\\b|\\bque (?:corra|empuje)\\b|\\bmas (?:motor|chicha|caballos|cv|fuerza|empuje|nervio|garra|brio|punch|gas|alegria|prestaciones|brut[ao]|burr[ao]|caner[ao])\\b|\\b(?:ande|responda) mas\\b',
    [prefer('powerKw', 150, 10, 'Potente')],
  ],
  [
    '\\b(?:mucho|buen) par\\b|\\bpar (?:motor )?(?:abajo|(?:en|a) bajas?)\\b|\\bbuenos bajos\\b',
    [prefer('torqueNm', 120, 40, 'Mucho par')],
  ],
  [
    '\\bque menos (?:gast|consum)[a-z]*|\\b(?:minimo|menor|menos) consumo',
    [most('consumptionL100Km', 'min', 'La que menos gasta')],
  ],
  [
    '\\b(?:mas|mayor|maxima) autonomia\\b|\\bhaga mas (?:km|kms|kilometros)\\b',
    [most('rangeKm', 'max', 'La de más autonomía')],
  ],
  [
    '\\b(?:mas|mayor) deposito\\b|\\bdeposito mas grande\\b',
    [most('tankL', 'max', 'La de más depósito')],
  ],
  ['\\bmas (?:vendid|popular|conocid)[a-z]*\\b', [popular]],
  ['\\bautonomia\\b', [prefer('rangeKm', 450, 150, 'Mucha autonomía', 3)]],
  [
    '\\b(?:gran )?deposito(?: grande)?\\b(?! (?:muy )?pequen)',
    [prefer('tankL', 22, 10, 'Depósito grande')],
  ],
  [
    // El tipo ya se ha leído y en su lugar hay una barra: "primera scooter".
    '\\bprincipiantes?\\b|\\bfacil(?:es)? de (?:llevar|manejar|conducir)\\b|\\bnovat[oa]s?\\b|\\bprimer[oa]? moto\\b|\\bmi primera\\b(?! (?:opcion|eleccion|idea|ruta|hij[ao])\\b)|(?<!\\bla )\\bprimer[oa]?\\b(?= *(?:\\||125\\b))|\\baprender\\b|\\bempiez[ao]\\b|\\bempezar\\b|\\bsin experiencia\\b|\\bsoy (?:muy )?nuev[oa]\\b|\\bnuev[oa] en (?:esto|las? motos?|el mundo)\\b|\\b(?:algo|motos?|muy|sea) facil(?:it[ao])?\\b|(?<!\\b(?:pistas?|caminos?) )\\bfacil(?:es)?\\b(?= *(?:$|[,.;|]))',
    [
      prefer('powerKw', 20, 75, 'Potencia fácil de llevar'),
      prefer('weightKg', 130, 240, 'Peso contenido', 1),
    ],
  ],
  [
    '\\bbarat[ao]s?\\b|\\bsin un duro\\b|\\beconomic[ao]s?\\b|\\bpoco dinero\\b|\\bno tengo mucho dinero\\b|\\bno (?:cueste|valga) mucho\\b|\\b(?:no|sin) (?:[a-z]+ )?gast[a-z]* (?:mucho|demasiado) dinero\\b|\\bsin arruinar[a-z]*\\b|\\bno muy car[ao]s?\\b|\\bpresupuesto (?:muy |algo |bastante )?(?:limitado|ajustado|justo|bajo|reducido)\\b|\\bbuen precio\\b|\\b(?:cueste|valga) menos\\b(?! de)|\\b(?:menos|mejor) (?:precio|dinero|pasta)\\b(?! de)|\\bprecio (?:muy )?(?:bajo|ajustado)\\b|\\basequibles?\\b',
    [prefer('priceEur', 2000, 15000, 'Precio bajo', 4)],
  ],
  [
    '\\bno (?:muy |sean? (?:muy )?)?(?:viej|antigu)[ao]s?\\b',
    [
      {
        ...madeBetween(
          { min: THIS_YEAR - 10 },
          `De los últimos 10 años: desde ${THIS_YEAR - 10}`,
        ),
        isVague: true,
      },
    ],
  ],
  [
    '(?<!\\bo mas )\\b(?:nuev|modern)[ao]s?\\b|\\bmas nuevecit[ao]\\b|\\b(?:menos|no tan) (?:viej|antigu)[ao]s?\\b|(?<!\\bmi (?:[a-z]+ )?)\\bactual(?:es)?\\b',
    [
      {
        ...madeBetween(
          { min: THIS_YEAR - 1 },
          `Modelo actual: desde ${THIS_YEAR - 1}`,
        ),
        isVague: true,
      },
    ],
  ],
  [
    '\\b(?:gran(?:des?)?|alta) cilindrada\\b|\\bcilindrada (?:grande|alta)\\b|\\bmotor (?:gord|grand)[aeo]\\b|\\bmucha cilindrada\\b',
    [aboutSize({ min: 750 }, 'Gran cilindrada: desde 750 cc')],
  ],
  [
    '(?<=(?:^|[|,] *|(?<!\\bparezca )\\b(?:una?|algo|y|motos?|muy|bastante|bien) ))grandes?\\b|\\b(?:motos?|algo|una) (?:muy |bien |mas )?gord[ao]s?\\b',
    [aboutSize({ min: 500 }, 'Moto grande: desde 500 cc')],
  ],
  // `rephrase` los introduce en lugar de "maxitrail" y "maxiscooter".
  ['\\bmaxi900\\b', [aboutSize({ min: 900 }, 'Cilindrada: desde 900 cc')]],
  ['\\bmaxi250\\b', [aboutSize({ min: 250 }, 'Cilindrada: desde 250 cc')]],
  [
    '\\bmedia cilindrada\\b|\\bcilindrada media\\b',
    [aboutSize({ min: 400, max: 800 }, 'Cilindrada media: de 400 a 800 cc')],
  ],
  [
    '\\b(?:poca|baja|pequena) cilindrada\\b|\\bcilindrada (?:baja|pequena)\\b',
    [aboutSize({ max: 250 }, 'Poca cilindrada: hasta 250 cc')],
  ],
  [
    `\\bciudad(?:es)?\\b|\\bcentro\\b|\\burban[oa]s?\\b|\\bcallejear\\b|\\btrafico\\b|\\batascos?\\b|\\b(?:ir )?(?:al?|volver del|venir del|el) (?:trabajo|trabajar|curro|currar|la oficina)\\b${NO_MOTORWAY}|\\bpara (?:trabajar|currar)\\b(?! (?:(?:en|por) (?:el |la |los )?(?:campo|finca|monte|huerta|pistas?|caminos)|con el ganado|de guardia)\\b)${NO_MOTORWAY}|\\bde compras\\b|\\btodos los dias\\b|\\bdia a dia\\b|\\brecados\\b|\\b(?:a|para) clase\\b|\\b(?:por|para|en) (?:madrid|barcelona|valencia|sevilla|zaragoza|malaga|murcia|bilbao|alicante)\\b|\\b(?:repart|mensajer)[a-z]*\\b|\\bglovo\\b|\\b(?:universidad|instituto|insti|colegio|cole)\\b|\\bdiario\\b${NO_MOTORWAY}`,
    [
      suits('Ciudad', {
        scooter: 1,
        naked: 0.8,
        supermoto: 0.6,
        classic: 0.6,
        adventure: 0.3,
        custom: 0.3,
        enduro: 0.2,
        sport: 0.1,
        'sport-touring': 0.1,
      }),
      prefer('weightKg', 110, 240, 'Ágil entre el tráfico', 1),
    ],
  ],
  [
    '\\bautopistas?\\b|\\bautovias?\\b',
    [prefer('powerKw', 45, 11, 'Potencia para autovía', 5)],
  ],
  [
    '\\b(?:cambio |embrague )?automatic[ao]s?\\b(?: dct)?|\\bdct\\b|\\bsin marchas\\b',
    [automatic],
  ],
  [
    '\\bviaj[a-z]*\\b(?: largos?\\b)?|\\bescapad[a-z]*\\b|\\brutera?s?\\b|\\brutear\\b|\\btrayectos largos\\b|\\bhacer (?:muchos )?(?:kilometros|kms?)\\b|\\brutas?(?: largas?)?\\b|\\bturismo\\b|\\blargas? distancias?\\b|\\bvacaciones\\b|\\b(?:alpes|pirineos|dolomitas|europa|marruecos|cabo norte)\\b',
    [
      suits('Viajes', {
        touring: 1,
        'sport-touring': 1,
        adventure: 0.9,
        custom: 0.4,
        naked: 0.3,
        sport: 0.2,
        classic: 0.2,
        scooter: 0.1,
      }),
      prefer('powerKw', 75, 20, 'Potencia para viajar', 1),
    ],
  ],
  [
    '\\bfuera de (?:la )?(?:carretera|asfalto)\\b|\\bcampo\\b|\\bmonte\\b|\\boff ?-?road\\b|\\b(?:pistas? (?:de )?)?tierra\\b|\\bpistas? forestal(?:es)?\\b|\\bcaminos\\b|\\bpistas\\b(?: faciles\\b)?|\\bbarro\\b',
    [
      {
        ...suits('Campo', {
          enduro: 1,
          adventure: 0.8,
          cross: 0.8,
          trial: 0.6,
          supermoto: 0.1,
        }),
        isOffRoad: true,
      },
    ],
  ],
  [
    '\\bcircuitos?\\b|\\bcarreras?\\b|\\bpista\\b|\\btandas\\b',
    [
      suits('Circuito', {
        sport: 1,
        supermoto: 0.6,
        naked: 0.4,
        'sport-touring': 0.2,
      }),
      prefer('powerKw', 110, 40, 'Potencia para circuito'),
    ],
  ],
  [
    '\\bcurv(?:as|ear|eo)\\b|\\brevirad[ao]s?\\b|\\b(?:puertos? |carreteras? )(?:de )?montana\\b|\\bpuertos?\\b|(?<!macbor )\\bmontanas?\\b|\\b(?:la|por|de) sierra\\b',
    [
      suits('Curvas', {
        naked: 1,
        sport: 0.9,
        supermoto: 0.8,
        'sport-touring': 0.7,
        adventure: 0.6,
        classic: 0.4,
      }),
    ],
  ],
  [
    '\\bcarreteras?\\b|(?<!\\b(?:del|salir de|poco|acabe el) )\\basfalto\\b',
    [onRoad, roadPower],
  ],
  // Para pasear no hace falta potencia.
  ['\\bpase(?:ar|os?)\\b', [onRoad]],
  [
    '\\bpasajer[oa]s?\\b|\\bacompanantes?\\b|\\b(?:dos|2) personas\\b|\\b(?:para|viajar|ir|irnos|vamos|viajes) (?:l[ao]s )?(?:dos|2)(?: personas)?\\b(?! (?:\\d|cascos))|\\b(?:con|llevar a?|detras)(?: de)? (?:la |el |mi |mis )?(?:pareja|parienta|churri|mujer|marido|novi[oa]s?|hij[oa]s?|amig[oa]s?)\\b|\\bllevar a l[ao]s (?:hij|nin)[oa]s\\b|\\bpaquete\\b|[|] *l[ao]s (?:dos|2)\\b(?! \\d)|\\b(?:a|ir|vamos) (?:dos|2)\\b(?! \\d)|\\ben pareja\\b|\\ba duo\\b',
    [
      suits('Llevar pasajero', {
        touring: 1,
        'sport-touring': 0.9,
        adventure: 0.9,
        scooter: 0.7,
        custom: 0.6,
        naked: 0.5,
        classic: 0.5,
        sport: 0.2,
      }),
    ],
  ],
];

export const UNSUPPORTED: [string, string][] = [
  // `clarify` lo introduce en lugar de "salvo que sea eléctrica".
  ['\\bexcepcionante\\b', 'las excepciones a lo que descartas'],
  // `rephrase` lo introduce en lugar de "mi hijo de 12 años".
  [
    '\\binfantil(?:es)?\\b|\\bpara una? (?:nin|cri)[oa]\\b(?= *(?:$|[,.;|]))',
    'la edad (con menos de 15 años no hay carnet)',
  ],
  // `rephrase` lo introduce en lugar de "como la mt07".
  ['\\bparecido\\b', 'el parecido con otra moto'],
  // `rephrase` lo introduce en lugar de "peso 80 kg".
  ['\\bpesopiloto\\b', 'el peso de quien la conduce'],
  // `rephrase` lo introduce en lugar de "60 km diarios".
  ['\\btrayecto\\b', 'los kilómetros que haces'],
  // `rephrase` lo introduce en lugar de "20000 km".
  [
    '\\bkilometraje\\b|\\bpocos (?:km|kilometros)\\b',
    'los kilómetros recorridos',
  ],
  [
    '\\b(?:chin|japones|italian|europe|aleman|american|ingles|britanic|corean|indi|austriac|taiwanes|frances|espanol|suec)[ao]?s?\\b',
    'el país de la marca',
  ],
  [
    '\\bfiab[a-z]*\\b|\\baguant[a-z]*\\b|\\bdurader[ao]s?\\b|\\baver[a-z]*\\b',
    'la fiabilidad',
  ],
  ['\\b(?:in)?comod[a-z]*\\b|\\bconfort[a-z]*\\b', 'la comodidad'],
  ['\\b(?:postura|erguid[ao])\\b', 'la postura de conducción'],
  [
    '\\bmantenimiento\\b|\\brevisiones\\b|(?<!\\b(?:algo|muy|mas|bien|estoy|estar) )\\bseguro\\b',
    'el coste de mantenimiento o del seguro',
  ],
  // `rephrase` lo introduce en lugar de "de 0 a 100".
  ['\\bacelera[a-z]*\\b', 'la aceleración'],
  ['\\bvibraciones\\b|\\bvibr[ae]n?\\b', 'las vibraciones'],
  [
    '\\b(?:(?:haga|meta) )?(?:(?:poco|mucho) )?ruido\\b|\\bruidos[ao]s?\\b|\\bsilencios[ao]s?\\b|\\bsonido\\b|\\bsuene?\\b',
    'el sonido',
  ],
  ['\\b(?:bonit|guap|bell|chul)[ao]s?\\b|\\bque mole\\b', 'la estética'],
  [
    '(?<!\\b(?:estoy|estar)(?: [a-z]+)? )\\bseguras?\\b|\\bseguridad\\b',
    'la seguridad',
  ],
  ['\\bcalidad ?-? ?precio\\b', 'la relación calidad-precio'],
  [
    '\\b(?:hueco|sitio|espacio) (?:para|bajo) (?:el |un |dos )?(?:cascos?|asiento)\\b|\\bquepan? (?:el |un |dos )?cascos?\\b',
    'el hueco para el casco',
  ],
  ['\\bruedas? (?:grande|alta|pequena)s?\\b', 'el tamaño de las ruedas'],
  [
    '\\b(?:guard|duerm|aparc)[a-z]* (?:siempre )?en (?:la calle|(?:el |un )?garaje)\\b',
    'dónde la guardas',
  ],
  [
    '\\bpolivalentes?\\b|\\btodo uso\\b|\\b(?:para|sirva en) (?:un poco de )?to(?:do)?\\b(?! (?:el|lo|tipo|terreno)\\b)',
    'si una moto sirve para todo',
  ],
  [
    '\\bcolor(?:es)?\\b|\\b(?:roj|negr|blanc|amarill)[ao]s?\\b|\\b(?:azul|verde|gris|naranja)(?:es|s)?\\b',
    'el color',
  ],
  // `rephrase` lo introduce en lugar de "a 6000 rpm".
  ['\\brevoluciones\\b', 'las revoluciones del motor'],
  ['\\bmatriculables?\\b', 'si se puede matricular'],
  ['\\beuro ?[3-6]\\b', 'la norma de emisiones'],
  [
    '\\betiqueta(?: (?:(?:medio)?ambiental|eco|cero|[0bc]))?\\b',
    'la etiqueta ambiental',
  ],
  ['\\b(?:tres|3) ruedas\\b', 'el número de ruedas'],
  ['\\b(?:dos|2|cuatro|4) ?t(?:iempos)?\\b', 'los tiempos del motor'],
  [
    '\\bequipaje\\b|\\balforjas?\\b|\\bmalet(?:as?|eros?)\\b|\\bbaul\\b|\\bparabrisas\\b|\\bcupula\\b|\\bpantalla\\b|\\bcontrol (?:de )?(?:crucero|traccion)\\b|\\bquick ?shifter\\b|\\bpunos calefactables\\b',
    'el equipamiento',
  ],
  ['\\babs\\b', 'el ABS'],
  ['\\bcarg[a-z]* (?:muy |mas )?rapid[ao]s?\\b', 'el tiempo de carga'],
  [
    '\\bsegunda mano\\b|\\busad[ao]s?\\b|\\bocasion\\b',
    'el precio de segunda mano',
  ],
];
