import type { IndexedBike } from '~/catalog/schema';
import {
  brandPattern,
  findBrands,
  findModel,
  type ModelMatch,
  splitBrand,
} from './names';
import { ANNOYS } from './reference';
import { normalize } from './text';
import { TYPE } from './vocabulary';

/**
 * Punto en el que termina el relato y empieza la petición: "..., quiero algo", "... pero busco una
 * trail".
 */
const ASKS = new RegExp(
  `(?:(?:^|[,.;:|?]) ?|\\b(?:pero|y|asi que) )(?:(?:yo|ahora|ya|hoy|me|hay|que|una?|algun[ao]?|otr[ao]s?|existe|tambien|dame|dime) )*(?:quiero|quiere|busca|busco|necesito|queremos|buscamos|necesitamos|gustaria|apetece|toca|falta(?! (?:potencia|fuerza|chicha|motor|par|chispa|altura|sitio|espacio))|opciones|(?<=\\bque )motos?|pillarme|algo|alternativas?|recomend[a-z]*|cojo|pillo|compro|${TYPE})\\b`,
);
/** Comentarios que indican que una moto no se va a comprar, o de quién es. */
const DISMISSED =
  /\b(?:aburr[a-z]*|unica|miedo|sos[ao]s?|pero|fe[ao]|pareci[oa]|probe|probado|prestaron|alquile|queja|quejo|duele|accidente|burrada|arrepiento|no|ni|nada|locura|armario|jubilar|regal[a-z]*|ofrec[a-z]*|vende|deja(?:do)?|se (?:ha )?(?:quedo|pillado|comprado)|he (?:ido|hecho|llegado)|fue|sentir|muy|demasiado|mucho|lent[ao]|es car[ao]|vendieron)\b/;
/** "Más ligera" y "50 kilos menos" se miden respecto a la moto citada. */
const RELATIVE_WISH =
  /(?<!\b(?:la|el|lo|las|los|que) )\b(?:mas|menos)\b(?! (?:de|que|no|como)\b| ?\d)/;
/** "Se me ha quemado la Hornet, quiero otra igual". */
const SAME_WISH = /\b(?:otra|una) igual\b(?! (?:de|que|pero)\b)/;
const ALIKE_WISH =
  /\b(?:parecid[ao]s?|similar(?:es)?|(?:del )?(?:mismo|ese) (?:estilo|rollo)|asi)\b(?! (?:a|de)\b)/;
/** "Otra naked con la misma potencia". */
const SAME_DATA =
  /\bcon (?:el|la) mism[oa] (?:potencia|cilindrada|peso|precio|consumo)\b(?! que)/;
/** Comentarios sobre la moto que sí se busca. */
const LIKED =
  /\b(?:me|nos) (?:gust|encant|mol|flip|interes|llam|tira|atra|apetec|enamor|chifl|pon)[a-z]*\b|\b(?:mirando|miro|viendo|pensando|pensaba|pienso|dud[a-z]*|por ejemplo|si puede ser|tipo|estilo|como|parecid[a-z]*|similar[a-z]*|entre|visto|mejor|ideal|perfecta|quiero|busco|comprar(?:me)?)\b/;
/** En "Siempre scooter, un Integra", el nombre identifica la moto actual. */
const TOLD_BEFORE =
  /\b(?:tengo(?! (?:pasta|dinero|presupuesto))|tenia|tuve|llevo|siempre|hasta ahora|voy|conduzco|moto (?:actual|de ahora))\b/;
/**
 * "Con el precio de la Z900", "tan rápida como la R6" y "la R7 es una MT-07 carenada" se refieren a
 * la moto que se busca.
 */
const IS_MEASURE =
  /\b(?:mism[oa]s?|precio|dinero|lo que (?:cuesta|vale)|(?:tan [a-z]+|gast[ea]|cuest[ea]|corra?) como|motor|debajo|o|vs|contra)\b[^,.;|]*$|\bes una? *$/;
/** De estas frases ya se ocupa la moto de referencia. */
const IS_OWN =
  /\b(?:tengo(?! (?:pasta|dinero|presupuesto))|tenia|tuve(?! un (?:accidente|susto|percance))|llevo una?|vengo de|vend[io]|paso de|cambi[a-z]*|dejo|robaron|robado)\b[^,.;|]*$|(?<!\b(?:volver|sentir|echo de menos)\b.*)\bmi $/;
