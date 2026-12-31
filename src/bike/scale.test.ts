import { expect, it } from 'vitest';
import type { Cutout } from '~/catalog/schema';
import { atScale, filled, mmPerPixel, roomOf } from './scale';

const seenAs = (cutout: Cutout, wheelbaseMm?: number) =>
  ({
    specs: { wheelbaseMm },
    photo: { file: 'a.webp', author: 'A', license: 'CC0', cutout },
  }) as Parameters<typeof mmPerPixel>[0];
const seen = (...bike: Parameters<typeof seenAs>) =>
  mmPerPixel(seenAs(...bike));

it('mide la moto con la distancia entre ejes, para enseñar todas a la misma escala', () => {
  expect(seen([600, 400, 100, 390, 500, 390, 'grey'], 1400)).toBe(3.5);
});

it('no mide una foto girada ni una ficha sin distancia entre ejes, porque el tamaño sería falso', () => {
  expect(seen([600, 600, 100, 400, 500, 590, 'grey'], 1400)).toBeUndefined();
  expect(seen([700, 400, 100, 390, 500, 390, 'grey'], 1400)).toBeUndefined();
  expect(seen([600, 400, 100, 390, 500, 390, 'grey'])).toBeUndefined();
});

it('en una fila, cada moto mide lo suyo y todas pisan la misma línea', () => {
  const [short, long, odd] = atScale([
    seenAs([600, 400, 100, 370, 500, 370, 'grey'], 1200),
    seenAs([600, 400, 100, 400, 500, 400, 'grey'], 1500),
    seenAs([600, 600, 100, 400, 500, 590, 'grey'], 1400),
  ]);
  // 1800 mm frente a 2250, y la pata de cabra baja 30 píxeles más que las ruedas.
  expect(short).toBe('at-scale wide-80 drop-10');
  expect(long).toBe('at-scale wide-100 drop-0');
  // Una foto girada daría una altura falsa junto a las demás.
  expect(odd).toBeUndefined();
});

// El alzado de una moto sin foto de lado comparte la escala con las fotos, y no puede salirse de su caja.
it('la escala deja sitio a las motos que se dibujan', () => {
  const side = seenAs([600, 400, 100, 370, 500, 370, 'grey'], 1200);
  const turned = seenAs([600, 600, 100, 400, 500, 590, 'grey'], 1600);
  expect(roomOf([side])).toBe(1800);
  expect(roomOf([side, turned])).toBe(2200);
  expect(atScale([side, turned])[0]).toBe('at-scale wide-82 drop-10');
});

it('sin escala, cada moto llena su caja sin dejar de pisar la línea', () => {
  expect(filled(seenAs([600, 400, 100, 370, 500, 370, 'grey']))).toBe(
    'at-scale wide-100 drop-10',
  );
  expect(filled({})).toBeUndefined();
});
