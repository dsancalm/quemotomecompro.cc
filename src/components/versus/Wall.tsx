import { X } from 'lucide-react';
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { atScale, filled, mmPerPixel, roomOf, WHEEL } from '~/bike/scale';
import {
  describeStature,
  INITIAL_STATURE,
  MAX_STATURE,
  MIN_STATURE,
  onStature,
  placeOf,
  reachOf,
  readStature,
  saveStature,
} from '~/bike/stature';
import { toneOf } from '~/catalog/drawings';
import { fullName } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { unbroken } from '~/catalog/specs';
import BikeShot from '~/components/BikeShot';
import Credit from '~/components/Credit';
import { reachableSeat } from '~/search/rider';
import { joinList } from '~/search/text';
import { versionsOf } from './advice';
import Elevation from './Elevation';
import { shadesOf } from './shades';

interface Props {
  bikes: IndexedBike[];
  /** Cuándo elegir cada moto, en el mismo orden. */
  advice: (string | undefined)[];
  baseUrl: string;
  /** Si falta, las motos no se pueden quitar. */
  onRemove?: (bike: IndexedBike) => void;
  /** Lo que ocupa el sitio de la segunda moto mientras solo hay una. */
  space?: ReactNode;
  /** Lo que va al final de los mandos. */
  children?: ReactNode;
}

/** Dice por qué a escala no se ve la foto de esas motos, y qué se dibuja en su lugar. */
function explainDrawings(bikes: IndexedBike[]) {
  const [drawn, out] = [true, false].map((isDrawn) =>
    joinList(
      bikes
        .filter(({ specs }) => Boolean(specs.wheelbaseMm) === isDrawn)
        .map(({ model }) => `la ${unbroken(model)}`),
    ),
  );
  return (
    <>
      {drawn && (
        <p>
          No hay una foto de lado de {drawn} que sirva para medir. En su lugar
          se dibujan la distancia entre los ejes y, si consta, la altura del
          asiento.
        </p>
      )}
      {out && (
        <p>
          No se puede poner a escala {out}, porque no consta la distancia entre
          los ejes.
        </p>
      )}
    </>
  );
}

