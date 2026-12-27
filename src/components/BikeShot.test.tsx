// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Cutout, IndexedBike } from '~/catalog/schema';
import BikeShot from './BikeShot';

afterEach(cleanup);

const show = (cutout?: Cutout) => {
  const bike: IndexedBike = {
    id: 'x',
    brand: 'Yamaha',
    model: 'X',
    yearFrom: 2015,
    yearTo: 2018,
    fuel: 'gasoline',
    specs: {},
    photo: {
      file: 'x.webp',
      author: 'A',
      license: 'CC0-1.0',
      ...(cutout && { cutout }),
    },
  };
  return render(<BikeShot bike={bike} baseUrl="/" isLit />).container;
};

it('la sombra cae donde apoya cada rueda, con la misma inclinación', () => {
  const shot = show([400, 300, 50, 200, 350, 290, 'red']);
  expect(shot.querySelector('.tone-red')).toBeTruthy();
  const placed = [...shot.querySelectorAll('ellipse')].map((pool) =>
    pool.getAttribute('transform'),
  );
  expect(placed).toEqual([
    'translate(200 245) rotate(16.7)',
    'translate(50 200) rotate(16.7)',
    'translate(350 290) rotate(16.7)',
  ]);
});

// Sobre una foto sin recortar, la sombra y el brillo taparían el fondo.
it('una foto con su fondo se enseña tal cual', () => {
  const shot = show();
  expect(shot.querySelector('.tone-photo')).toBeTruthy();
  expect(shot.querySelectorAll('svg, .glint')).toHaveLength(0);
});
