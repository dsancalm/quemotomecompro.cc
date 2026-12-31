// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { remember, seenIds } from './seen';

it('recuerda las cinco últimas fichas, sin repetir y con la última delante', () => {
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'b'])
    remember(`/web/motos/${id}/`);
  remember('/web/listas/para-ciudad/');
  expect(seenIds()).toEqual(['b', 'f', 'e', 'd', 'c']);
});

it('no se rompe con datos ajenos ni sin permiso para guardar', () => {
  localStorage.setItem('seen', '{no es JSON');
  expect(seenIds()).toEqual([]);
  localStorage.setItem('seen', '"texto"');
  expect(seenIds()).toEqual([]);
  vi.stubGlobal('localStorage', undefined);
  remember('/web/motos/a/');
  expect(seenIds()).toEqual([]);
  vi.unstubAllGlobals();
});
