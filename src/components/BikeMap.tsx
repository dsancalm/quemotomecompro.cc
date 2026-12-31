import { useEffect, useRef } from 'react';
import type { Category, IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import type { Filters } from '~/explore/filters';
import type { MapHandle } from '~/map/map';
import '~/map/map.css';

interface Props {
  baseUrl: string;
  /** Dirección del índice. Solo hace falta en una página de Astro, con `map/lazy.ts`. */
  indexUrl?: string;
  /** Motos del mapa, si las tiene quien lo monta. */
  bikes?: IndexedBike[] | undefined;
  /** Motos que se distinguen de las demás, que quedan de fondo. */
  lit?: IndexedBike[] | undefined;
  /** Moto de la página, que lleva el rótulo «Estás aquí». */
  here?: string;
  /** Sus parecidas, que llevan su nombre. */
  near?: string[];
  /** Tipos entre los que se elige, cada uno con su mapa en pequeño. */
  families?: { type: Category; name: string; count: number }[];
  /** Recibe los filtros de la zona elegida. Si no se indica, se abren en el catálogo. */
  onZone?: (filters: Filters) => void;
}

const FIELDS = [
  { key: 'peso', label: 'Peso', unit: 'kg', ends: ['mínimo', 'máximo'] },
  {
    key: 'potencia',
    label: 'Potencia',
    unit: 'CV',
    ends: ['mínima', 'máxima'],
  },
];

/**
 * Mapa con un punto por moto, el peso en horizontal y la potencia en vertical. El HTML es el mismo en
 * una isla de React y en una página de Astro, donde lo pone en marcha `map/lazy.ts`.
 */
export default function BikeMap({
  baseUrl,
  indexUrl,
  bikes,
  lit,
  here,
  near,
  families,
  onZone,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<MapHandle>(undefined);
  const current = useRef({ lit, onZone });
  current.current = { lit, onZone };
  const hasZone = Boolean(onZone);

  useEffect(() => {
    if (!bikes) return;
    let isCurrent = true;
    import('~/map/map').then(({ openMap }) => {
      if (!isCurrent || !root.current) return;
      map.current = openMap(
        root.current,
        bikes,
        hasZone ? (filters) => current.current.onZone?.(filters) : undefined,
      );
      map.current.light(current.current.lit);
    });
    return () => {
      isCurrent = false;
      map.current?.close();
      map.current = undefined;
    };
  }, [bikes, hasZone]);
  useEffect(() => map.current?.light(lit), [lit]);

  return (
    <div
      className="bike-map"
      ref={root}
      data-base={baseUrl}
      data-index={indexUrl}
      data-here={here}
      data-near={near?.join(' ')}
    >
      {families && (
        <fieldset className="families">
          <legend className="sr-only">Destacar un tipo</legend>
          {families.map(({ type, name, count }) => (
            <button
              key={type}
              type="button"
              data-family={type}
              aria-pressed="false"
            >
              <canvas />
              <b>{name}</b>{' '}
              <small>
                {formatNumber(count)}
                <span className="sr-only"> motos</span>
              </small>
            </button>
          ))}
        </fieldset>
      )}
      <div className="field-of-dots">
        <div className="seen painted">
          <span className="tile">
            <span className="shot">
              <span className="fit">
                <svg
                  className="shadow-cast"
                  preserveAspectRatio="xMidYMax"
                  aria-hidden="true"
                >
                  {[1, 2, 3].map((pool) => (
                    <ellipse key={pool} fill="url(#shadow)" />
                  ))}
                </svg>
                <img alt="" decoding="async" hidden />
              </span>
            </span>
            <b className="bare" aria-hidden="true" />
          </span>
          <details className="credit" hidden>
            <summary aria-label="Autor y licencia de la foto" />
            <p />
          </details>
          <div className="words">
            <a className="who" href={`${baseUrl}catalogo/`}>
              {' '}
            </a>
            <p className="years" />
            <p className="numbers" />
            <button type="button" className="around link">
              Marcar las parecidas
            </button>
          </div>
        </div>
        <div
          className="dots"
          role="application"
          aria-label="Mapa de motos por peso y potencia. Con las flechas se pasa de una moto a otra, y con Intro se abre su ficha."
          // biome-ignore lint/a11y/noNoninteractiveTabindex: las flechas pasan de una moto a otra.
          tabIndex={0}
        >
          <canvas />
        </div>
        <p className="sr-only" role="status" />
      </div>
      <form className="zone">
        <p>
          Arrastra sobre el mapa para marcar una zona, o escribe sus límites.
        </p>
        {FIELDS.map(({ key, label, unit, ends }) => (
          <fieldset key={key}>
            <legend>{label}</legend>
            {ends.map((end, index) => (
              <label key={end}>
                {index > 0 && <span aria-hidden="true">a</span>}
                <input
                  type="number"
                  inputMode="numeric"
                  name={`${key}-${index}`}
                  min={0}
                  aria-label={`${label} ${end}, en ${unit}`}
                  autoComplete="off"
                />
              </label>
            ))}
            <span aria-hidden="true">{unit}</span>
          </fieldset>
        ))}
        <div className="act" hidden>
          <a className="btn" href={`${baseUrl}catalogo/`}>
            {' '}
          </a>
          <button type="reset" className="link">
            Quitar la zona
          </button>
        </div>
      </form>
    </div>
  );
}
