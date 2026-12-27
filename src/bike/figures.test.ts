import { expect, it } from 'vitest';
import { cardFigures, type FigureSpec } from './figures';

const specs = {
  displacementCc: 689,
  powerKw: 54,
  weightKg: 184,
  consumptionL100Km: 4.2,
  seatHeightMm: 805,
  priceEur: 7599,
};
const shown = (first?: FigureSpec) =>
  cardFigures({ specs }, first).map(({ value, unit }) => `${value} ${unit}`);

// El catálogo guarda la potencia en kW. Si se mostrara como CV sin convertir, se perdería una
// cuarta parte.
it('la potencia va en CV', () => {
  expect(shown()).toEqual(['689 cc', '73 CV', '184 kg', '4,2 l/100']);
});

it('delante va la cifra por la que se ordena, sin repetirla', () => {
  expect(shown('weightKg')).toEqual(['184 kg', '689 cc', '73 CV', '4,2 l/100']);
  expect(shown('priceEur')[0]).toBe('7599 €');
});
