import { drawingFor } from '~/catalog/drawings';
import { describeLicense } from '~/catalog/licenses';
import { photoAuthor } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  className?: string;
  /** La foto viaja a su nuevo sitio al cambiar la búsqueda. Solo una vez por moto en la página. */
  isTravelling?: boolean;
}

/** Foto con su crédito, o el dibujo del tipo de moto avisando de que lo es. */
export default function BikePicture({
  bike,
  baseUrl,
  className = '',
  isTravelling = false,
}: Props) {
  const { photo } = bike;
  return (
    <figure className={className}>
      <img
        src={
          photo
            ? `${baseUrl}photos/${photo.file}`
            : `${baseUrl}illustrations/${drawingFor(bike)}`
        }
        alt=""
        loading="lazy"
        style={
          isTravelling
            ? {
                viewTransitionName: `bike-${bike.id}`,
                viewTransitionClass: 'bike',
              }
            : undefined
        }
        className={`aspect-4/3 w-full ${photo ? 'photo-edge object-cover' : 'rounded-lg bg-card object-contain p-[8%]'}`}
      />
      <figcaption className="mt-1.5 text-sm text-muted-foreground">
        {photo ? (
          <>
            Foto: {photoAuthor(photo.author)},{' '}
            <span className="whitespace-nowrap">
              {describeLicense(photo.license).name}
            </span>
            {photo.isShared && '. Puede ser de otra generación o versión'}
          </>
        ) : (
          'Dibujo orientativo, no es una foto'
        )}
      </figcaption>
    </figure>
  );
}
