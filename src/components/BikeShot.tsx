import { shadowOf } from '~/bike/shadow';
import { MEDIUM, pictureOf, toneOf } from '~/catalog/drawings';
import type { Cutout, IndexedBike } from '~/catalog/schema';

interface Props {
  bike: IndexedBike;
  baseUrl: string;
  /** La foto se ve al abrir la página, por lo que se carga sin esperar al desplazamiento. */
  isEager?: boolean;
  /** La moto sale sola y a lo grande, y no en una lista. */
  isLarge?: boolean;
  /** Clases de `atScale`, si va en una fila de motos a la misma escala. */
  scale?: string | undefined;
  /** Ancho al que se ve la moto, como en el atributo `sizes`, si no es el de siempre. */
  sizes?: string | undefined;
  /** Se deja vacío cuando el nombre de la moto ya está escrito al lado. */
  alt?: string;
}

/** Sombra de la moto, que se apoya donde sus ruedas. */
export function Shadow({ cutout }: { cutout: Cutout }) {
  return (
    <svg
      viewBox={`0 0 ${cutout[0]} ${cutout[1]}`}
      preserveAspectRatio="xMidYMax"
      aria-hidden="true"
      className="shadow-cast"
    >
      {shadowOf(cutout).map((pool) => (
        <ellipse key={pool.transform} {...pool} fill="url(#shadow)" />
      ))}
    </svg>
  );
}

/**
 * Muestra la moto sin fondo, con la sombra donde apoyan las ruedas. Si no hay recorte, muestra la
 * foto completa y, si no hay foto, el dibujo de su tipo.
 */
export default function BikeShot({
  bike,
  baseUrl,
  isEager = false,
  isLarge = false,
  scale,
  sizes = isLarge
    ? '(min-width: 64rem) 60vw, 80vw'
    : '(min-width: 48rem) 24rem, 50vw',
  alt = '',
}: Props) {
  const { photo } = bike;
  const cutout = photo?.cutout;
  const [width, height = 0] = cutout ?? [];
  const large = width && photo?.large;
  const src = `${baseUrl}${pictureOf(bike)}`;
  return (
    <span className={`tile tone-${toneOf(bike)}${scale ? ` ${scale}` : ''}`}>
      <span className="shot">
        <span className="fit">
          {cutout && <Shadow cutout={cutout} />}
          <img
            // El tamaño va antes que la dirección, para que el navegador no pida dos fotos.
            sizes={large ? sizes : undefined}
            srcSet={
              large
                ? `${baseUrl}mediana/${photo?.file} ${MEDIUM}w, ${baseUrl}photos/grande/${photo?.file} ${large}w`
                : undefined
            }
            src={src}
            alt={alt}
            width={large || width}
            height={large ? Math.round((height * large) / width) : cutout?.[1]}
            loading={isEager ? undefined : 'lazy'}
            fetchPriority={isEager ? 'high' : undefined}
            decoding={isEager ? 'sync' : 'async'}
          />
        </span>
      </span>
    </span>
  );
}
