import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { toColumns, toRows } from './columns';

it('el buscador recibe el mismo catálogo, sin huecos donde no hay dato', () => {
  const sent = JSON.parse(JSON.stringify(toColumns(indexed)));
  expect(toRows(sent)).toStrictEqual(indexed);
});
