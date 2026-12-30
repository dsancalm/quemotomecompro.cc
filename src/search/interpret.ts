import type { Category, IndexedBike } from '~/catalog/schema';
import {
  anyLicence,
  type Criterion,
  isElectric,
  isMoped,
  isNoneOf,
  isNotBoth,
  isNotNamed,
  isNotOfBrand,
  isOfBrand,
  isOneOf,
  joinChoices,
  limitable,
  not,
  preferModel,
  usesA2,
} from './criteria';
import { isFiller } from './filler';
import {
  brandPattern,
  findBrands,
  findModel,
  isOfBrands,
  missingVersion,
  splitBrand,
} from './names';
import {
  havingPower,
  PERIOD,
  readBareNumbers,
  readQuantities,
  readRejectedNumbers,
  readYears,
  sizeOrYear,
} from './quantities';
import { isRejected, isRejectedAfter, REJECTION, Reader } from './reader';
import { introduceOwn, type Reference, readReference } from './reference';
import { rephrase } from './rephrase';
import { readRider } from './rider';
import { normalize } from './text';
import {
  automatic,
  CATEGORY_WORDS,
  calm,
  LICENCE_RULES,
  RULES,
  roadPower,
  TYPE,
  UNSUPPORTED,
} from './vocabulary';

export interface Request {
  criteria: Criterion[];
  brands: string[];
  excludedBrands: string[];
  /** Motos cuyo nombre se cita, si las hay. */
  named: IndexedBike[] | undefined;
  /** Nombre tal como se ha escrito. */
  name?: string | undefined;
  /** Modelo citado que no es del tipo que se pide. */
  misfit?: string | undefined;
  /** Moto que se ha tomado como referencia, si puede ser de otros años. */
  assumed?: string | undefined;
  /** Datos solicitados que no incluye ninguna ficha. */
  unsupported: string[];
  /** Preferencias rechazadas, sin que se sepa qué se quiere en su lugar. */
  refused: string[];
  /** Texto que no se ha entendido. */
  ignored: string[];
  /**
   * Rechazos que no se han entendido. Son más graves, porque la respuesta puede ser la contraria a
   * la esperada.
   */
  doubts: string[];
}

/**
 * Texto que acota el tipo o la marca que se rechaza, siempre que no le siga otro que cambie el
 * sentido.
 */
const QUALIFIER = `(?: (electric[ao]s?)| (${PERIOD})| (?:(?:del?|con) )?(?:ano )?(\\d{2,4})(?: ?(?:cc|(cv|caballos)))?| (?:muy |tan |demasiado )?(?:potente|pesad[ao]|grande|pequen[ao]|car[ao]|barat[ao]|rapid[ao]|antigu[ao]|viej[ao]|nuev[ao]|modern[ao])s?)(?= *(?:$|[^a-z\\d ]|(?:y|o|ni|no|pero|para|que|quiero|busco)\\b))`;

/** "No quiero una Honda de 125" rechaza solo las Honda de 125 y no pide una moto de 125. */
function readRejectedKinds(
  reader: Reader,
  catalog: IndexedBike[],
): Criterion[] {
  const kinds: [Criterion, string][] = [
    ...CATEGORY_WORDS.map(([category, words]): [Criterion, string] => [
      isOneOf([category]),
      `\\b(?:${words})\\b`,
    ]),
    ...findBrands(reader.rest, catalog).map((brand): [Criterion, string] => [
      isOfBrand(brand),
      brandPattern(brand),
    ]),
  ];
  return kinds.flatMap(([kind, words]) => {
    const match = reader.takeRejected(
      // En "naked que no sea BMW de 900", los 900 corresponden a la naked.
      `((?<!\\bque no sean? )${words}${QUALIFIER})`,
    );
    if (!match) return [];
    const [name = '', electric, period, number, power] = match.slice(
      match[1] ? 1 : 6,
    );
    if (electric) return [isNotBoth(name, kind, isElectric)];
    if (period)
      return readYears(new Reader(period)).map((years) =>
        isNotBoth(name, kind, years),
      );
    return [
      number
        ? isNotBoth(
            name,
            kind,
            power ? havingPower(number) : sizeOrYear(number),
          )
        : not(kind),
    ];
  });
}

function readCategories(reader: Reader): Criterion[] {
  const wanted: Category[] = [];
  const excluded: Category[] = [];
  for (const [category, words] of CATEGORY_WORDS) {
    const wish = reader.takeWish(`\\b(?:${words})\\b`);
    if (wish === 'wanted') wanted.push(category);
    if (wish === 'rejected') excluded.push(category);
  }
  return [
    ...(wanted.length ? [isOneOf(wanted)] : []),
    ...(excluded.length ? [isNoneOf(excluded)] : []),
  ];
}

