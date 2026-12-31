import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { fullName } from '~/catalog/names';
import { normalize } from './text';

// Los nombres sencillos no pasan por las reglas. Si una de ellas los cambiara, el modelo dejaría de
// encontrarse. El punto y coma final obliga a aplicarlas todas.
it('saltarse las reglas no cambia ningún nombre ni ninguna cifra escrita con letras', () => {
  const texts = [
    ...new Set(indexed.flatMap((bike) => [bike.model, fullName(bike)])),
    'treinta y cinco cv',
    'una de cincuenta',
    'mil doscientos euros',
    'entre 5 y 7k',
    'mido 1m65',
    'del dos mil diez',
    '5 000 euros',
    'quinientas cc',
  ];
  for (const text of texts)
    expect(`${normalize(text)} ;`).toBe(normalize(`${text} ;`));
});
