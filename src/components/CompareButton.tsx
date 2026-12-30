import { pictureOf } from '~/catalog/drawings';
import type { IndexedBike } from '~/catalog/schema';

interface Props {
  bike: Pick<IndexedBike, 'id' | 'photo' | 'category' | 'fuel'>;
  name: string;
  /** Muestra el texto además del signo. */
  isWide?: boolean;
}

/**
 * Añade la moto a las que se van a comparar. El clic se gestiona en `src/garage.ts` para toda la
 * web.
 */
export default function CompareButton({ bike, name, isWide = false }: Props) {
  return (
    <button
      type="button"
      className="compare"
      aria-pressed="false"
      aria-label={`Comparar ${name}`}
      title={isWide ? undefined : 'Añadir a la comparativa'}
      data-compare={bike.id}
      data-name={name}
      data-photo={pictureOf(bike)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path className="add" d="M10 3v14M3 10h14" />
        <path className="added" d="M4 10.5l4 4 8-9" />
      </svg>
      {isWide && <span>Comparar</span>}
    </button>
  );
}
