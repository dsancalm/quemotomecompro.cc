import { expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { isShowable, markOf, whyFirst } from './podium';

const bike = (weightKg: number, registrations: number, seatHeightMm = 800) =>
  ({
    specs: { weightKg, seatHeightMm },
    registrations,
    yearFrom: 2024,
  }) as IndexedBike;
const first = bike(150, 1234, 900);
const others = [bike(140, 10), bike(160, 20), bike(170, 30), bike(180, 40)];
const list = [first, ...others];

// La frase explica el puesto. Un dato en el que gana a pocas no es el motivo.
it('dice en qué supera a las demás y calla lo que no la pone la primera', () => {
  expect(whyFirst(first, list, { ventas: 50, peso: 50 })).toBe(
    'La más vendida de la lista.',
  );
  expect(
    whyFirst(bike(175, 50), [bike(175, 50), ...others], { peso: 100 }),
  ).toBe('');
});

// Con dos iguales, ninguna de las dos es la más ligera.
it('junta los datos en los que gana con aquellos en los que queda cerca', () => {
  const twin = bike(150, 10, 900);
  expect(whyFirst(first, [...list, twin], { ventas: 50, peso: 50 })).toBe(
    'La más vendida de la lista.',
  );
  const light = bike(130, 30);
  expect(
    whyFirst(light, [light, bike(130, 40), bike(170, 10), bike(180, 20)], {
      ventas: 50,
      peso: 50,
    }),
  ).toBe('De las más ligeras de la lista.');
});

// Con el peso en negativo, la lista premia el asiento alto, y «más bajo» diría lo contrario.
it('habla del asiento según lo que premia la lista', () => {
  expect(whyFirst(first, list, { asiento: -30 })).toBe(
    'La de asiento más alto de la lista.',
  );
});

it('la cifra en grande es la que ordena la lista, también si no es de la ficha', () => {
  expect(markOf(first, { ventas: 50, peso: 50 })?.value).toBe('150');
  expect(markOf(first, { ventas: 100 })?.value).toBe('1234');
});

// En grande, un soporte de feria o un baúl se ven más que la moto.
it('solo se enseña a lo grande una foto con definición y en la que no sale nada más', () => {
  const photoOf = (file: string, large?: number) =>
    ({ photo: { file, large } }) as unknown as IndexedBike;
  expect(isShowable(photoOf('yamaha-mt07.webp', 1400))).toBe(true);
  expect(isShowable(photoOf('yamaha-mt07.webp'))).toBe(false);
  expect(isShowable(photoOf('kawasaki-kle500.webp', 1400))).toBe(false);
  expect(isShowable({})).toBe(false);
});