/** Datos que se tienen en cuenta aunque aparezcan al hablar de otra moto. */
const OF_THE_RIDER =
  /\b(?:mido |mi )?1\.\d\d?\b|\ba-?[12]\b|\bcarnet (?:[ab]|de coche)\b|\bhasta \d+ cv\b|\bcon mi (?:pareja|mujer|marido|novi[oa]|chic[oa]|senora)\b|\bpara dos\b|\b(?:no llego(?: bien)?(?: al suelo)?|llegar (?:bien )?al suelo)\b/g;

/** Texto a partir de la última coma, sin contar el separador decimal de «1.88». */
const CLAUSE = /(?:[^,.;|]|\.(?=\d))*$/;

/** "Mi hermano lleva una Honda" y "las Harley me parecen caras" mencionan la marca sin pedirla. */
const TOLD_OF_BRAND =
  /\b(?:mis?|su|tien[ae]n?|tengo|tenia(?:mos)?|tuve|llev(?:o|a|an|aba|aban|amos|ado)|van?|voy|hay|vengo|vendo|vendi|trabaja|taller|concesionario|fan|ofrecen?|regalan?|vende|hered[eo]|aprendi|autoescuela|h[ae]|probad[oa]|probe|jubil[a-z]*|cambi[a-z]*|alquil[a-z]*|dicen?|recomiendan?|precio de|tira para atras|sali(?:o|eron)|corren?|gustan?|deja|quedo|es|son|me (?:parec|aburr|da|cans|quit|rob)[a-z]*|robado|cans[eao][a-z]*|hart[oa]|esta|era|somos|anda|vend[a-z]*|repito|vuelvo|se)\b/;
/** Comentarios que, además, indican que la moto no se quiere. */
const REFUSED =
  /\b(?:no (?:me (?!lleg)[a-z]+|repito|vuelvo)|car[ao]s|carisim[ao]s?|fe[ao]s?|pesad[ao]s?|sos[ao]s?|mal[ao]s?|rana|rompen?|aburr[a-z]*|miedo|decepcion[a-z]*|atras|regal[a-z]*|vende|ofrecen?|cambi[a-z]* de)\b/;
const KEEPS_BRAND =
  /\b(?:seguir|sigo|fiel|repetir|mism[ao] marca|no (?:quiero )?cambiar de marca)\b/;
const NEXT_WISH =
  /([,.;|](?!\d)| (?=(?:y|pero|asi que) (?:(?:yo|ahora|ya|hoy|me) )*(?:quiero|busco|necesito|gustaria|apetece|prefiero)\b))/;

/**
 * En "Me regalan la Vespa pero quiero otra cosa" y "las Harley me parecen caras", esa marca tampoco
 * se busca.
 */
function dismissBrand(text: string, brands: string[]): string {
  const clauses = text
    // Quien quiere retirar su moto no la pide.
    .replace(/\bquiero (?=(?:jubilar|cambiar|vender|dejar)\b)/g, '')
    .split(NEXT_WISH);
  const names = brands.map(
    (brand) => [normalize(brand), new RegExp(brandPattern(brand))] as const,
  );
  const isWish = (clause: string) =>
    ASKS.test(clause.trimStart()) || new RegExp(`^ ?${TYPE}\\b`).test(clause);
  if (KEEPS_BRAND.test(text) || !clauses.some(isWish)) return text;
  const isTold = (clause: string) =>
    names.some(([, name]) => name.test(clause)) &&
    !isWish(clause) &&
    TOLD_OF_BRAND.test(clause) &&
    // "Las Yamaha no me gustan" ya se interpreta como un rechazo.
    !/\b(?:no|ni|nada|menos|fuera|descart[a-z]*|excepto|quitando|sin)\b/.test(
      clause.replace(
        /\bpero no me [a-z]+|\b(?:no (?=(?:tira|tengo|repito|vuelvo|corre|puedo|llego)\b)|ni (?=me\b))/,
        '',
      ),
    ) &&
    (!LIKED.test(clause.replace(/\bno me [a-z]+/, '')) ||
      /\bpero\b/.test(clause) ||
      REFUSED.test(clause));
  const wished = clauses.filter((clause) => !isTold(clause)).join('');
  return clauses
    .map((clause) =>
      isTold(clause)
        ? [
            '',
            ...ofTheRider(clause),
            ...names.flatMap(([brand, name]) =>
              name.test(clause) &&
              (REFUSED.test(clause) || /\botra marca\b/.test(text)) &&
              !name.test(wished)
                ? `que no sea ${brand}`
                : [],
            ),
            '',
          ].join(' | ')
        : clause,
    )
    .join('');
}

