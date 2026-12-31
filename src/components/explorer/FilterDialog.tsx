import { X } from 'lucide-react';
import type { RefObject } from 'react';
import { formatNumber } from '~/catalog/specs';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
} from '~/components/ui/sheet';
import FilterPanel, { type PanelProps } from './FilterPanel';

export interface DialogProps extends PanelProps {
  isOpen: boolean;
  onToggle: (isOpen: boolean) => void;
  /** Motos que quedan con los filtros puestos. No se conoce hasta que llega el catálogo. */
  total: number | undefined;
  /** Aviso de las motos que se descartan porque les falta un dato. */
  missing: string | undefined;
  /** Botón que abre el panel, que recibe el foco al cerrarlo. */
  opener: RefObject<HTMLButtonElement | null>;
  /** Filtros que se pueden quitar. */
  count: number;
}

/** Panel con los filtros, en una pantalla estrecha. */
export default function FilterDialog({
  isOpen,
  onToggle,
  total,
  missing,
  opener,
  count,
  ...panel
}: DialogProps) {
  return (
    <Sheet open={isOpen} onOpenChange={onToggle}>
      <SheetContent
        finalFocus={opener}
        className="filter-sheet gap-0 w-[min(100vw,25rem)] sm:max-w-none"
      >
        <header>
          <SheetTitle>Filtros</SheetTitle>
          <SheetClose aria-label="Cerrar los filtros">
            <X size={22} aria-hidden="true" />
          </SheetClose>
        </header>
        <div className="groups">
          <FilterPanel {...panel} />
        </div>
        <footer>
          {missing && <p>{missing}</p>}
          {count > 0 && (
            <button
              type="button"
              className="link"
              onClick={() => panel.onChange({})}
            >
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
