import { Slider } from '@base-ui/react/slider';
import { useEffect, useEffectEvent, useState } from 'react';
import { formatNumber } from '~/catalog/specs';
import {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
} from '~/components/reui/number-field';
import { type Limits, type RangeKey, rangeOf } from '~/explore/filters';

/** Espera entre pulsaciones, para que varias flechas seguidas cuenten como un solo cambio. */
const KEYS_PAUSE = 400;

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
  // Un límite escrito puede quedar fuera del control, que se dibuja entonces en su tope.
  const clip = (value: number) => Math.min(max, Math.max(min, value));
  const from = clip(limits[0] ?? min);
  const to = clip(limits[1] ?? max);
  // Mientras se arrastra solo cambia el control. La lista se calcula al soltar.
  const [drag, setDrag] = useState<number[]>([from, to]);
  useEffect(() => setDrag([from, to]), [from, to]);
  const [low = min, high = max] = drag;
  const [keyed, setKeyed] = useState<Limits>();
  const written = keyed ?? limits;
  const write = (value: number) =>
    name === 'anos' ? String(value) : formatNumber(value);
  const highest = Math.max(1, ...bars);
  const width = (max - min) / bars.length;

  const commit = ([least, most]: Limits) => {
    setKeyed(undefined);
    // Si se escriben al revés, se entiende el intervalo entre los dos.
    const next: Limits =
      least !== undefined && most !== undefined && least > most
        ? [most, least]
        : [least, most];
    onChange(next.some((limit) => limit !== undefined) ? next : undefined);
  };
  /** El lado que no se mueve conserva su límite. El que se lleva hasta el tope se queda sin él. */
  const toLimits = ([nextLow = min, nextHigh = max]: number[]): Limits => [
    nextLow === from ? limits[0] : nextLow === min ? undefined : nextLow,
    nextHigh === to ? limits[1] : nextHigh === max ? undefined : nextHigh,
  ];
  const commitKeyed = useEffectEvent(commit);
  useEffect(() => {
    if (!keyed) return;
    const timer = setTimeout(() => commitKeyed(keyed), KEYS_PAUSE);
    return () => clearTimeout(timer);
  }, [keyed]);

  return (
    <div className="range">
      <Slider.Root
        // Si se cierra el panel durante la pausa, el cambio se aplica igualmente.
        onBlur={() => keyed && commit(keyed)}
        value={drag}
        onValueChange={(value) => setDrag(value as number[])}
        onValueCommitted={(value, { reason }) =>
          (reason === 'keyboard' ? setKeyed : commit)(
            toLimits(value as number[]),
          )
        }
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
            value={written[index] ?? null}
            onValueCommitted={(value, { reason }) =>
              (reason === 'keyboard' ? setKeyed : commit)(
                index
                  ? [written[0], value ?? undefined]
                  : [value ?? undefined, written[1]],
              )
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
                onKeyDown={({ key, currentTarget }) => {
                  // Al salir del campo se aplica el límite y se cierra el teclado del móvil.
                  if (key === 'Enter') currentTarget.blur();
                }}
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
