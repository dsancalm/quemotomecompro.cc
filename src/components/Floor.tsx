import { paintBox } from '~/bike/paint';

interface Props {
  /** Se pinta en el suelo: un nombre o un año centrados, o un puesto en la esquina. */
  paint?: string | number | undefined;
}

/** El suelo de una plaza: sus dos líneas y lo que lleva pintado, en perspectiva. */
export default function Floor({ paint }: Props) {
  const text = String(paint ?? '');
  const isRank = typeof paint === 'number';
  const { viewBox, middle } = paintBox(text);
  return (
    <span className="floor" aria-hidden="true">
      <span className="plane">
        {text && (
          <svg
            className="paint"
            viewBox={viewBox}
            preserveAspectRatio={isRank ? 'xMinYMax' : 'xMidYMax'}
            aria-hidden="true"
          >
            <text
              x={isRank ? 8 : middle}
              y="76"
              textAnchor={isRank ? 'start' : 'middle'}
            >
              {text}
            </text>
          </svg>
        )}
      </span>
    </span>
  );
}
