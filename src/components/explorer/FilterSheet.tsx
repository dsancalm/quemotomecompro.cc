import { SlidersHorizontal, X } from 'lucide-react';
import { formatNumber } from '~/catalog/specs';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '~/components/ui/sheet';
import type { Facets, Filters } from '~/explore/filters';
import { listActive } from './ActiveFilters';
import FilterPanel from './FilterPanel';

interface Props {
  isOpen: boolean;
  onToggle: (isOpen: boolean) => void;
  filters: Filters;
  facets: Facets;
  /** Motos que quedan con los filtros puestos. No se conoce hasta que llega el catálogo. */
  total: number | undefined;
  /** Aviso de las motos que se descartan porque les falta un dato. */
  missing: string | undefined;
  onChange: (filters: Filters) => void;
}

/** Los filtros en una pantalla estrecha: un botón y el panel que se abre con él. */
export default function FilterSheet({
  isOpen,
  onToggle,
  filters,
  facets,
  total,
  missing,
  onChange,
}: Props) {
  const count = listActive(filters).length;
  return (
    <Sheet open={isOpen} onOpenChange={onToggle}>
      <SheetTrigger className="btn btn-quiet open-filters">
        <SlidersHorizontal size={18} aria-hidden="true" /> Filtros
        {count > 0 && <b className="count">{count}</b>}
      </SheetTrigger>
      <SheetContent className="filter-sheet gap-0 w-[min(100vw,25rem)] sm:max-w-none">
        <header>
          <SheetTitle>Filtros</SheetTitle>
          <SheetClose aria-label="Cerrar los filtros">
            <X size={22} aria-hidden="true" />
          </SheetClose>
        </header>
        <div className="groups">
          <FilterPanel filters={filters} facets={facets} onChange={onChange} />
        </div>
        <footer>
          {missing && <p>{missing}</p>}
          {count > 0 && (
            <button type="button" className="link" onClick={() => onChange({})}>
              Quitar todos
            </button>
          )}
          <SheetClose className="btn">
            Ver {total !== undefined && formatNumber(total)}{' '}
            {total === 1 ? 'moto' : 'motos'}
          </SheetClose>
        </footer>
      </SheetContent>
    </Sheet>
  );
}
