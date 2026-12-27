import type { CSSProperties, ReactNode } from 'react';
import { cardFigures, type FigureSpec } from '~/bike/figures';
import { describeLicense } from '~/catalog/licenses';
import { photoAuthor } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { fullName, yearRange } from '~/search/bikes';
import BikeShot from './BikeShot';
import CompareButton from './CompareButton';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  isEager?: boolean;
  isTravelling?: boolean;
  /** En lugar del botón de comparar. */
  action?: ReactNode;
  /** La cifra que va delante: por la que se ordena. */
  first?: FigureSpec | undefined;
  /** Su puesto en la lista: al reordenar, la moto nueva tapa ahí a la que había. */
  place?: number;
  /** Lo que se dice de esta moto y no de las demás. */
  children?: ReactNode;
}

export function Credit({ bike: { photo } }: { bike: IndexedBike }) {
  if (!photo)
    return <p className="credit">Dibujo orientativo, no es una foto</p>;
  return (
    <p className="credit">
      Foto: {photoAuthor(photo.author)},{' '}
      <span className="whitespace-nowrap">
        {describeLicense(photo.license).name}
      </span>
      {photo.isShared && '. Puede ser de otra generación o versión'}
    </p>
  );
}

/** Una moto sobre el color de su carrocería, con sus cifras debajo. */
export default function BikeCard({
  bike,
  baseUrl,
  isEager = false,
  isTravelling = false,
  action,
  first,
  place,
  children,
}: Props) {
  return (
    <li
      className="card"
      style={
        place === undefined
          ? undefined
          : ({ '--place': `place-${place}` } as CSSProperties)
      }
    >
      <BikeShot
        bike={bike}
        baseUrl={baseUrl}
        isEager={isEager}
        isTravelling={isTravelling}
      />
      <div className="about">
        <h3 className="wrap-break-word">
          <a href={`${baseUrl}motos/${bike.id}/`}>
            <span>{bike.brand}</span> {bike.model}
          </a>
        </h3>
        {action ?? <CompareButton bike={bike} name={fullName(bike)} />}
        <p className="years">{yearRange(bike)}</p>
        <dl className="figures">
          {cardFigures(bike, first).map(({ label, value, unit }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {value} <small>{unit}</small>
              </dd>
            </div>
          ))}
        </dl>
        {children}
        <Credit bike={bike} />
      </div>
    </li>
  );
}
