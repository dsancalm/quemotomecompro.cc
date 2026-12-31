import { SlidersHorizontal } from 'lucide-react';
import { lazy, Suspense, useRef } from 'react';
import { listActive } from './ActiveFilters';
import type { DialogProps } from './FilterDialog';
import { orNotice } from './orNotice';

const FilterDialog = lazy(() => import('./FilterDialog').catch(orNotice));

interface Props extends Omit<DialogProps, 'opener' | 'count'> {
  /** Las motos ya se ven, y se puede descargar el panel sin retrasarlas. */
  isReady: boolean;
}

/** Los filtros en una pantalla estrecha: un botón y el panel que se abre con él. */
export default function FilterSheet({ isReady, ...dialog }: Props) {
  const opener = useRef<HTMLButtonElement>(null);
  const { filters, brand, isOpen, onToggle } = dialog;
  const { marca, ...others } = filters;
  const count = listActive(brand ? others : filters).length;
  return (
    <>
      <button
        type="button"
        ref={opener}
        className="btn btn-quiet open-filters"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => onToggle(true)}
      >
        <SlidersHorizontal size={18} aria-hidden="true" /> Filtros
        {count > 0 && <b className="count">{count}</b>}
      </button>
      {(isReady || isOpen) && (
        <Suspense>
          <FilterDialog {...dialog} opener={opener} count={count} />
        </Suspense>
      )}
    </>
  );
}
