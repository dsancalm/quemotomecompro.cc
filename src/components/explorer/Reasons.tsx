import { cardFigures, type FigureSpec } from '~/bike/figures';
import type { Recommendation } from '~/search/recommend';

type Props = Recommendation['candidates'][number] & {
  criteria: string[];
  first?: FigureSpec | undefined;
};

/**
 * Motivos por los que encaja la moto, sin repetir las cifras visibles ni los requisitos que cumplen
 * todas.
 */
export default function Reasons({
  bike,
  facts,
  misses,
  criteria,
  first,
}: Props) {
  const figures = cardFigures(bike, first).map(
    ({ value, unit }) => `${value} ${unit}`,
  );
  const shared = criteria.map((one) => one.replace(':', '').toLowerCase());
  const reasons = facts.filter(
    (fact) =>
      !shared.includes(fact.toLowerCase()) &&
      !figures.some((figure) => fact.includes(figure)),
  );
  return (
    <>
      {reasons.length > 0 && (
        <p className="reasons first-letter:uppercase">{reasons.join(', ')}</p>
      )}
      {misses.length > 0 && <p className="misses">{misses.join('; ')}</p>}
    </>
  );
}
