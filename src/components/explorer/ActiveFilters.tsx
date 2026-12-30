import { X } from 'lucide-react';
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
  query: string;
  filters: Filters;
  /** Filtros de partida de la página. */
  preset: Filters;
  /** De quién son esos filtros. */
  owner: 'la lista' | 'la marca';
  onFilter: (filters: Filters) => void;
  onClearQuery: () => void;
}

/** Lo que se está pidiendo. Cada elemento se quita al pulsarlo. */
export default function ActiveFilters({
  query,
  filters,
  preset,
  owner,
  onFilter,
  onClearQuery,
}: Props) {
  const active = listActive(filters);
  const own = writeFilters(preset);
  const hasLeft = own && writeFilters(filters) !== own;
  if (!query && !active.length && !hasLeft) return null;
  return (
    <ul className="chips" aria-label="Filtros activos">
      {query && (
        <li>
          <button type="button" onClick={onClearQuery}>
            <span className="sr-only">Quitar </span>«{query}»
            <X size={14} aria-hidden="true" />
          </button>
        </li>
      )}
      {active.map(({ key, text, without }) => (
        <li key={key + text}>
          <button type="button" onClick={() => onFilter(without)}>
            <span className="sr-only">Quitar </span>
            {text}
            <X size={14} aria-hidden="true" />
          </button>
        </li>
      ))}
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
            Volver a los filtros de {owner}
          </button>
        </li>
      )}
    </ul>
  );
}
