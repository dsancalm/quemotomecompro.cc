import { createHash } from 'node:crypto';
import { catalog, isSharedPhoto } from '~/catalog';
import { toIndexed } from '~/catalog/store';

const body = JSON.stringify(
  catalog.map((bike) => toIndexed(bike, isSharedPhoto(bike))),
);

/**
 * Va en la consulta y no en la ruta para que una página abierta antes de
 * publicar un catálogo nuevo siga encontrando el fichero.
 */
export const catalogVersion = createHash('sha256')
  .update(body)
  .digest('hex')
  .slice(0, 12);

export const GET = () =>
  new Response(body, { headers: { 'Content-Type': 'application/json' } });
