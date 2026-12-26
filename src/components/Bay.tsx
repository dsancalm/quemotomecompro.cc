import type { ReactNode } from 'react';
import { cardFigures } from '~/bike/figures';
import { describeLicense } from '~/catalog/licenses';
import { photoAuthor } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { fullName, yearRange } from '~/search/bikes';
import BikeShot from './BikeShot';
import CompareButton from './CompareButton';
import Floor from './Floor';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  paint?: string | number | undefined;
  isEager?: boolean;
  isTravelling?: boolean;
  /** En lugar del botón de comparar. */
  action?: ReactNode;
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

/** Una moto aparcada en su plaza. El color del suelo dice de qué tipo es. */
export default function Bay({
  bike,
  baseUrl,
  paint,
  isEager = false,
  isTravelling = false,
  action,
  children,
}: Props) {
  return (
    <li className={`bay type-${bike.category ?? 'unknown'}`}>
      <div className="stage">
        <Floor paint={paint} />
        <BikeShot
          bike={bike}
          baseUrl={baseUrl}
          isEager={isEager}
          isTravelling={isTravelling}
        />
      </div>
      <div className="sign">
        <h3 className="wrap-break-word">
          <a href={`${baseUrl}motos/${bike.id}/`}>
            <span>{bike.brand}</span> {bike.model}
          </a>
        </h3>
        {action ?? <CompareButton bike={bike} name={fullName(bike)} />}
        <p className="years">{yearRange(bike)}</p>
        <dl className="figures">
          {cardFigures(bike).map(({ label, value, unit }) => (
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
