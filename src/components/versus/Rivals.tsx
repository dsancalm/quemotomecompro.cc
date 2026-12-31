import { figuresOf } from '~/bike/figures';
import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { unbroken } from '~/catalog/specs';
import BikeShot from '~/components/BikeShot';

interface Props {
  bikes: IndexedBike[];
  baseUrl: string;
  onPick: (bike: IndexedBike) => void;
}

/** Motos parecidas a la única que hay, para compararlas con un toque. */
export default function Rivals({ bikes, baseUrl, onPick }: Props) {
  if (!bikes.length) return null;
  return (
    <div className="rivals">
      <p>O elige una de las que más se le parecen</p>
      <ul aria-label="Motos parecidas">
        {bikes.map((bike) => (
          <li key={bike.id}>
            <button type="button" onClick={() => onPick(bike)}>
              <BikeShot bike={bike} baseUrl={baseUrl} />
              <span>
                <b>{unbroken(fullName(bike))}</b>
                <small>
                  {[
                    yearRange(bike),
                    ...figuresOf(bike, ['powerKw', 'weightKg']).map(
                      ({ value, unit }) => `${value} ${unit}`,
                    ),
                  ].join(', ')}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
