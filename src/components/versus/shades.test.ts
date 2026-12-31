import { expect, it } from 'vitest';
import type { Cutout, IndexedBike } from '~/catalog/schema';
import { shadesOf } from './shades';

type Tone = Cutout[6];
const seen = (tone?: Tone) =>
  ({
    photo: tone === undefined ? tone : { cutout: [1, 1, 0, 0, 0, 0, tone] },
  }) as unknown as IndexedBike;
const shades = (...tones: (Tone | undefined)[]) => shadesOf(tones.map(seen));

// La mitad de las motos son negras, grises o no tienen foto, y se tocan unas con otras.
it('dos motos que se confundirían llevan una luz distinta', () => {
  expect(shades('grey', 'grey', undefined, 'grey')).toEqual([0, 1, 2, 3]);
  expect(shades(15, 30, 'grey', 90)).toEqual([0, 1, undefined, undefined]);
  expect(shades(345, 0)).toEqual([0, 1]);
  expect(shades('grey', 'steel')).toEqual([0, 1]);
});

it('las que ya se distinguen conservan su color', () => {
  expect(shades('grey', 15, 90, 270)).toEqual(Array(4).fill(undefined));
});
