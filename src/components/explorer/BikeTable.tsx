import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { figureOf } from '~/bike/figures';
import { miniOf, pictureOf } from '~/catalog/drawings';
import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { withRange } from '~/catalog/specs';
import CompareButton from '~/components/CompareButton';
import {
  choiceOf,
  type Order,
  type RangeKey,
  rangeOf,
} from '~/explore/filters';
import { FIGURES } from '~/explore/view';
import { licenceFor } from '~/search/licence';

interface Props {
  bikes: IndexedBike[];
  baseUrl: string;
  order: Order;
  onSort: (order: Order) => void;
}

const COLUMNS = Object.keys(FIGURES) as (keyof typeof FIGURES)[];
const SHORT: Partial<Record<RangeKey, string>> = {
  asiento: 'Asiento',
  precio: 'Precio de nueva',
  velocidad: 'Velocidad',
};

/** Las mismas motos con todas sus cifras en columnas. Al pulsar un título se ordenan por él. */
export default function BikeTable({ bikes, baseUrl, order, onSort }: Props) {
  const box = useRef<HTMLElement>(null);
  // En el móvil, la columna que ordena la tabla puede quedar fuera.
  // biome-ignore lint/correctness/useExhaustiveDependencies: cambia de columna con el orden.
  useEffect(() => {
    const { current } = box;
    const active = current?.querySelector<HTMLElement>('[aria-sort]');
    const names = current?.querySelector<HTMLElement>('tbody th');
    // Queda al lado de los nombres. Si quedara debajo, 2458 cc se leería como 458.
    if (current && names)
      current.scrollLeft = active ? active.offsetLeft - names.offsetWidth : 0;
  }, [order]);
  return (
    <section
      className="listing"
      aria-label="Tabla de motos"
      tabIndex={-1}
      ref={box}
    >
      <table>
        <thead>
          <tr>
            <th scope="col">Moto</th>
            <th scope="col">
              <span className="sr-only">Comparar</span>
            </th>
            <th scope="col">Carnet</th>
            {COLUMNS.map((key) => {
              const { label, unit, isDescending } = rangeOf(key);
              const isActive = order === key;
              const Arrow = isDescending ? ArrowDown : ArrowUp;
              return (
                <th
                  key={key}
                  scope="col"
                  aria-sort={
                    isActive
                      ? isDescending
                        ? 'descending'
                        : 'ascending'
                      : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() => onSort(isActive ? 'mejores' : key)}
                  >
                    <span>
                      {SHORT[key] ?? label} <small>{unit}</small>
                    </span>
                    <Arrow size={14} aria-hidden="true" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {bikes.map((bike) => {
            const licence = licenceFor(bike);
            const specs = withRange(bike.specs);
            return (
              <tr key={bike.id}>
                <th scope="row">
                  <a href={`${baseUrl}motos/${bike.id}/`}>
                    <img
                      src={`${baseUrl}${miniOf(pictureOf(bike))}`}
                      alt=""
                      className={
                        bike.photo && !bike.photo.cutout ? 'raw' : undefined
                      }
                      loading="lazy"
                    />
                    <span>
                      {fullName(bike).replaceAll('-', '-\u2060')}{' '}
                      <small>{yearRange(bike)}</small>
                    </span>
                  </a>
                </th>
                <td>
                  <CompareButton bike={bike} />
                </td>
                <td>{licence && choiceOf('carnet').name(licence)}</td>
                {COLUMNS.map((key) => {
                  const figure = figureOf(FIGURES[key], { specs });
                  return (
                    <td key={key} data-active={order === key || undefined}>
                      {figure ? (
                        <>
                          {key === 'consumo' && !figure.value.includes(',')
                            ? `${figure.value},0`
                            : figure.value}{' '}
                          <small>{figure.unit}</small>
                        </>
                      ) : (
                        <span className="none">
                          <span aria-hidden="true">–</span>
                          <span className="sr-only">Sin dato</span>
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
