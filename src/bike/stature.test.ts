// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import {
  onStature,
  reachOf,
  readStature,
  saveStature,
  toldStature,
} from './stature';

it('la estatura que se pone en una página la conocen las demás, hasta que dejan de escuchar', () => {
  const heard = vi.fn();
  const stop = onStature(heard);
  saveStature(168);
  expect(readStature()).toBe(168);
  expect(heard).toHaveBeenCalledExactlyOnceWith(168);
  stop();
  saveStature(180);
  expect(heard).toHaveBeenCalledTimes(1);
});

// Cualquiera puede escribir en el almacenamiento, y «NaN mm» no le sirve a nadie.
it('no se fía de lo que haya guardado', () => {
  for (const wrong of ['', 'alta', '1.7', '900']) {
    localStorage.stature = wrong;
    expect(readStature()).toBeUndefined();
  }
});

it('dice si se llega al suelo según el margen que queda', () => {
  // Con 1,70 m se llega bien hasta unos 830 mm.
  expect(reachOf(170, 785)).toBe('Llegas bien');
  // Por unos milímetros no se asegura nada: la estatura es una estimación.
  expect(reachOf(170, 820)).toBe('Llegas justo');
  expect(reachOf(170, 860)).toBe('Llegas justo');
  expect(reachOf(170, 900)).toBe('Te queda alto');
});

// Guardar la de otra persona haría que todas las fichas contestaran por ella.
it.each([
  ['mido 1,60, tengo el A2', 'Estatura de 1,60 m: asiento hasta 780 mm', 160],
  [
    'para mi novia que mide 1,60',
    'Estatura de 1,60 m: asiento hasta 780 mm',
    undefined,
  ],
  [
    'para mi mujer, que mide 1,60, pero yo mido 1,80',
    'Estatura de 1,60 m, la suya: asiento hasta 780 mm',
    undefined,
  ],
  [
    'mi mujer mide 1,60 y yo 1,75',
    'Estatura de 1,75 m, la tuya: asiento hasta 855 mm',
    175,
  ],
  ['naked para el A2', 'Carnet A2', undefined],
])(
  'de «%s» se queda con la estatura de quien escribe',
  (query, criterion, stature) => {
    expect(toldStature(query, ['Tipo: naked', criterion])).toBe(stature);
  },
);
