import { useState } from 'react';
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

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[^\p{L}\d]/gu, '')
    .toLowerCase();

/** Opciones de un filtro. Se pueden elegir varias a la vez. */
export default function ChoiceFilter({
  name,
  chosen = [],
  counts,
  onChange,
}: Props) {
  const [text, setText] = useState('');
  const [isWhole, setIsWhole] = useState(false);
  const { label, name: nameOf, values } = choiceOf(name);
  // El orden no cambia mientras se ven, para que la opción que se marca no salte de sitio.
  const [first] = useState(counts);
  const known = [...new Set([...Object.keys(counts), ...chosen])];
  const options = values
    ? values.filter((value) => known.includes(value))
    : known.sort((a, b) => (first[b] ?? 0) - (first[a] ?? 0));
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
              <small>{formatNumber(counts[value] ?? 0)}</small>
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
    </>
  );
}
