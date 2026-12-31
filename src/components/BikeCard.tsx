import { memo, type ReactNode } from 'react';
import {
  cardFigures,
  type Figure,
  type FigureSpec,
  figureOf,
} from '~/bike/figures';
import { reachOf } from '~/bike/stature';
import { yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import BikeShot from './BikeShot';
import CompareButton from './CompareButton';
import Credit from './Credit';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  isEager?: boolean;
  /** Puesto en la lista, si forma parte de las mejores. */
  place?: number | undefined;
  /** Contenido que sustituye al botón de comparar. */
  action?: ReactNode;
  /** Cifra que se muestra en primer lugar, porque es la que ordena la lista. */
  first?: FigureSpec | undefined;
  /** Dato que ordena la lista, si no es una cifra de la ficha. Ocupa el sitio de `first`. */
  mark?: Figure | undefined;
  /** Estatura de quien visita la web, en centímetros. Con ella se dice si llega al suelo. */
  stature?: number | undefined;
  /** Texto específico de esta moto. */
  children?: ReactNode;
}

/** Ancho aproximado de cada letra en la placa, en partes del cuerpo. La primera regla que cumple. */
const WIDTHS: [RegExp, number][] = [
  [/[MWmw]/, 0.95],
  [/[ilIjtfr1.,'/()-]/, 0.4],
  [/[A-Z]/, 0.76],
  [/\d/, 0.68],
  [/./, 0.6],
];
const widthOf = (word: string) =>
  [...word].reduce(
    (sum, letter) =>
      sum + (WIDTHS.find(([kind]) => kind.test(letter))?.[1] ?? 0),
    0,
  );
/** Sitio del nombre en la placa, entre la marca y la cifra, en centésimas del ancho de la tarjeta. */
const ROOM = { width: 87, height: 54 };

/**
 * Tamaño del nombre cuando ocupa el sitio de la foto, en centésimas del ancho de la tarjeta: el mayor
 * con el que no se sale ni llega a la cifra.
 */
export function plateSize(model: string) {
  const words = model.split(' ').map(widthOf);
  for (let size = 24; size > 9; size -= 1) {
    const most = ROOM.width / size;
    let lines = 1;
    let line = 0;
    for (const width of words) {
      if (line && line + 0.25 + width > most) {
        lines += 1;
        line = 0;
      }
      line += (line && 0.25) + width;
    }
    if (Math.max(...words) <= most && lines * size <= ROOM.height) return size;
  }
  return 9;
}

/** La moto sin la foto que no es suya: la de otra generación enseña otra moto. */
export const withOwnPhoto = (bike: IndexedBike): IndexedBike => {
  const { photo, ...others } = bike;
  return photo?.of === 'generation' ? others : bike;
};

/** Tarjeta con la moto entera, su nombre y sus cifras. Sin foto, el nombre ocupa su sitio. */
export default memo(function BikeCard({
  bike: original,
  baseUrl,
  isEager = false,
  place,
  action,
  first,
  mark,
  stature,
  children,
}: Props) {
  const bike = withOwnPhoto(original);
  const [lead, ...others] = mark
    ? [mark, ...cardFigures(bike).slice(0, 3)]
    : cardFigures(bike, first ?? 'powerKw');
  const seat = stature ? figureOf('seatHeightMm', bike) : undefined;
  const reach =
    stature && bike.specs.seatHeightMm
      ? reachOf(stature, bike.specs.seatHeightMm)
      : undefined;
  const figures = seat
    ? [
        ...others.filter(({ label }) => label !== seat.label).slice(0, 2),
        ...(lead?.label === seat.label ? [] : [seat]),
      ]
    : others;
  return (
    // Con clases, y no con `:has`, el navegador no repasa todas las tarjetas al escribir en el buscador.
    <li
      className={`card has-figures${bike.photo ? '' : ' is-plate'}${action ? '' : ' has-compare'}`}
    >
      <BikeShot bike={bike} baseUrl={baseUrl} isEager={isEager} />
      {place && (
        <span className="place">
          <span className="sr-only">Puesto </span>
          {place}
        </span>
      )}
      <h3 className={bike.photo ? undefined : `name-${plateSize(bike.model)}`}>
        <a href={`${baseUrl}motos/${bike.id}/`}>
          <span>{bike.brand}</span>{' '}
          {/* En grande, «SE-R» no se parte por el guion. */}
          {bike.photo ? bike.model : bike.model.replaceAll('-', '-\u2060')}
        </a>
      </h3>
      {action ?? <CompareButton bike={original} />}
      <Credit bike={bike} />
      <p className="years">{yearRange(bike)}</p>
      <dl className="figures">
        {[...(lead ? [lead] : []), ...figures].map(({ label, value, unit }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {/* Sin decirlo, parecería lo que cuesta ahora. */}
              {value}{' '}
              <small className={unit === 'matriculadas' ? 'under' : undefined}>
                {unit === '€' ? '€ de nueva' : unit}
              </small>
            </dd>
          </div>
        ))}
      </dl>
      {reach && <p className="reach">{reach}</p>}
      {bike.photo?.of && <p className="origin">Foto de otra versión</p>}
      {children}
    </li>
  );
});
