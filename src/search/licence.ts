import type { IndexedBike } from '~/catalog/schema';

export const LICENCES = ['AM', 'A1', 'A2', 'A'] as const;
export type Licence = (typeof LICENCES)[number];

const TRIKES =
  /^(can-am-(ryker|spyder|canyon)|gilera-fuoco|harley-davidson-(freewheeler|tri-glide|road-glide-3)|kymco-cv3|peugeot-metropolis|piaggio-mp3|quadro-(quadro|qv)[34]|yamaha-tricity-300)-/;

/**
 * Motos de tres o cuatro ruedas que pueden no estar homologadas como motocicleta. El catálogo no guarda ese dato.
 * La Niken y las Tricity pequeñas no se incluyen, porque se homologan como motocicletas.
 */
export const isTrike = ({ id }: Pick<IndexedBike, 'id'>) => TRIKES.test(id);

export const canBeRestricted = ({ specs }: IndexedBike) =>
  specs.powerKw !== undefined && specs.powerKw > 35 && specs.powerKw <= 70;

/**
 * Carnet mínimo en España. Devuelve `undefined` si falta el dato que lo determina.
 */
export function licenceFor(bike: IndexedBike): Licence | undefined {
  // Los triciclos no se rigen por los límites de las motos.
  if (isTrike(bike)) return undefined;
  const { specs, fuel } = bike;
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
  // La potencia y el peso están redondeados. Las motos que se fabrican para el A2, como la primera
  // KTM 390 Duke, superan el límite por muy poco con esas cifras.
  if (ratio > 0.2 && ratio <= 0.22) return undefined;
  if (ratio > 0.2) return 'A';
  if (powerKw > 11 || ratio > 0.1) return 'A2';
  if (fuel === 'electric') return 'A1';
  if (displacementCc === undefined) return undefined;
  return displacementCc <= 125 ? 'A1' : 'A2';
}

/**
 * Carnet mínimo, como se muestra en la ficha, en el comparador y en las tarjetas. En España, el B con
 * más de tres años permite llevar las motos del A1 (artículo 4.2 del Reglamento General de
 * Conductores).
 */
export function describeLicence(bike: IndexedBike): string | undefined {
  const licence = licenceFor(bike);
  if (licence === 'A1') return 'A1 o B';
  return licence === 'A' && canBeRestricted(bike) ? 'A o A2 limitada' : licence;
}