function readRules(reader: Reader) {
  const criteria: Criterion[] = [];
  const refused: string[] = [];
  const electric = reader.takeWish('(?<!arranque )\\belectric[ao]s?\\b');
  if (electric)
    criteria.push(electric === 'wanted' ? isElectric : not(isElectric));
  for (const [pattern, wanted] of LICENCE_RULES)
    if (reader.takeWish(pattern) === 'wanted') criteria.push(...wanted);
  for (const [pattern, wanted] of RULES) {
    const wish = reader.takeWish(pattern);
    if (wish === 'wanted') criteria.push(...wanted);
    if (wish !== 'rejected') continue;
    // Rechazar una preferencia no indica cuál se quiere. Rechazar un dato concreto, sí.
    const facts = wanted.filter(({ required }) => required);
    criteria.push(...facts.map(not));
    if (!facts.length)
      refused.push(...wanted.slice(0, 1).map(({ label }) => label));
  }
  return { criteria, refused };
}

/** Un número corto detrás del nombre forma parte de él, salvo que exprese una cantidad. */
const OTHER_NUMBER = /^\d\d?\b(?! ?(?:plazas|cilindros|velocidades|marchas)\b)/;

/** Años del modelo que se rechaza: "no quiero una Z900 de 2021". */
const ITS_YEARS = new RegExp(`^ (?:${PERIOD})\\b(?! ?(?:€|eur|cc))`);

/** El nombre va justo detrás de otro que se rechaza: "no me gustan la MT-07 y la Z900". */
const SAME_LIST = /\|(?: (?:y|o|ni))?(?: (?:las?|una?))?$/;

/**
 * Modelos que se rechazan. Se leen en primer lugar, porque en "la R 1250 GS Adventure no"
 * no se rechazan las trail y en "la MT-07 no" el 07 no es una cilindrada.
 */
function readRejectedModels(
  reader: Reader,
  catalog: IndexedBike[],
): Criterion[] {
  const criteria: Criterion[] = [];
  const unwanted: [from: number, to: number][] = [];
  let isList = false;
  // El texto ya leído se oculta sin desplazar el resto, para seguir buscando.
  let pending = reader.rest;
  let model = findModel(pending, catalog, { isShort: true });
  while (model) {
    const { name, after, start, end } = model;
    const [brand, lead] = splitBrand(model.before, catalog);
    const isRejectedHere = isRejectedAfter(after);
    const isUnwanted: boolean =
      !/^si *(?:[,.;|]|$)/.test(after) &&
      !OTHER_NUMBER.test(after) &&
      (isRejected(lead) || isRejectedHere || (isList && SAME_LIST.test(lead)));
    if (isUnwanted) {
      const [dated = ''] = ITS_YEARS.exec(pending.slice(end)) ?? [];
      const [years] = readYears(new Reader(dated));
      const bikes = model.bikes.filter(
        (bike) =>
          (!brand || isOfBrands([brand])(bike)) && years?.score(bike) !== 0,
      );
      criteria.push(isNotNamed(`${name}${dated}`, bikes));
      // El "no" de "la MT-09 no, la Z900 sí" ya se ha leído.
      const no = isRejectedHere
        ? /^[^a-z]*no\b(?:(?! (?:y|pero|asi que)\b)[^,.;|])*/.exec(
            pending.slice(end),
          )
        : undefined;
      const until = end + (no?.[0] ?? dated).length;
      unwanted.push([brand ? lead.length : start, until]);
    }
    pending =
      pending.slice(0, start) + '|'.repeat(end - start) + pending.slice(end);
    isList = isUnwanted && !isRejectedHere;
    model = findModel(pending, catalog, { isShort: true });
  }
  for (const [from, to] of unwanted.sort(([a], [b]) => b - a))
    reader.rest = `${reader.rest.slice(0, from)} |${REJECTION} ${reader.rest.slice(to)}`;
  return criteria;
}

