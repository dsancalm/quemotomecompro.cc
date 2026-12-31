import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { answer } from '~/search/answer';
import type { Recommendation } from '~/search/recommend';
import { describeOrder, nameFound, wishedFigure } from './wishes';

const criteriaOf = (query: string) =>
  (answer(query, indexed) as Recommendation).criteria;

// Los nombres de los criterios los escribe el buscador. Si cambian, la frase desaparece sin avisar.
it.each([
  ['quiero una custom baja y barata', 'más bajas y baratas', 'custom'],
  ['naked alta y potente', 'más altas y potentes', 'naked'],
  ['deportiva ligera', 'más ligeras', 'deportivas'],
  [
    'scooter barato que gaste poco',
    'más baratas y de menos consumo',
    'scooters',
  ],
])('«%s» dice cuáles van primero', (query, most, name) => {
  const criteria = criteriaOf(query);
  expect(describeOrder(criteria)).toBe(`Primero, las ${most}.`);
  expect(nameFound(criteria)).toBe(name);
});

it('sin preferencias ni un solo tipo no afirma nada', () => {
  const criteria = criteriaOf('naked o custom de menos de 200 kg');
  expect(describeOrder(criteria)).toBe('');
  expect(nameFound(criteria)).toBe('motos');
  expect(wishedFigure(criteria, { specs: { weightKg: 180 } })).toBeUndefined();
});

it('la cifra en grande es la que se ha pedido y consta', () => {
  const criteria = criteriaOf('quiero una custom baja y barata');
  const priceEur = 5000;
  expect(
    wishedFigure(criteria, { specs: { seatHeightMm: 700, priceEur } }),
  ).toBe('seatHeightMm');
  expect(wishedFigure(criteria, { specs: { priceEur } })).toBe('priceEur');
});
