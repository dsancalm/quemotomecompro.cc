import { createHash } from 'node:crypto';
import { catalog } from '~/catalog';
import { toIndexed } from '~/catalog/store';

const body = JSON.stringify(catalog.map(toIndexed));

/** El hash en la URL permite cachearlo para siempre y renovarlo al cambiar. */
export const indexFile = {
  hash: createHash('sha256').update(body).digest('hex').slice(0, 12),
};

export const getStaticPaths = () => [{ params: indexFile }];

export const GET = () =>
  new Response(body, { headers: { 'Content-Type': 'application/json' } });