/** Marcas y modelos citados, tanto para pedirlos como para rechazarlos. */
function readNames(reader: Reader, catalog: IndexedBike[]) {
  const brands: string[] = [];
  const excludedBrands: string[] = [];
  const unwanted: Criterion[] = [];
  for (const brand of findBrands(reader.rest, catalog)) {
    const [cited = ''] =
      new RegExp(`${brandPattern(brand)} +`).exec(reader.rest) ?? [];
    const next =
      cited &&
      findModel(
        reader.rest.slice(reader.rest.indexOf(cited) + cited.length),
        catalog,
        { brands: [brand] },
      );
    const wish = reader.takeWish(brandPattern(brand));
    if (wish === 'wanted') brands.push(brand);
    if (wish !== 'rejected') continue;
    // "Ni loco me compro la Honda CB500X" no rechaza las demás Honda.
    if (next && next.start === 0) {
      unwanted.push(isNotNamed(next.name, next.bikes));
      reader.rest = reader.rest.replace(next.name, '|');
    } else excludedBrands.push(brand);
  }
  let model = findModel(reader.rest, catalog, { brands });
  while (model) {
    const { name, bikes, before, after } = model;
    // "MT-08" no equivale a cualquier MT. Si no está en el catálogo, se muestra un aviso.
    const isOther = OTHER_NUMBER.test(after);
    const isUnwanted =
      !isOther && (isRejected(before) || isRejectedAfter(after));
    reader.rest = `${before} |${isUnwanted ? REJECTION : ''} ${isOther ? `${name}${after}` : after.replace(isUnwanted ? /^ *no\b/ : '', '')}`;
    if (!isUnwanted)
      return {
        brands,
        excludedBrands,
        unwanted,
        named: isOther ? undefined : { name, bikes },
      };
    // En "Una Honda que no sea la SH", un nombre tan corto solo se considera un modelo si se cita
    // la marca.
    unwanted.push(isNotNamed(name, bikes));
    model = findModel(reader.rest, catalog, { brands });
  }
  return { brands, excludedBrands, unwanted, named: undefined };
}

/** El catálogo solo incluye el tipo general. */
const SUBTYPE =
  /\b(?:bobber|chopper|cafe racer|scrambler|crossover|superbike)\b/;

/** No forman parte de ningún nombre, pero si ninguna regla las ha usado se debe indicar. */
const MEANINGFUL = new Set(
  'altura asiento bajo cilindrada consumo gran grande maximo mayor peso pequena potencia precio sillin velocidad'.split(
    ' ',
  ),
);

/** Fragmentos del texto con significado que no se han usado, sin las palabras de relleno. */
const meaningful = (rest: string, criteria: Criterion[]) => {
  const read = normalize(criteria.map(({ label }) => label).join(' '))
    .replace('estatura', 'estatura o altura')
    .replace('asiento', 'asiento o sillin');
  return rest
    .split(/[^a-z\d ]+/)
    .map((part) =>
      part
        .split(' ')
        .filter(
          (word) =>
            !isFiller(word) ||
            (MEANINGFUL.has(word) &&
              (/^(?:grand?e?|pequena)$/.test(word) || !read.includes(word))),
        )
        .join(' '),
    )
    .filter(Boolean);
};

const IF_POSSIBLE =
  '(?:mejor si|si (?:puede ser|es posible)|a (?:poder ser|ser posible)|preferible?mente|preferentemente|idealmente)';
const NOT_WISHED = ' (?:pero|y (?:que|no|sin|hasta)|ni|sin)\\b';
/** Un punto entre cifras no termina la frase: "para 1.60". */
const SAME_IDEA = '(?:[^,.;|]|(?<=\\d)\\.(?=\\d))';
/** "Si puede ser, con cardán" y "con cardán a ser posible". */
const WISH_AFTER = new RegExp(
  `\\b${IF_POSSIBLE}\\b,?((?:(?!${NOT_WISHED})${SAME_IDEA})*[a-z\\d](?:(?!${NOT_WISHED})${SAME_IDEA})*)`,
);
const WISH_BEFORE = new RegExp(
  `(?:^|[,.;|]|\\b(?:y|pero|con|que)\\b)((?:(?! (?:y|pero|con|que)\\b)${SAME_IDEA})*),? ${IF_POSSIBLE}\\b`,
);

/**
 * En "Con cardán si puede ser, menos de 200 kg", la condición se refiere a lo anterior porque no
 * lleva una coma delante.
 */
const WISH_ENDS = new RegExp(
  `[a-z\\d] ${IF_POSSIBLE}(?= *(?:$|[,.;|]|(?:y|pero)\\b))`,
);

/** Los criterios que se piden con "si puede ser" influyen en el orden, pero no descartan motos. */
const soften = (criterion: Criterion): Criterion => {
  if (!criterion.required) return criterion;
  const { isFilter, ...rest } = criterion;
  return {
    ...rest,
    // Si se prefiere una enduro, no se debe retrasar en la lista.
    ...(isFilter && { isOffRoad: true as const }),
    label: `${criterion.label}, si puede ser`,
    required: false,
    weight: criterion.weight || 3,
  };
};

const ABOUT_TYPE = new RegExp(`^${TYPE} que $`);

