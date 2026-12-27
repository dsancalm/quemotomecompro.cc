import { pictureOf } from '~/catalog/drawings';
import type { Cutout, IndexedBike } from '~/catalog/schema';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  /** La foto se ve al abrir la página, por lo que se carga sin esperar al desplazamiento. */
  isEager?: boolean;
  /**
   * La foto se desplaza a su nuevo sitio al reordenar. Solo se puede usar una vez por moto en la
   * página.
   */
  isTravelling?: boolean;
  /** Al bajar por la página, una luz de estudio recorre la carrocería. */
  isLit?: boolean;
  /** Se deja vacío cuando el nombre de la moto ya está escrito al lado. */
  alt?: string;
}

function Shadow({ cutout }: { cutout: Cutout }) {
  const [width, height, x1, y1, x2, y2] = cutout;
  const slope = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const length = Math.hypot(x2 - x1, y2 - y1);
  // La sombra se compone de una zona ancha y suave bajo la moto y otra oscura donde apoya cada
  // rueda.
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

/**
 * Muestra la moto sin fondo sobre el color de su carrocería, con la sombra donde apoyan las ruedas.
 * Si no hay recorte, muestra la foto completa y, si no hay foto, el dibujo de su tipo.
 */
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
          // La moto que llega de otra página debe estar pintada en el primer cuadro de la
          // transición.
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
