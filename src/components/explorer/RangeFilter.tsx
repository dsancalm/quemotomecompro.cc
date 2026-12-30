import { Slider } from '@base-ui/react/slider';
import { useEffect, useState } from 'react';
import { formatNumber } from '~/catalog/specs';
import {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
} from '~/components/reui/number-field';
import { type Limits, type RangeKey, rangeOf } from '~/explore/filters';

interface Props {
  name: RangeKey;
  limits?: Limits | undefined;
  /** Número de motos en cada tramo. */
  bars: number[];
  onChange: (limits: Limits | undefined) => void;
}

/** Mínimo y máximo de un dato, con el reparto de las motos dibujado encima. */
export default function RangeFilter({
  name,
  limits = [undefined, undefined],
  bars,
  onChange,
}: Props) {
  const { label, unit, min, max, step, note } = rangeOf(name);
  const [from = min, to = max] = limits;
  // Mientras se arrastra solo cambia el control. La lista se calcula al soltar.
  const [drag, setDrag] = useState<number[]>([from, to]);
  useEffect(() => setDrag([from, to]), [from, to]);
  const [low = min, high = max] = drag;
  const write = (value: number) =>
    name === 'anos' ? String(value) : formatNumber(value);
  const highest = Math.max(1, ...bars);
  const width = (max - min) / bars.length;

  const commit = (typedLow: number | null, typedHigh: number | null) => {
    // Si se escriben al revés, se entiende el intervalo entre los dos.
    const isSwapped =
      typedLow !== null && typedHigh !== null && typedLow > typedHigh;
    const nextLow = isSwapped ? typedHigh : typedLow;
    const nextHigh = isSwapped ? typedLow : typedHigh;
    const next: Limits = [
      nextLow === null || nextLow <= min ? undefined : nextLow,
      nextHigh === null || nextHigh >= max ? undefined : nextHigh,
    ];
    onChange(next.some((limit) => limit !== undefined) ? next : undefined);
  };

  return (
    <div className="range">
      <Slider.Root
        value={drag}
        onValueChange={(value) => setDrag(value as number[])}
        onValueCommitted={(value) => {
          const [nextLow = min, nextHigh = max] = value as number[];
          commit(nextLow, nextHigh);
        }}
        min={min}
        max={max}
        step={step}
        thumbCollisionBehavior="none"
        thumbAlignment="edge"
      >
        <svg
          viewBox={`0 0 ${bars.length} 1`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {bars.map((count, index) => {
            const start = min + index * width;
            const isIn = start + width > low && start < high;
            // La raíz deja ver los tramos con pocas motos.
            const height = count && Math.max(0.05, Math.sqrt(count / highest));
            return (
              <rect
                key={start}
                x={index + 0.1}
                y={1 - height}
                width={0.8}
                height={height}
                className={isIn ? 'in' : undefined}
              />
            );
          })}
        </svg>
        <Slider.Control className="slide">
          <Slider.Track className="track">
            <Slider.Indicator className="filled" />
            {[0, 1].map((index) => (
              <Slider.Thumb
                key={index}
                index={index}
                className="thumb"
                getAriaLabel={() => `${label}, ${index ? 'máximo' : 'mínimo'}`}
                getAriaValueText={(_, value) => `${write(value)} ${unit}`}
              />
            ))}
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <div className="limits">
        {(['Desde', 'Hasta'] as const).map((side, index) => (
          <NumberField
            key={side}
            value={limits[index] ?? null}
            onValueCommitted={(value) =>
              index ? commit(from, value) : commit(value, to)
            }
            min={0}
            step={step}
            locale="es-ES"
            format={{ useGrouping: name !== 'anos', maximumFractionDigits: 1 }}
          >
            <NumberFieldGroup className="limit">
              <span aria-hidden="true">{side}</span>
              <NumberFieldInput
                aria-label={`${label}: ${side.toLowerCase()}`}
                aria-roledescription={undefined}
                placeholder={write(index ? max : min)}
              />
              {unit && <span aria-hidden="true">{unit}</span>}
            </NumberFieldGroup>
          </NumberField>
        ))}
      </div>
      {note && <p>{note}</p>}
    </div>
  );
}
