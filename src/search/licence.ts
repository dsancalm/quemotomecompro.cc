import type { IndexedBike } from '~/catalog/schema';

export const LICENCES = ['AM', 'A1', 'A2', 'A'] as const;
export type Licence = (typeof LICENCES)[number];

/**
 * Carnet mínimo en España. Devuelve `undefined` si falta el dato que lo determina.
 */
export function licenceFor({ specs, fuel }: IndexedBike): Licence | undefined {
  const { displacementCc, powerKw, topSpeedKmh, weightKg, dryWeightKg } = specs;
  if (powerKw !== undefined && powerKw > 35) return 'A';
  const isSmall =
    fuel === 'electric' ||
    (displacementCc !== undefined && displacementCc <= 50);
  if (isSmall && (powerKw === undefined || powerKw <= 4)) {
    if (topSpeedKmh === undefined) return undefined;
    if (topSpeedKmh <= 45) return 'AM';
  }
  if (powerKw === undefined) return undefined;

  // El peso en seco aumenta la relación entre potencia y peso. Permite confirmar que se cumple un
  // límite, pero no que se supera.
  const ratio = powerKw / (weightKg ?? dryWeightKg ?? 0);
  if (weightKg === undefined && ratio > 0.1 && (ratio > 0.2 || powerKw <= 11))
    return undefined;
  if (ratio > 0.2) return 'A';
  if (powerKw > 11 || ratio > 0.1) return 'A2';
  if (fuel === 'electric') return 'A1';
  if (displacementCc === undefined) return undefined;
  return displacementCc <= 125 ? 'A1' : 'A2';
}
