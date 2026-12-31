import { expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { plateSize, withOwnPhoto } from './BikeCard';

// Sin foto, el nombre es la tarjeta. Uno corto no la llena entera y uno largo no llega a la cifra.
it('el nombre encoge según sus palabras y sus líneas, y no solo según su longitud', () => {
  expect(plateSize('Z')).toBe(24);
  // Tres palabras cortas ocupan tres líneas, que a todo su tamaño taparían la cifra.
  expect(plateSize('Speed Twin 900')).toBeLessThan(plateSize('Z'));
  expect(plateSize('Super Dink GT 125')).toBeLessThan(plateSize('CR500R'));
  expect(plateSize('Thunderbird 900 / Adventurer / Legend TT')).toBeLessThan(
    plateSize('Super Dink GT 125'),
  );
});

// La YZF-R7 de 1999 salía con la foto de la de 2021, que es otra moto.
it('la tarjeta no enseña la foto de otra generación, y sí la de otra versión', () => {
  const bikeWith = (of?: string) =>
    ({ model: 'YZF-R7', photo: { file: 'r7.webp', of } }) as IndexedBike;
  expect(withOwnPhoto(bikeWith('generation')).photo).toBeUndefined();
  expect(withOwnPhoto(bikeWith('version')).photo).toBeDefined();
  expect(withOwnPhoto(bikeWith()).photo).toBeDefined();
});
