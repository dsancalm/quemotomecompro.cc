import type { ReactNode } from 'react';
import { cardFigures, type FigureSpec } from '~/bike/figures';
import { fullName, yearRange } from '~/catalog/names';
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
  /** Texto específico de esta moto. */
  children?: ReactNode;
}

/** Tarjeta con la moto entera, su nombre y sus cifras. */
export default function BikeCard({
  bike,
  baseUrl,
  isEager = false,
  place,
  action,
  first,
  children,
}: Props) {
  return (
    <li className="card">
      <BikeShot bike={bike} baseUrl={baseUrl} isEager={isEager} />
      {place && (
        <span className="place">
          <span className="sr-only">Puesto </span>
          {place}
        </span>
      )}
      <h3>
        <a href={`${baseUrl}motos/${bike.id}/`}>
          <span>{bike.brand}</span> {bike.model}
        </a>
      </h3>
      {action ?? <CompareButton bike={bike} name={fullName(bike)} />}
      <Credit bike={bike} />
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
    </li>
  );
}
