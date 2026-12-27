import { expect, it, vi } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import * as search from '~/search/answer';
import { warmUp } from './warmUp';

const BIKE = {
  id: 'kawasaki-z900',
  brand: 'Kawasaki',
  model: 'Z900',
  specs: {},
} as IndexedBike;

it('se prepara por partes: lo que se pulse a mitad no espera al final', async () => {
  const answer = vi.spyOn(search, 'answer');
  const warming = warmUp([BIKE], () => true);
  await new Promise((resolve) => setTimeout(resolve));
  expect(answer).not.toHaveBeenCalled();
  await warming;
  expect(answer).toHaveBeenLastCalledWith('z900', [BIKE]);
});

it('en cuanto se busca de verdad, deja de competir con la búsqueda', async () => {
  const answer = vi.spyOn(search, 'answer').mockClear();
  let steps = 0;
  await warmUp([BIKE], () => ++steps < 3);
  expect(steps).toBe(3);
  expect(answer).not.toHaveBeenCalled();
});
