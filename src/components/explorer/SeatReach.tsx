import { useSyncExternalStore } from 'react';
import {
  describeStature,
  MAX_STATURE,
  MIN_STATURE,
  onStature,
  readStature,
  saveStature,
} from '~/bike/stature';
import { formatNumber } from '~/catalog/specs';
import { Checkbox } from '~/components/ui/checkbox';
import type { Limits } from '~/explore/filters';
import { reachableSeat } from '~/search/rider';

const STATURES = Array.from(
  { length: MAX_STATURE - MIN_STATURE + 1 },
  (_, index) => MIN_STATURE + index,
);

/** Estatura guardada en el navegador, que es la misma en toda la web. */
export const useStature = () =>
  useSyncExternalStore(onStature, readStature, () => undefined);

interface Props {
  limits: Limits | undefined;
  onChange: (limits: Limits | undefined) => void;
}

/** Traduce la estatura a la altura del asiento, que casi nadie sabe de memoria. */
export default function SeatReach({ limits, onChange }: Props) {
  const stature = useStature();
  const [min, max] = limits ?? [];
  const limitTo = (seat: number | undefined) =>
    onChange(min === undefined && seat === undefined ? undefined : [min, seat]);
  return (
    <div className="rider">
      <label>
        Mido
        <select
          value={stature ?? ''}
          onChange={({ target }) => {
            const next = Number(target.value);
            saveStature(next);
            limitTo(reachableSeat(next));
          }}
        >
          <option value="" disabled>
            Elige tu estatura
          </option>
          {STATURES.map((height) => (
            <option key={height} value={height}>
              {describeStature(height)}
            </option>
          ))}
        </select>
      </label>
      {stature && (
        // biome-ignore lint/a11y/noLabelWithoutControl: la casilla está dentro.
        <label>
          <Checkbox
            checked={max === reachableSeat(stature)}
            onCheckedChange={(isOn) =>
              limitTo(isOn ? reachableSeat(stature) : undefined)
            }
          />
          <span>
            Solo a las que llegas, hasta {formatNumber(reachableSeat(stature))}{' '}
            mm
          </span>
        </label>
      )}
    </div>
  );
}
