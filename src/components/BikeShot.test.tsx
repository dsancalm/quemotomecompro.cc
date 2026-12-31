// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Cutout, IndexedBike } from '~/catalog/schema';
import BikeShot from './BikeShot';

afterEach(cleanup);

const show = (cutout?: Cutout, large?: number) => {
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
      ...(large && { large }),
    },
  };
  return render(<BikeShot bike={bike} baseUrl="/" />).container;
};

it('la sombra cae donde apoya cada rueda, con la misma inclinación', () => {
  const shot = show([400, 300, 50, 200, 350, 290, 30]);
  expect(shot.querySelector('.tone-30')).toBeTruthy();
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

// Ampliada se ve borrosa, y en una pantalla de alta densidad la pequeña no llega.
it('ofrece la foto grande si existe, y su tamaño real es el tope', () => {
  const [small, big] = [
    show([400, 300, 50, 200, 350, 290, 30]),
    show([400, 300, 50, 200, 350, 290, 30], 1600),
  ].map((shot) => shot.querySelector('img'));
  expect(small?.srcset).toBe('');
  expect(small?.getAttribute('width')).toBe('400');
  expect(big?.srcset).toBe('/mediana/x.webp 600w, /photos/grande/x.webp 1600w');
  expect([big?.getAttribute('width'), big?.getAttribute('height')]).toEqual([
    '1600',
    '1200',
  ]);
});