/**
 * En "Naked, Ducati que ni me la enseñen", la duda se refiere a Ducati, que tampoco se puede pedir.
 */
const withSubject = (doubt: string, text: string) => {
  const [before = ''] = text.split(doubt);
  const [subject = ''] =
    /(?<=[,;|] ?(?:(?:y|pero) )?)(?!(?:una?|algo|alguna|otra|y|pero|quiero|busco|que|para|con|de)\b)(?:[a-z\d-]+ ){1,3}$/.exec(
      before,
    ) ?? [];
  // "Scooter que no queme las piernas" sí pide una scooter.
  const isWanted =
    ABOUT_TYPE.test(subject) && !/^(?:ni|no (?:me|la|las))\b/.test(doubt);
  return isWanted ? doubt : subject + doubt;
};

/**
 * Convierte el texto ya normalizado en criterios. `catalog` es necesario para reconocer
 * marcas y modelos. El orden es importante, porque cada paso lee el texto que han dejado
 * los anteriores.
 */
export function interpret(text: string, catalog: IndexedBike[]): Request {
  text = introduceOwn(text, catalog);
  const reference = readReference(text, catalog);
  const readable = rephrase(reference?.rest ?? text, catalog);
  const request = read(readable, reference, catalog);
  if (!request.doubts.length) return request;
  // Una negación que no se entiende no se puede tratar como una petición.
  const doubts = request.doubts.map((doubt) => withSubject(doubt, readable));
  const certain = doubts.reduce(
    (rest, doubt) => rest.replace(doubt, '|'),
    readable,
  );
  return { ...read(certain, reference, catalog), doubts };
}

function read(
  text: string,
  reference: Reference | undefined,
  catalog: IndexedBike[],
): Request {
  const [words, wish = ''] =
    (WISH_ENDS.test(text) ? null : WISH_AFTER.exec(text)) ??
    WISH_BEFORE.exec(text) ??
    [];
  if (!words) return readAll(text, reference, catalog);
  const must = readAll(text.replace(words, ' | '), reference, catalog);
  const wished = readAll(wish, undefined, catalog);
  const brands = wished.brands.map((brand) => ({
    ...isOfBrand(brand),
    label: `Marca: ${brand}`,
  }));
  // "Una Z900, si puede ser" no pide nada más, por lo que decide el nombre.
  const isOnlyName = !must.criteria.length && !must.brands.length;
  const { named, name = '' } = wished;
  return {
    ...must,
    ...(isOnlyName && named && { named, name }),
    criteria: [
      ...must.criteria,
      ...(!isOnlyName && named && !must.named
        ? [preferModel([name], named)]
        : []),
      ...[
        ...brands,
        ...wished.excludedBrands.map(isNotOfBrand),
        ...wished.criteria,
      ]
        .filter(({ label }) => !must.criteria.some((it) => it.label === label))
        .map(soften),
    ],
    unsupported: [...must.unsupported, ...wished.unsupported],
    refused: [...must.refused, ...wished.refused],
    ignored: [...must.ignored, ...wished.ignored],
    doubts: [...must.doubts, ...wished.doubts],
  };
}

/** En "Una scooter de 125 o una eléctrica" se acepta cualquiera de las dos. */
const OR_ELECTRIC = (() => {
  const other = `(?:de )?\\d+(?: ?cc)?|${TYPE}`;
  const electric = 'electric[ao]s?';
  return new RegExp(
    `\\b(?:${other}) o (?:una? )?(?:moto )?${electric}\\b|\\b${electric} o (?:una? )?(?:${other})\\b`,
  );
})();

/** Carnets de menor a mayor: ciclomotores, 125 y A2. */
const licenceRank = ({ label }: Criterion) =>
  [/^Carnet (?:A1|de coche con más)/, /^Carnet A2/].findIndex((it) =>
    it.test(label),
  ) + 1;

