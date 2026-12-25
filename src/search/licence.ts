import type { IndexedBike } from '~/catalog/schema';

export type Licence = 'AM' | 'A1' | 'A2' | 'A';

/**
 * Carnet mínimo en España. Devuelve `undefined` si falta el dato que lo decide.
 */
export function licenceFor({ specs, fuel }: IndexedBike): Licence | undefined {
  const { displacementCc, powerKw, topSpeedKmh } = specs;
  const weight = specs.weightKg ?? specs.dryWeightKg;
  const small =
    fuel === 'electric' ||
    (displacementCc !== undefined && displacementCc <= 50);
  if (small && topSpeedKmh !== undefined && topSpeedKmh <= 45) return 'AM';
  if (powerKw === undefined) return undefined;
  if (powerKw > 35) return 'A';
  if (weight === undefined) return undefined;
  const ratio = powerKw / weight;
  if (ratio > 0.2) return 'A';
  if (powerKw > 11 || ratio > 0.1) return 'A2';
  if (fuel === 'electric') return 'A1';
  if (displacementCc === undefined) return undefined;
  return displacementCc <= 125 ? 'A1' : 'A2';
}