/** Un nombre común, como "custom", solo se considera un modelo si aparece junto a la marca. */
const isNextToBrand = (
  text: string,
  { name, start, end }: ModelMatch,
  brands: string[],
) =>
  (/\d|^[a-z ]{3,}$/.test(name) && !new RegExp(`^${TYPE}$`).test(name)) ||
  brands.some(
    (brand) =>
      new RegExp(`${brandPattern(brand)} *$`).test(text.slice(0, start)) ||
      new RegExp(`^ *${brandPattern(brand)}`).test(text.slice(end)),
  );

/** Descripciones de una moto que no son características que se busquen. */
const IS_STATEMENT =
  /\b(?:mi|se|le|es|ha|he|han|fue|fui|no|ya|tienen?|tenia|va|voy|iba|esta|suena|pesa|solo|todos|soy|uso|conduzco|aprendi|dejo|llegar|no me|me(?! (?:val|sirv|cuadr|encaj)))\b/;

/** Datos de quien conduce que aparecen al hablar de otra cosa: "mido 1,60", "no llego al suelo". */
const ofTheRider = (told: string) =>
  (told.match(OF_THE_RIDER) ?? []).map((it) =>
    it
      .replace(/^(?:mi )?(?=1)/, 'mido ')
      .replace(
        /^(?:no llego|llegar).*/,
        /\b1\.\d/.test(told) ? '' : 'asiento bajo',
      ),
  );

/** En "Quiero una con cardán, la NC750 me aburre", la moto se cita después de la petición. */
function dismissLast(
  text: string,
  { name, start, end }: ModelMatch,
  catalog: IndexedBike[],
): string {
  const [brand, before] = splitBrand(text.slice(0, start), catalog);
  const clause = before.search(CLAUSE);
  const lead = before.slice(clause);
  const rest = text.slice(end);
  const after = rest.search(/[,.;|](?!\d)|$/);
  const told = `${lead} ${rest.slice(0, after)}`;
  if (
    !ASKS.test(before.slice(0, clause)) ||
    ASKS.test(lead) ||
    text.includes('?') ||
    /\b(?:no|ni|como|que|entre) (?:quiero |busco |sea )?(?:la|una?)? *$/.test(
      lead,
    ) ||
    /\bno quiero\b/.test(lead) ||
    IS_MEASURE.test(lead) ||
    LIKED.test(told.replace(/\bno (?:me [a-z]+|quiero)/, '')) ||
    findModel(told, catalog) ||
    !IS_STATEMENT.test(told) ||
    /\b(?:otra|parecid[ao]|similar|mism[ao])\b/.test(text) ||
    RELATIVE_WISH.test(before.slice(0, clause))
  )
    return text;
  return [
    before.slice(0, clause),
    ...ofTheRider(told),
    `no quiero la ${brand ? `${normalize(brand)} ` : ''}${name}`,
    rest.slice(after),
  ].join(' | ');
}

/**
 * En "La Rocket 3 es una burrada, quiero una custom de 80 CV", la moto descartada no es la que se
 * busca.
 */
