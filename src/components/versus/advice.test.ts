import { expect, it } from 'vitest';
import { indexed } from '~/catalog';
import type { IndexedBike } from '~/catalog/schema';
import { compare } from '~/search/compare';
import { testBikes } from '~/search/testBikes';
import { adviceFor, versionsOf } from './advice';

const popular = indexed
  .toSorted((a, b) => (b.registrations ?? 0) - (a.registrations ?? 0))
  .slice(0, 200);
const NONE = 'Ninguna destaca en los datos que se conocen de todas.';

// Las frases las escribe `compare`. Si cambiara su forma, el consejo dejaría de estar junto a su moto.
it('cada moto recibe su consejo, sean dos, tres o cuatro', () => {
  for (const size of [2, 3, 4])
    for (let start = 0; start + size <= popular.length; start += size) {
      const { bikes, verdict } = compare(popular.slice(start, start + size));
      const { own, shared } = adviceFor(verdict, bikes);
      if (verdict[0] === NONE) expect(shared).toEqual([NONE]);
      else {
        expect(shared).toEqual([]);
        expect(own).not.toContain(undefined);
      }
    }
});

it('la respuesta a una pregunta y las motos desconocidas no se atribuyen a ninguna', () => {
  const answer = 'La que más pesa es la Z900, con 212 kg.';
  const odd = 'Elige la Desconocida si buscas menos peso.';
  expect(adviceFor([answer, odd], popular.slice(0, 2)).shared).toEqual([
    answer,
    odd,
  ]);
});

// Dos fichas del mismo modelo y años solo se distinguen por la cilindrada, también al quitarlas.
it('añade la cilindrada si los años no distinguen a dos motos', () => {
  const [one] = testBikes as [IndexedBike];
  const twin = { ...one, id: 'otra', specs: { displacementCc: 125 } };
  const next = { ...one, id: 'nueva', yearFrom: 2025, yearTo: 2026 };
  expect(versionsOf([one, twin, next])).toEqual([
    '2017–2024, 948 cc',
    '2017–2024, 125 cc',
    '2025–2026',
  ]);
});
