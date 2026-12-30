import { useState } from 'react';
import { plain } from '~/catalog/names';
import { formatNumber } from '~/catalog/specs';
import { Checkbox } from '~/components/ui/checkbox';
import { type ChoiceKey, choiceOf } from '~/explore/filters';

/** Con más opciones, primero se muestran unas pocas y se puede buscar entre todas. */
const SHORT = 12;
const SHOWN = 8;

interface Props {
  name: ChoiceKey;
  chosen?: string[] | undefined;
  /** Motos que quedarían al elegir cada opción. */
  counts: Record<string, number>;
  onChange: (values: string[] | undefined) => void;
}

/** Opciones de un filtro. Se pueden elegir varias a la vez. */
export default function ChoiceFilter({
  name,
  chosen = [],
  counts,
  onChange,
}: Props) {
  const [text, setText] = useState('');
  const [isWhole, setIsWhole] = useState(false);
  const { label, name: nameOf, values, note } = choiceOf(name);
  // Sin `hasOwn`, `?tipo=constructor` daría por recuento una función.
  const countOf = (of: Record<string, number>, value: string) =>
    Object.hasOwn(of, value) ? (of[value] as number) : 0;
  // El orden no cambia mientras se ven, para que la opción que se marca no salte de sitio.
  const [first] = useState(counts);
  const known = [...new Set([...Object.keys(counts), ...chosen])];
  const options = values
    ? values.filter((value) => known.includes(value))
    : known.sort((a, b) => countOf(first, b) - countOf(first, a));
  const isLong = options.length > SHORT || Boolean(text) || isWhole;
  const asked = plain(text);
  const shown =
    !isLong || isWhole || asked
      ? options.filter((value) => plain(nameOf(value)).includes(asked))
      : options.filter(
          (value, index) => index < SHOWN || chosen.includes(value),
        );

  return (
    <>
      {isLong && (
        <input
          type="search"
          className="seek-option"
          aria-label={`Buscar en ${label.toLowerCase()}`}
          placeholder={`Buscar entre ${options.length}`}
          value={text}
          onChange={({ target }) => setText(target.value)}
        />
      )}
      <ul className="options">
        {shown.map((value) => (
          <li key={value}>
            {/* biome-ignore lint/a11y/noLabelWithoutControl: la casilla está dentro. */}
            <label>
              <Checkbox
                checked={chosen.includes(value)}
                onCheckedChange={(isChecked) => {
                  const next = isChecked
                    ? [...chosen, value]
                    : chosen.filter((one) => one !== value);
                  onChange(next.length ? next : undefined);
                }}
              />
              <span>{nameOf(value)}</span>
              <small>{formatNumber(countOf(counts, value))}</small>
            </label>
          </li>
        ))}
      </ul>
      {asked && !shown.length && <p>No hay ninguna con ese nombre.</p>}
      {isLong && !isWhole && !asked && (
        <button type="button" className="link" onClick={() => setIsWhole(true)}>
          Ver las {options.length}
        </button>
      )}
      {note && <p>{note}</p>}
    </>
  );
}
