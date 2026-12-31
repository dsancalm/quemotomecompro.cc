import { Slider } from '@base-ui/react/slider';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  NumberField,
  NumberFieldGroup,
  NumberFieldInput,
} from '~/components/reui/number-field';
import {
  inOrder,
  type Limits,
  type RangeKey,
  rangeOf,
  writeLimit,
} from '~/explore/filters';

/** Espera entre pulsaciones, para que varias flechas seguidas cuenten como un solo cambio. */
const KEYS_PAUSE = 400;

const isPressed = () => document.querySelector(':active') !== null;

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
  // Lo que se está escribiendo no es un límite hasta que se sale del campo.
  const typed = useRef<Limits>(undefined);
  const written = keyed ?? limits;
  // Si el dato no llega al millar, un punto no puede separar los miles: «4.5» es «4,5».
  const isDotDecimal = max < 1000;
  const highest = Math.max(1, ...bars);
  const width = (max - min) / bars.length;

  const commit = (next: Limits) => {
    setKeyed(undefined);
    typed.current = undefined;
    const ordered = inOrder(next);
    // Escribir algo y borrarlo no es un cambio. La lista volvería al principio.
    if (String(ordered) !== String(limits))
      onChange(
        ordered.some((limit) => limit !== undefined) ? ordered : undefined,
      );
  };
  /** El lado que no se mueve conserva su límite. El que se lleva hasta el tope se queda sin él. */
  const toLimits = ([nextLow = min, nextHigh = max]: number[]): Limits => {
    const [lower, upper] = typed.current ?? limits;
    return [
      nextLow === from ? lower : nextLow === min ? undefined : nextLow,
      nextHigh === to ? upper : nextHigh === max ? undefined : nextHigh,
    ];
  };
  const commitKeyed = useEffectEvent(commit);
  useEffect(() => {
    if (!keyed) return;
    // Al aplicar un límite se mueve la lista de filtros. Si se hiciera con el botón del ratón
    // pulsado, el clic caería en otro sitio, por lo que se espera a que se suelte.
    const release = () => {
      clearInterval(timer);
      commitKeyed(keyed);
    };
    const timer = setInterval(() => isPressed() || release(), KEYS_PAUSE);
    addEventListener('mouseup', release);
    return () => {
      clearInterval(timer);
      removeEventListener('mouseup', release);
    };
  }, [keyed]);

  // Al cerrar el panel con Atrás o con Escape, el campo desaparece sin llegar a perder el foco.
  const commitPending = useEffectEvent(() => {
    const pending = typed.current ?? keyed;
    if (pending) commit(pending);
  });
  useEffect(() => () => commitPending(), []);

  /** Los dos límites, con el de un lado cambiado. */
  const replace = (index: number, value: number | null): Limits =>
    index ? [written[0], value ?? undefined] : [value ?? undefined, written[1]];

  return (
    <div className="range" data-limited={written.some(Boolean) || undefined}>
      <Slider.Root
        onBlur={() => keyed && !isPressed() && commit(keyed)}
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
        thumbCollisionBehavior="swap"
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
                // Cuando los dos están casi juntos, queda encima el que tiene más recorrido.
                className={`thumb ${!index && low + high > min + max ? 'z-1' : ''}`}
                getAriaLabel={() => `${label}, ${index ? 'máximo' : 'mínimo'}`}
                getAriaValueText={(_, value) =>
                  `${writeLimit(name, value)} ${unit}`
                }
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
            onValueChange={(value) => {
              typed.current = replace(index, value);
            }}
            onValueCommitted={(value, { reason }) =>
              (reason === 'keyboard' || isPressed() ? setKeyed : commit)(
                replace(index, value),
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
                placeholder={writeLimit(name, index ? max : min)}
                onChange={({ currentTarget }) => {
                  if (!isDotDecimal) return;
                  const caret = currentTarget.selectionStart;
                  currentTarget.value = currentTarget.value.replace('.', ',');
                  currentTarget.setSelectionRange(caret, caret);
                }}
                onPaste={(event) => {
                  // El navegador pega el texto tal cual y `onChange` cambia el punto.
                  if (
                    isDotDecimal &&
                    event.clipboardData.getData('text').includes('.')
                  )
                    event.preventBaseUIHandler();
                }}
                onKeyDown={(event) => {
                  const { key, currentTarget } = event;
                  // Con el campo vacío, las flechas empezarían en 0, y con Inicio se pondría un 0.
                  if (
                    key === 'Home' ||
                    (!currentTarget.value && key.startsWith('Arrow'))
                  )
                    event.preventBaseUIHandler();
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
