import { describeLicense } from '~/catalog/licenses';
import { photoAuthor } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';

/** Autor y licencia de la foto, detrás de una «i» que también se abre sin JavaScript. */
export default function Credit({ bike: { photo } }: { bike: IndexedBike }) {
  if (!photo) return null;
  const { name, url } = describeLicense(photo.license);
  return (
    // Con el mismo nombre en todas, al abrir una se cierra la anterior.
    <details className="credit" name="credit">
      <summary aria-label="Autor y licencia de la foto" />
      <p>
        Foto: {photoAuthor(photo.author)},{' '}
        {url ? (
          <a href={url} rel="license">
            {name}
          </a>
        ) : (
          name
        )}
        . Adaptada: tamaño, matrículas{photo.cutout && ' y fondo'}.
        {photo.isShared && ' Puede ser de otra generación o versión.'}
      </p>
    </details>
  );
}
