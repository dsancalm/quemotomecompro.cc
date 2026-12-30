import { expect, it, vi } from 'vitest';
import { indexed } from '~/catalog';
import { toColumns } from './columns';
import { loadCatalog } from './explore/load';

it('el buscador recibe el mismo catálogo, sin huecos donde no hay dato', async () => {
  vi.stubGlobal('fetch', async () => Response.json(toColumns(indexed)));
  expect(await loadCatalog('/c.json')).toStrictEqual(indexed);
});
