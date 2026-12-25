import { createHash } from 'node:crypto';
import { catalog } from '~/catalog';
import { toIndexed } from '~/catalog/store';

const body = JSON.stringify(catalog.map(toIndexed));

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
