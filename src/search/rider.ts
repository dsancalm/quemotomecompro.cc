import { type Criterion, prefer, within } from './criteria';
import { Reader } from './reader';

const TENS: Record<string, number> = {
  medio: 50,
  cuarenta: 40,
  cincuenta: 50,
  sesenta: 60,
  setenta: 70,
  ochenta: 80,
  noventa: 90,
};
const UNITS = ' uno dos tres cuatro cinco seis siete ocho nueve'.split(' ');

const PERSON =
  '\\b(?:personas?|mujer(?:es)?|chic[ao]s?|hombres?|ti[oa]s?|gente|alguien|conductora?|piloto|soy|es|estatura|novi[oa]|marido|hij[oa]) (?:de estatura )?(?:muy |bastante |algo |mas bien |un poco )?';
const SMALL = `\\b(?:sea|(?:un )?poco) mas baj(?:it)?a\\b|${PERSON}(?:pequen[oa]s?|baj(?:it)?[oa]s?|chiquit[oa]|menud[oa])\\b|\\b(?:asiento|sillin) (?:muy |mas )?baj[oa]\\b|\\b(?:no muy|poco) alt[oa]s?\\b|\\bbaj(?:it)?[oa]s? de asiento\\b|\\bbajit[oa]s?\\b|\\bmotos? bajas?\\b|\\bbaja estatura\\b|\\| *(?:muy )?baj[ao]s?(?= *(?:$|[,.;|]|(?:y|para)\\b))|(?<!\\b(?:pongo|apoyo|planto) (?:los )?(?:dos )?)\\bpies (?:bien )?(?:planos |apoyados )?(?:en el|al) suelo\\b|\\blleg(?:ar|ue)?(?: bien)?(?: con (?:los |los dos |ambos )?pies(?: bien)?(?: planos| apoyados)?)? al suelo\\b|\\b(?:alcan(?:zar|ce)|toc(?:ar|ue)) (?:bien )?(?:con los pies )?(?:el )?suelo\\b`;
const TALL = `${PERSON}alt[oa]s?\\b|\\b(?:una|algo|motos?|trails?|nakeds?|enduros?|customs?)(?: que sean?| mas| bien| muy)* alt[ao]s?\\b|(?<=(?:^|[|])[ |]*(?:\\d{2,4}(?: ?cc)? )?)alt[ao]s?\\b(?! (?:cilindrada|gama|velocidad|potencia))`;

function readHeight(reader: Reader): number | undefined {
  const spoken = reader.take(
    `\\b(?:un )?(?:metro|uno) (?:y |con )?(${Object.keys(TENS).join('|')})(?: y (${UNITS.slice(1).join('|')}))?\\b`,
  );
  if (spoken)
    return 100 + (TENS[spoken[1] ?? ''] ?? 0) + UNITS.indexOf(spoken[2] ?? '');
  const metres = reader.take(
    "(?<![a-z\\d.])(1|2(?=\\D*[01]))(?:\\.| ?m(?:etros?)?(?: y)? ?|')(\\d{1,2})(?![\\d.]) ?(?:m(?:ts?)?\\b|metros?\\b|cm\\b)?",
  );
  if (metres)
    return Number(metres[1]) * 100 + Number((metres[2] ?? '').padEnd(2, '0'));
  if (reader.take('\\b(?:2|dos) metros\\b')) return 200;
  const centimetres = reader.take(
    '(?<![a-z\\d.])(1[3-9]\\d|20\\d) ?(?:cm|centimetros)\\b|\\b(?:mido|mide|altura|estatura)(?: de)? (1[3-9]\\d|20\\d)(?!\\d)(?: ?(?:cm|centimetros)\\b)?|(?<![a-z\\d.])(1[3-9]\\d|20\\d) de (?:altura|estatura)\\b',
  );
  return centimetres && Number(centimetres.slice(1).find(Boolean));
}

/**
 * Altura del asiento a la que se llega bien, en milímetros. Es una regla orientativa
 * propia: la entrepierna ronda el 47 % de la estatura y la bota añade unos 3 cm.
 */
export const reachableSeat = (heightCm: number) =>
  Math.round((heightCm * 4.7 + 30) / 5) * 5;

const lightweight = (weight: number) =>
  prefer('weightKg', 120, 250, 'Peso contenido', weight);

const forTallRider = (label: string) =>
  prefer('seatHeightMm', 880, 780, label, 3);

/**
 * Si se indican dos estaturas, se usa la de quien escribe. Si no se sabe cuál es, o si conducen los
 * dos, se usa la más baja.
 */
function readHeights(
  reader: Reader,
): [height: number | undefined, which?: string] {
  const isShared =
    /\b(?:(?:llevar|conducir|usar|coger|para) (?:los|las) dos|ambos|compart[a-z]*|entre los dos)\b/.test(
      reader.rest,
    );
  const [, mine] = /\byo (?:mido )?(?=\d|un|metro)(.*)/.exec(reader.rest) ?? [];
  const own = mine && readHeight(new Reader(mine));
  const isForAnother =
    /\bpara (?:ella|mi (?:mujer|marido|novi[oa]|pareja|hij[oa]|madre|padre|herman[oa]))\b(?! (?:y|detras|atras)\b)/.test(
      reader.rest,
    );
  const heights: number[] = [];
  for (;;) {
    const height = readHeight(reader);
    if (!height) break;
    heights.push(height);
  }
  if (heights.length < 2) return [heights[0]];
  if (own && isForAnother)
    return [heights.find((height) => height !== own) ?? own, ', la suya'];
  return own && !isShared
    ? [own, ', la tuya']
    : [Math.min(...heights), ', la menor'];
}

export function readRider(reader: Reader): Criterion[] {
  const [height, which = ''] = readHeights(reader);
  const isSmall = reader.takeWish(SMALL) === 'wanted';
  const isTall = reader.takeWish(TALL) === 'wanted';
  if (height) {
    const label = `Estatura de ${(height / 100).toFixed(2).replace('.', ',')} m${which}`;
    // A partir de esta estatura se llega al suelo en casi cualquier moto y resulta más importante
    // el espacio.
    if (height >= 180) return [forTallRider(`${label}: asiento alto`)];
    const seat = reachableSeat(height);
    return [
      within(
        'seatHeightMm',
        { max: seat },
        `${label}: asiento hasta ${seat} mm`,
      ),
      ...(height < 170 ? [lightweight(height < 160 ? 3 : 1)] : []),
    ];
  }
  if (isSmall)
    return [
      prefer('seatHeightMm', 740, 860, 'Asiento bajo', 3),
      lightweight(1),
    ];
  return isTall ? [forTallRider('Asiento alto')] : [];
}
