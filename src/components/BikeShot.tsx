import { pictureOf } from '~/catalog/drawings';
import type { Cutout, IndexedBike } from '~/catalog/schema';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  /** Se ve al abrir la página: no espera al desplazamiento. */
  isEager?: boolean;
  /** Viaja a su nuevo sitio al reordenar. Solo una vez por moto en la página. */
  isTravelling?: boolean;
  /** Al bajar, una luz de estudio le recorre la carrocería. */
  isLit?: boolean;
  /** Vacío donde su nombre va escrito al lado. */
  alt?: string;
}

function Shadow({ cutout }: { cutout: Cutout }) {
  const [width, height, x1, y1, x2, y2] = cutout;
  const slope = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const length = Math.hypot(x2 - x1, y2 - y1);
  // Una ancha y suave bajo la moto y otra oscura donde pisa cada rueda.
  const pools = [
    [(x1 + x2) / 2, (y1 + y2) / 2, length * 0.66, height * 0.07, 0.4],
    [x1, y1, length * 0.17, height * 0.025, 0.8],
    [x2, y2, length * 0.17, height * 0.025, 0.8],
  ];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMax"
      aria-hidden="true"
      className="shadow-cast"
    >
      {pools.map(([x, y, rx, ry, opacity]) => (
        <ellipse
          key={x}
          rx={rx?.toFixed(1)}
          ry={ry?.toFixed(1)}
          opacity={opacity}
          transform={`translate(${x} ${y}) rotate(${slope.toFixed(1)})`}
          fill="url(#shadow)"
        />
      ))}
    </svg>
  );
}

/** La moto sin fondo sobre el color de su carrocería, con la sombra donde apoyan sus ruedas; o su foto entera, o el dibujo de su tipo. */
export default function BikeShot({
  bike,
  baseUrl,
  isEager = false,
  isTravelling = false,
  isLit = false,
  alt = '',
}: Props) {
  const { photo } = bike;
  const kind = photo ? (photo.cutout?.[6] ?? 'photo') : 'drawing';
  return (
    <span className={`tile tone-${kind}`}>
      <span
        className="shot"
        style={
          isTravelling ? { viewTransitionName: `bike-${bike.id}` } : undefined
        }
      >
        {photo?.cutout && <Shadow cutout={photo.cutout} />}
        <img
          src={`${baseUrl}${pictureOf(bike)}`}
          alt={alt}
          loading={isEager ? undefined : 'lazy'}
          fetchPriority={isEager ? 'high' : undefined}
          // La que llega de otra página tiene que estar pintada en el primer cuadro del viaje.
          decoding={isEager ? 'sync' : 'async'}
        />
        {isLit && photo?.cutout && (
          <span className="glint" aria-hidden="true">
            <img
              src={`${baseUrl}${pictureOf(bike)}`}
              alt=""
              loading={isEager ? undefined : 'lazy'}
              decoding="async"
            />
          </span>
        )}
      </span>
    </span>
  );
}
