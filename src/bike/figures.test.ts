import { expect, it } from 'vitest';
import { cardFigures, type FigureSpec, loadOf } from './figures';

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

// La mayoría de las motos no tienen la autonomía publicada. Sin calcularla, la tarjeta no enseñaría
// el dato por el que se ha ordenado.
it('al ordenar por autonomía, la enseña aunque haya que calcularla', () => {
  const [first] = cardFigures({ specs: { ...specs, tankL: 14 } }, 'rangeKm');
  expect(first).toEqual({ label: 'Autonomía', value: '333', unit: 'km' });
});

// Se divide entre los CV que se ven al lado. Con los kW, la moto parecería una cuarta parte más lenta.
it('los kilos por caballo salen de las dos cifras que se enseñan', () => {
  expect(loadOf({ specs })?.value).toBe('2,5');
  expect(loadOf({ specs: { powerKw: 54 } })).toBeUndefined();
});
