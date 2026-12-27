import { createHash } from 'node:crypto';
import { indexed } from '~/catalog';
import { toColumns } from '~/columns';

const body = JSON.stringify(toColumns(indexed));

/**
 * La versión se incluye en la consulta y no en la ruta para que una página abierta antes
 * de publicar un catálogo nuevo siga encontrando el fichero. Si cambia su formato, se
 * debe cambiar el nombre: así esa página muestra el aviso en lugar de quedarse buscando.
 */
export const catalogVersion = createHash('sha256')
  .update(body)
  .digest('hex')
  .slice(0, 12);

export const GET = () =>
  new Response(body, { headers: { 'Content-Type': 'application/json' } });