export function dismissStory(text: string, catalog: IndexedBike[]): string {
  const brands = findBrands(text, catalog);
  const nameless = brands.reduce(
    (rest, brand) =>
      rest.replace(new RegExp(brandPattern(brand), 'g'), (name) =>
        ' '.repeat(name.length),
      ),
    text,
  );
  const model =
    findModel(nameless, catalog) ??
    (brands.length
      ? findModel(nameless, catalog, { brands, isShort: true })
      : undefined);
  if (!model || !isNextToBrand(text, model, brands))
    return dismissBrand(text, brands);
  const asks = ASKS.exec(text.slice(model.end));
  if (!asks) return dismissLast(text, model, catalog);
  const start = model.end + asks.index;
  const wish = text.slice(start);
  const after = text.slice(model.end, start);
  // "Una custom de 125 cc" no pide la Custom 125 ni la 125 CC.
  const wished = findModel(nameless.slice(start), catalog);
  const [
    brand = findBrands(text.slice(model.end, model.end + 20), catalog)[0],
    before,
  ] = splitBrand(text.slice(0, model.start), catalog);
  const clause = before.search(CLAUSE);
  const told = text.slice(clause, start);
  const lead = before.slice(clause);
  const isAdded =
    /^ *(?:ahora |y )*(?:con )?(?:una? *)?$/.test(lead) &&
    (TOLD_BEFORE.test(before.slice(0, clause)) || /^y /.test(before));
  const isAnnoying =
    /^ *(?:y |pero |con )?la *$/.test(lead) &&
    ANNOYS.test(text.slice(model.end)) &&
    !/^ me parec/.test(text.slice(model.end));
  // La moto se cita de paso o para descartarla, y no porque guste.
  const isPassing =
    DISMISSED.test(told) ||
    (!LIKED.test(told) &&
      (/[a-z]{2,} .*[a-z]{2,}/.test(lead) ||
        (/^ *(?:y |pero )?la *$/.test(lead) &&
          IS_STATEMENT.test(after) &&
          !/^ (?:ya )?(?:me parec|se (?:me )?(?:qued|hac))/.test(after))));
  const isTold =
    isAdded ||
    (isPassing &&
      !isAnnoying &&
      !IS_OWN.test(`${before.trimEnd()} `) &&
      !ASKS.test(lead.replace(/\bme gustaria volver\b/, '')));
  // "La Z500 y la CB500 ya las he probado y no me dicen nada".
  const others = [
    nameless.slice(clause, model.start),
    nameless.slice(model.end, start),
  ].flatMap((part) => findModel(part, catalog)?.name ?? []);
  const isListed =
    (/\b(?:no|ni|entre)\b[^,.;|]*$/.test(before) ||
      // "Me han ofrecido la Transalp, la Tuareg y la V-Strom".
      (others.length > 0 &&
        /\b(?:entre|mirando|gustan|en mente|ofrecido|comparame) (?:una?|la)\b/.test(
          before,
        ) &&
        !/\bpero (?!no se\b)/.test(told + wish.slice(0, 5)))) &&
    !/\bpero (?:las dos|los dos|ambas|ningun)/.test(told);
  const isWished =
    wished && !new RegExp(`^(?:${TYPE}|\\d+ cc)\\b`).test(wished.name);
  if (!isTold || isListed || isWished || IS_MEASURE.test(lead)) return text;
  const name = `${brand ? `${normalize(brand)} ` : ''}${model.name}`;
  const kept = [
    // Los comentarios sobre la moto actual tampoco son peticiones.
    ...before
      .slice(0, clause)
      .replace(isAdded ? /\b(?:siempre|hasta ahora)\b[^,.;|]*(?=,)/ : '', '')
      .split(/[,.;|](?!\d)/)
      .filter(
        (part) =>
          !(
            isAdded &&
            TOLD_BEFORE.test(part) &&
            !/\b(?:a-?[12]?|anos)\b/.test(part)
          ),
      ),
    ...ofTheRider(told),
    ...findBrands(told, catalog)
      .map(normalize)
      .filter((one) =>
        /\b(?:no|ni|nada)\b[^,.;|]*$/.test(told.slice(0, told.indexOf(one))),
      )
      .map((one) => `no quiero ${one}`),
  ].join(' | ');
  if (SAME_WISH.test(wish))
    return `${kept} | ${wish.replace(SAME_WISH, `una ${name}`)}`;
  if (ALIKE_WISH.test(wish))
    return `${kept} ${wish.replace(ALIKE_WISH, `parecida a la ${name}`)}`;
  if (SAME_DATA.test(wish))
    return `${kept} | ${wish.replace(SAME_DATA, `$& que la ${name}`)}`;
  if (RELATIVE_WISH.test(wish))
    return /\bme (?:gust|encant|mol|flip)[a-z]*\b/.test(told)
      ? `${kept} | como la ${name} pero ${wish}`
      : `${kept} | tengo una ${name} ${wish}`;
  return [
    kept,
    `no quiero la ${name}`,
    ...others.map((other) => `no quiero la ${other}`),
    wish,
  ].join(' | ');
}
