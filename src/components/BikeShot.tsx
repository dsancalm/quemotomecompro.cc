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

/** Todos los dibujos apoyan las ruedas en el mismo sitio. */
const DRAWING: Cutout = [600, 400, 135, 346, 465, 346];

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

/** La moto sin fondo, con la sombra donde apoyan sus ruedas; o su foto entera, o un dibujo de su tipo. */
export default function BikeShot({
  bike,
  baseUrl,
  isEager = false,
  isTravelling = false,
}: Props) {
  const { photo } = bike;
  const cutout = photo ? photo.cutout : DRAWING;
  return (
    <span className={cutout ? 'shot' : 'shot framed'}>
      {cutout && <Shadow cutout={cutout} />}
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