/** Las motos juntas, cada una en su color, en igualdad de tamaño o a la escala real. */
export default function Wall({
  bikes,
  advice,
  baseUrl,
  onRemove,
  space,
  children,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const [stature, setStature] = useState(INITIAL_STATURE);
  const [chosen, setChosen] = useState<'scale' | 'equal'>();
  const measured = bikes.map((bike) => mmPerPixel(bike) !== undefined);
  const canScale =
    bikes.length > 1 &&
    bikes.filter(({ specs }) => specs.wheelbaseMm).length > 1;
  // Si alguna foto no sirve, se empieza por las fotos. La escala se puede pedir igual.
  const view =
    canScale && (chosen ?? (measured.includes(false) ? 'equal' : 'scale'));
  const isScaled = view === 'scale';
  const room = roomOf(bikes);
  const scales = isScaled ? atScale(bikes) : bikes.map(filled);
  const hasSeat = bikes.some(({ specs }) => specs.seatHeightMm);
  const limit = reachableSeat(stature);

  useEffect(() => {
    setStature(readStature() ?? INITIAL_STATURE);
    return onStature(setStature);
  }, []);
  // El HTML que sirve la web no puede llevar estilos propios, por lo que se ponen al arrancar.
  useLayoutEffect(() => {
    const { style } = root.current as HTMLElement;
    style.setProperty('--reach', String(limit / room));
    style.setProperty('--at', String(placeOf(stature)));
  }, [limit, room, stature]);

  const shades = shadesOf(bikes);
  const versions = versionsOf(bikes);
  const height = describeStature(stature);
  // Siempre dice para qué estatura es, porque puede que nadie la haya elegido.
  const reaches = bikes.map(({ specs }) =>
    specs.seatHeightMm
      ? `${reachOf(stature, specs.seatHeightMm)} con ${height}`
      : 'No consta la altura del asiento',
  );

  return (
    <div className="wall" ref={root} data-view={view}>
      <ol
        aria-label={onRemove ? 'Motos comparadas' : 'Comparativa de ejemplo'}
        className="lanes"
        data-bikes={bikes.length}
      >
        {bikes.map((bike, index) => {
          const { wheelbaseMm, seatHeightMm } = bike.specs;
          const isDrawn =
            wheelbaseMm && (isScaled ? !measured[index] : !bike.photo);
          const isOut = isScaled && !measured[index] && !wheelbaseMm;
          return (
            <li
              key={bike.id}
              className={`lane tone-${toneOf(bike)}`}
              data-shade={shades[index]}
              data-bike={bike.id}
            >
              <div className="say">
                <h3>
                  <a href={`${baseUrl}motos/${bike.id}/`}>
                    <span>{bike.brand}</span>{' '}
                    {bike.model.replaceAll(' /', '\u00a0/')}
                  </a>
                </h3>
                <p className="years">{versions[index]}</p>
                {advice[index] && (
                  <p className="verdict">{unbroken(advice[index])}</p>
                )}
              </div>
              {onRemove && (
                <button
                  type="button"
                  className="compare"
                  aria-label={`Quitar ${fullName(bike)}, ${versions[index]}`}
                  onClick={() => onRemove(bike)}
                >
                  <X aria-hidden="true" />
                </button>
              )}
              <div className="stand">
                {isDrawn ? (
                  <span
                    className="drawn"
                    style={
                      {
                        '--share': isScaled
                          ? (wheelbaseMm + WHEEL * 2) / room
                          : 1,
                      } as CSSProperties
                    }
                  >
                    <Elevation wheelbase={wheelbaseMm} seat={seatHeightMm} />
                  </span>
                ) : (
                  !isOut && (
                    <BikeShot
                      bike={bike}
                      baseUrl={baseUrl}
                      // Con motos en la dirección, el ejemplo no se ve y sus fotos no se piden.
                      isEager={Boolean(onRemove)}
                      isLarge
                      sizes={`(min-width: 64rem) ${100 / Math.max(2, bikes.length)}vw, 50vw`}
                      scale={scales[index]}
                    />
                  )
                )}
              </div>
              {!isDrawn && !isOut && <Credit bike={bike} />}
              <p className="ending">
                {hasSeat && unbroken(reaches[index] as string)}
              </p>
            </li>
          );
        })}
        {space && <li className="lane space">{space}</li>}
      </ol>
      {isScaled && measured.includes(false) && (
        <div className="drawings wrap">
          {explainDrawings(bikes.filter((_, index) => !measured[index]))}
        </div>
      )}
      <div className="bar wrap">
        {view && (
          <fieldset className="sizes">
            <legend className="sr-only">Tamaño de las motos</legend>
            {(
              [
                ['scale', 'A escala'],
                ['equal', 'Igual de grandes'],
              ] as const
            ).map(([key, name]) => (
              <label key={key}>
                <input
                  type="radio"
                  name={`${id}-view`}
                  checked={view === key}
                  onChange={() => setChosen(key)}
                />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
        )}
        {hasSeat && (
          <div className="stature">
            <label htmlFor={id}>
              Tu estatura <b>{height}</b>
            </label>
            <input
              type="range"
              id={id}
              className="slider"
              min={MIN_STATURE}
              max={MAX_STATURE}
              value={stature}
              autoComplete="off"
              aria-valuetext={height}
              onChange={({ target }) => saveStature(target.valueAsNumber)}
            />
            <p>
              {unbroken(
                isScaled
                  ? `La línea está a ${limit} mm, el asiento más alto al que se llega bien con ${height}.`
                  : `Con ${height} se llega bien a un asiento de hasta ${limit} mm.`,
              )}{' '}
              Es una estimación.
            </p>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
