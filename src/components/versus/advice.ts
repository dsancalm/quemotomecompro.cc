import { datedName, fullName, versionOf, yearRange } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { capitalize, formatSpec } from '~/catalog/specs';

/** Formas en las que el resumen nombra a una moto: con los años o los cc si hay otra del mismo modelo. */
const namesOf = (bike: IndexedBike) => [
  `la ${bike.model}`,
  ...[yearRange(bike), formatSpec('displacementCc', bike.specs)].map(
    (version) => `la ${fullName(bike)} de ${version}`,
  ),
];

/** Los años de cada moto, con la cilindrada si hay otra del mismo modelo y de los mismos años. */
export const versionsOf = (bikes: IndexedBike[]) => {
  const names = Map.groupBy(bikes, datedName);
  return bikes.map((bike) =>
    names.get(datedName(bike))?.length === 1
      ? yearRange(bike)
      : versionOf(bike),
  );
};

/**
 * Reparte el veredicto entre las motos, para que cada una diga en su color cuándo elegirla. Las frases
 * que no son de ninguna, como la respuesta a «¿cuál pesa más?», se devuelven aparte.
 */
export function adviceFor(verdict: string[], bikes: IndexedBike[]) {
  const own: (string | undefined)[] = bikes.map(() => undefined);
  const give = (owners: string[], text: string) => {
    const places = owners.map((owner) =>
      bikes.findIndex((bike) => namesOf(bike).includes(owner)),
    );
    if (places.includes(-1)) return false;
    for (const place of places) own[place] = text;
    return true;
  };
  const shared = verdict.filter((sentence) => {
    const [, choices] = /^Elige (.+)\.$/.exec(sentence) ?? [];
    if (choices)
      return !choices.split('; ').every((choice) => {
        const [owners = '', reasons] = choice.split(' si buscas ');
        return give(owners.split(' o '), `Elígela si buscas ${reasons}.`);
      });
    const [, owner, text] =
      /^(La .+?) ((?:es la|está a la par|no destaca) .+)$/.exec(sentence) ?? [];
    return !(
      owner &&
      text &&
      give([owner.replace('La', 'la')], capitalize(text))
    );
  });
  return { own, shared };
}
