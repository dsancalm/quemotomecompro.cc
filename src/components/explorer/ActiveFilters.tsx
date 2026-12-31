import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  CHOICE_KEYS,
  type ChoiceKey,
  choiceOf,
  describeLimits,
  type Filters,
  RANGE_KEYS,
  type RangeKey,
  rangeOf,
  writeFilters,
} from '~/explore/filters';

interface Active {
  key: ChoiceKey | RangeKey;
  text: string;
  /** Los filtros que quedan al quitar este. */
  without: Filters;
}

/** Cada opción elegida por separado, para poder quitarla sin tocar las demás. */
export function listActive(filters: Filters): Active[] {
  const omit = (key: ChoiceKey | RangeKey) => {
    const { [key]: _, ...others } = filters;
    return others;
  };
  return [
    ...CHOICE_KEYS.flatMap((key) =>
      (filters[key] ?? []).map((value, _, values) => {
        const left = values.filter((one) => one !== value);
        const { label, name } = choiceOf(key);
        return {
          key,
          text: ['cilindros', 'carnet'].includes(key)
            ? `${label}: ${name(value)}`
            : name(value),
          without: left.length ? { ...filters, [key]: left } : omit(key),
        };
      }),
    ),
    ...RANGE_KEYS.flatMap((key) =>
      filters[key]
        ? {
            key,
            text: `${rangeOf(key).label} ${describeLimits(key, filters[key])}`,
            without: omit(key),
          }
        : [],
    ),
  ];
}

interface Props {
  filters: Filters;
  /** Filtros de partida de la lista. */
  preset: Filters;
  /** Propuesta de filtro para quien ya ha dicho su estatura. */
  children?: ReactNode;
  onFilter: (filters: Filters) => void;
}

/** Los filtros puestos. Cada uno se quita al pulsarlo. */
export default function ActiveFilters({
  filters,
  preset,
  children,
  onFilter,
}: Props) {
  const active = listActive(filters);
  const own = writeFilters(preset);
  const hasLeft = own && writeFilters(filters) !== own;
  if (!children && !active.length && !hasLeft) return null;
  return (
    <ul className="chips" aria-label="Filtros activos">
      {active.map(({ key, text, without }) => (
        <li key={key + text}>
          <button type="button" onClick={() => onFilter(without)}>
            <span className="sr-only">Quitar </span>
            {text}
            <X size={14} aria-hidden="true" />
          </button>
        </li>
      ))}
      {children && <li>{children}</li>}
      {active.length > 1 && (
        <li>
          <button type="button" className="clear" onClick={() => onFilter({})}>
            Quitar todos
          </button>
        </li>
      )}
      {hasLeft && (
        <li>
          <button
            type="button"
            className="clear"
            onClick={() => onFilter(preset)}
          >
            Volver a los de la lista
          </button>
        </li>
      )}
    </ul>
  );
}
