import { fullName, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { formatSpec, type NumericSpec, specLabel } from '~/catalog/specs';
import { withEstimates } from './bikes';
import { interpret } from './interpret';
import { canBeRestricted, licenceFor } from './licence';
import { joinExactName } from './names';
import { type Recommendation, recommend } from './recommend';

/** Datos que se pueden consultar de una moto concreta. */
const ASKED_SPECS: [NumericSpec | 'licence', string][] = [
  [
    'licence',
    '(?:con que )?(?:carnet|permiso)(?: (?:se|necesit[ao]|hace|falta|hay que tener|pide|exige|para|llevar?|conduc(?:e|ir)))*',
  ],
  ['consumptionL100Km', 'consumo|gasta|consume'],
  ['weightKg', 'peso|pesa'],
  ['seatHeightMm', '(?:altura|alto) (?:del? )?(?:asiento|sillin)|asiento'],
  ['powerKw', 'potencia|caballos|cv'],
  ['torqueNm', 'par(?: motor)?'],
  ['priceEur', 'precio|cuesta|vale'],
  ['topSpeedKmh', 'velocidad(?: (?:maxima|punta))?|corre'],
  ['tankL', 'deposito'],
  ['rangeKm', 'autonomia'],
  ['displacementCc', 'cilindrada'],
];
const ABOUT = '(?:(?:de|del|tiene|da|hace|la|el|una?) )*';

/**
 * "Consumo NC750X" y "¿cuánto pesa la Z900?" preguntan por un dato y no buscan una moto que lo
 * cumpla.
 */
export function tellSpec(
  text: string,
  catalog: IndexedBike[],
): Recommendation | undefined {
  for (const [spec, words] of ASKED_SPECS) {
    const [, before, after] =
      new RegExp(
        `^[¿ ]*(?:(?:que|cual es|cuant[oa]s?|ficha tecnica|el|la|de) )*(?:${words}) ${ABOUT}([^,.;|?]+)[ ?]*$|^(?:(?:la|una) )?([^,.;|?]+?) (?:de )?(?:(?:que|cuant[oa]s?) )?(?:${words})(?: (?:tiene|da|hace))?[ ?]*$`,
      ).exec(text) ?? [];
    const name = before ?? after;
    if (
      !name ||
      /\b(?:pero|con|sin|no|que|mas|menos|mejor|encima|debajo)\b/.test(name)
    )
      continue;
    const request = interpret(joinExactName(name, catalog), catalog);
    const { criteria, ignored, named, unsupported } = request;
    if (
      !named ||
      criteria.some(({ isPeriod }) => !isPeriod) ||
      ignored.length ||
      unsupported.length
    )
      continue;
    const found = recommend(request, catalog);
    const [first] = found.candidates;
    if (!first) continue;
    const about = `la ${fullName(first.bike)} (${yearRange(first.bike)})`;
    if (spec === 'licence') {
      const licence = licenceFor(first.bike);
      found.summary.unshift(
        licence
          ? `Carnet mínimo de ${about}: ${licence}.${licence === 'A' && canBeRestricted(first.bike) ? ' Por potencia se podría limitar para llevarla con el A2.' : ''}${licence === 'A1' ? ' También vale el B con tres años de antigüedad.' : ''}`
          : `No se puede calcular el carnet de ${about}. Consúltalo en sus papeles.`,
      );
      return found;
    }
    const value = formatSpec(spec, withEstimates(first.bike).specs);
    found.summary.unshift(
      value
        ? `${specLabel(spec)} de ${about}: ${value}.`
        : `La ficha de ${about} no incluye el dato «${specLabel(spec)}».`,
    );
    return found;
  }
  return undefined;
}
