import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import {
  type ChoiceKey,
  choiceOf,
  type Facets,
  type Filters,
  isRange,
  type RangeKey,
  rangeOf,
} from '~/explore/filters';
import ChoiceFilter from './ChoiceFilter';
import RangeFilter from './RangeFilter';

/** Filtros en el orden en que se suelen decidir. Los primeros están desplegados, y también
 * los que ya tienen algo elegido al abrir el panel. */
const GROUPS: (ChoiceKey | RangeKey)[] = [
  'tipo',
  'carnet',
  'potencia',
  'marca',
  'anos',
  'precio',
  'asiento',
  'peso',
  'cilindrada',
  'consumo',
  'autonomia',
  'velocidad',
  'energia',
  'cilindros',
  'disposicion',
  'transmision',
  'foto',
];
const OPEN = 3;

const isEmpty = ({ ranges, choices }: Facets, key: ChoiceKey | RangeKey) =>
  !Object.values(isRange(key) ? ranges[key] : choices[key]).some(Boolean);

interface Props {
  filters: Filters;
  facets: Facets;
  onChange: (filters: Filters) => void;
}

export default function FilterPanel({ filters, facets, onChange }: Props) {
  // En un móvil es lento dibujar los 17 a la vez. Los plegados esperan a que se abran.
  const [open] = useState(
    () => new Set(GROUPS.filter((key, index) => index < OPEN || filters[key])),
  );
  const [drawn, setDrawn] = useState(open);
  const change = (key: ChoiceKey | RangeKey, value: Filters[typeof key]) => {
    const { [key]: _, ...others } = filters;
    onChange(value ? { ...others, [key]: value } : others);
  };
  // En las eléctricas no consta la potencia ni el carnet. El grupo que se vacía al filtrar se queda,
  // para que los demás no se muevan.
  const [first] = useState(facets);
  const shown = GROUPS.filter(
    (key) => filters[key] || !isEmpty(first, key) || !isEmpty(facets, key),
  );
  return shown.map((key) => (
    <details key={key} className="group" open={open.has(key)}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: ya es un control de `details`. */}
      <summary onClick={() => setDrawn(new Set(drawn).add(key))}>
        {(isRange(key) ? rangeOf(key) : choiceOf(key)).label}
        {filters[key] && (
          <>
            <i aria-hidden="true" />
            <span className="sr-only"> (activo)</span>
          </>
        )}
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {drawn.has(key) &&
        (isRange(key) ? (
          <RangeFilter
            name={key}
            limits={filters[key]}
            bars={facets.ranges[key]}
            onChange={(limits) => change(key, limits)}
          />
        ) : (
          <ChoiceFilter
            name={key}
            chosen={filters[key]}
            counts={facets.choices[key]}
            onChange={(values) => change(key, values)}
          />
        ))}
    </details>
  ));
}
