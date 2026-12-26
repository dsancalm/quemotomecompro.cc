import { drawingFor } from '~/catalog/drawings';
import type { Cutout, IndexedBike } from '~/catalog/schema';
import { fullName } from '~/search/bikes';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  /** Se ve al abrir la página: no espera al desplazamiento. */
  isEager?: boolean;
  /** Viaja a su nuevo sitio al reordenar. Solo una vez por moto en la página. */
  isTravelling?: boolean;
}

function Shadow({ cutout }: { cutout: Cutout }) {
  const [width, height, x1, y1, x2, y2] = cutout;
  const middle = `${(x1 + x2) / 2} ${(y1 + y2) / 2}`;
  const slope = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMax"
      aria-hidden="true"
      className="shadow-cast"
    >
      <ellipse
        rx={Math.hypot(x2 - x1, y2 - y1) * 0.64}
        ry={height * 0.1}
        transform={`translate(${middle}) rotate(${slope.toFixed(1)})`}
        fill="url(#shadow)"
      />
    </svg>
  );
}

/** La moto sin fondo, con la sombra donde apoyan sus ruedas; o su foto entera, o la silueta de su tipo pintada en el suelo. */
export default function BikeShot({
  bike,
  baseUrl,
  isEager = false,
  isTravelling = false,
}: Props) {
  const { photo } = bike;
  const kind = !photo ? 'shot stencil' : photo.cutout ? 'shot' : 'shot framed';
  return (
    <span className={kind}>
      {photo?.cutout && <Shadow cutout={photo.cutout} />}
      <img
        src={
          photo
            ? `${baseUrl}photos/${photo.file}`
            : `${baseUrl}illustrations/${drawingFor(bike)}`
        }
        alt={photo ? fullName(bike) : ''}
        loading={isEager ? undefined : 'lazy'}
        decoding="async"
        style={
          isTravelling ? { viewTransitionName: `bike-${bike.id}` } : undefined
        }
      />
    </span>
  );
}