function readAll(
  text: string,
  reference: Reference | undefined,
  catalog: IndexedBike[],
): Request {
  const reader = new Reader(text);
  const unwantedModels = readRejectedModels(reader, catalog);
  const unwantedKinds = readRejectedKinds(reader, catalog);
  const rejected = readRejectedNumbers(reader);
  const criteria = [
    ...(reference?.criteria ?? []),
    ...(reference?.inherited ?? []),
    ...readQuantities(reader),
    ...unwantedKinds,
    ...rejected,
    ...readCategories(reader),
  ];
  const { criteria: ruled, refused } = readRules(reader);
  criteria.push(...ruled, ...readRider(reader));
  const unsupported = [
    ...(reference?.unknown ?? []),
    ...UNSUPPORTED.filter(([pattern]) =>
      reader.takeAll(pattern, REJECTION),
    ).map(([, name]) => name),
  ];
  const { unwanted, ...names } = readNames(reader, catalog);
  const [subtype] = names.named ? [] : (SUBTYPE.exec(text) ?? []);
  if (subtype)
    unsupported.push(`qué distingue a una «${subtype}» de otras de su tipo`);
  criteria.push(...unwantedModels, ...unwanted, ...readYears(reader));
  criteria.push(
    ...readBareNumbers(
      reader,
      criteria.filter(({ isVague }) => !isVague),
    ),
  );
  // Una eléctrica "de 125" es su equivalente, porque no tiene una cilindrada que comprobar.
  const size = criteria.findIndex(({ spec }) => spec === 'displacementCc');
  const type = criteria.findIndex(({ label }) => label.startsWith('Tipo: '));
  const other = criteria[size < 0 ? type : size];
  if (other && criteria.includes(isElectric) && OR_ELECTRIC.test(text)) {
    criteria.splice(criteria.indexOf(isElectric), 1);
    const { spec, ...choice } = other;
    criteria[criteria.indexOf(other)] = {
      ...choice,
      label: `${other.label} o eléctrica`,
      score: (bike) =>
        Math.max(other.score(bike) ?? 0, isElectric.score(bike) ?? 0),
    };
  } else if (size >= 0 && criteria.includes(isElectric)) {
    criteria.splice(size, 1);
    unsupported.push('a qué cilindrada equivale cada eléctrica');
  }
  // En "Casi nueva, del 2022 para arriba" y "maxiscooter de más de 400" prevalece la cifra.
  const isExplained = (vague: Criterion) =>
    criteria.some(
      (other) =>
        !other.isVague &&
        other.spec === vague.spec &&
        other.isPeriod === vague.isPeriod,
    );
  // En "Tengo el A2 y en un año me saco el A" se aplica el A2, que también prevalece sobre la edad.
  const isByAge = ({ label }: Criterion) => label.endsWith('por la edad');
  const licences = criteria.filter(
    ({ required, label }) => required && label.startsWith('Carnet'),
  );
  const isStated = licences.some((it) => !isByAge(it));
  // "Tengo el B y el A2" suma los permisos, y se aplica el que más motos permite.
  const best = Math.max(
    isStated && criteria.includes(anyLicence) ? 2 : 0,
    ...licences.filter((it) => isByAge(it) !== isStated).map(licenceRank),
  );
  const isLesser = (it: Criterion) =>
    licences.includes(it) && licenceRank(it) < best;
  const isLimitable = criteria.includes(limitable);
  const wanted = joinChoices(
    criteria.filter(
      (it) =>
        !(it.isVague && isExplained(it)) &&
        !(it === anyLicence && licences.some((one) => !isLesser(one))) &&
        // En las eléctricas no se puede saber cuáles son ciclomotores. El criterio del carnet AM ya
        // incluye el aviso.
        !(it === isMoped && criteria.includes(isElectric)) &&
        // Las motos que se pueden limitar superan, sin limitar, la potencia que admite el A2.
        !((it === usesA2 || it.label.startsWith('Carnet A2')) && isLimitable) &&
        !(isByAge(it) && isStated) &&
        !isLesser(it) &&
        !(it === isMoped && best > 0 && !/\bciclomotor/.test(text)) &&
        // "Con el A2, pero que no corra mucho" y "carretera, pero sin mucha potencia".
        !((it === usesA2 || it === roadPower) && criteria.includes(calm)),
    ),
  );
  // Si no hay scooters entre las opciones, no se puede saber cuál es automática.
  if (
    wanted.includes(automatic) &&
    wanted.some(({ label }) =>
      /^(?:Tipo: (?!.*scooter)|Que no sea [^«]*scooter)/.test(label),
    )
  ) {
    wanted.splice(wanted.indexOf(automatic), 1);
    unsupported.push('el cambio automático');
  }
  const doubts = reader.doubts();
  const version = names.named && missingVersion(names.named);
  const labels = wanted.map(({ label }) => label);
  return {
    ...names,
    assumed: reference?.assumed,
    name: names.named?.name,
    // "La Z900, pero no la Z900 RS".
    named: names.named?.bikes.filter((bike) =>
      unwantedModels.every(({ score }) => score(bike)),
    ),
    criteria: wanted.filter(({ label }, i) => labels.indexOf(label) === i),
    unsupported,
    refused,
    ignored: [
      ...meaningful(reader.rest, wanted).filter(
        (words) => !doubts.some((doubt) => doubt.includes(words)),
      ),
      ...(version ? [version] : []),
    ],
    doubts,
  };
}
