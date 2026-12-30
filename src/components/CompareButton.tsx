import { pictureOf } from '~/catalog/drawings';
import { datedName } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';

interface Props {
  bike: IndexedBike;
  /** Muestra el texto además del signo. */
  isWide?: boolean;
}

/**
 * Añade la moto a las que se van a comparar. El clic se gestiona en `src/garage.ts` para toda la
 * web.
 */
export default function CompareButton({ bike, isWide = false }: Props) {
  const name = datedName(bike);
  return (
    <button
      type="button"
      className="compare"
      aria-pressed={isWide ? undefined : 'false'}
      aria-label={isWide ? undefined : `Comparar ${name}`}
      title={isWide ? undefined : 'Añadir a la comparativa'}
      data-compare={bike.id}
      data-name={name}
      data-photo={pictureOf(bike)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path className="add" d="M10 3v14M3 10h14" />
        <path className="added" d="M4 10.5l4 4 8-9" />
      </svg>
      {isWide && (
        <span>
          <span className="add">Comparar</span>
          <span className="added">Añadida, quitar</span>
          <span className="sr-only"> {name}</span>
        </span>
      )}
    </button>
  );
}
