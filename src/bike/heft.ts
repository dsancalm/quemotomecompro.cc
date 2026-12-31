/** Potencias con la cifra más estrecha y más ancha, en CV. */
const LIGHTEST = 8;
const HEAVIEST = 214;

/**
 * Cuerpo de una cifra de potencia, de 0 a 1. Lo aplica la clase `heft`. La escala es logarítmica
 * porque de 10 a 20 CV se nota tanto como de 100 a 200.
 */
export const heftOf = (power: number) =>
  Math.min(
    1,
    Math.max(0, Math.log(power / LIGHTEST) / Math.log(HEAVIEST / LIGHTEST)),
  );

/** La misma medida en diez pasos, para el HTML que no puede llevar estilos propios. */
export const heftClass = (power: number) =>
  `heft heft-${Math.round(heftOf(power) * 10)}`;
