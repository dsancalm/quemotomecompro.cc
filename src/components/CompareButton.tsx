import { drawingFor } from '~/catalog/drawings';
import type { IndexedBike } from '~/catalog/schema';

interface Props {
  bike: Pick<IndexedBike, 'id' | 'photo' | 'category' | 'fuel'>;
  name: string;
}

/** Guarda la moto entre las que se van a comparar. Lo atiende `src/garage.ts` en toda la web. */
export default function CompareButton({ bike, name }: Props) {
  return (
    <button
      type="button"
      className="compare"
      aria-pressed="false"
      aria-label={`Comparar ${name}`}
      data-compare={bike.id}
      data-name={name}
      data-photo={
        bike.photo
          ? `photos/${bike.photo.file}`
          : `illustrations/${drawingFor(bike)}`
      }
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path className="add" d="M10 4v12M4 10h12" />
        <path className="added" d="M4 10.5l4 4 8-9" />
      </svg>
      <span>Comparar</span>
    </button>
  );
}
