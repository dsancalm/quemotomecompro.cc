import { Search } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { pictureOf } from '~/catalog/drawings';
import { fullName, versionOf } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteStatus,
} from '~/components/reui/autocomplete';

interface Props {
  label: string;
  baseUrl: string;
  /** Es `undefined` mientras se descarga. */
  catalog: IndexedBike[] | undefined;
  onPick: (bike: IndexedBike) => void;
}

const OFFERED = 50;

/** Permite encontrar la MT-07 y la V-Strom al escribir «mt07» y «vstrom». */
const squash = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z\d]/g, '');
const describe = (bike: IndexedBike) => `${fullName(bike)}, ${versionOf(bike)}`;

/** Busca una moto por su nombre, con su foto y sus años para distinguir las generaciones. */
export default function BikePicker({ label, baseUrl, catalog, onPick }: Props) {
  const [text, setText] = useState('');
  const id = useId();
  const words = text.split(/\s+/).map(squash).filter(Boolean);
  // La lista se prepara con la primera letra. Prepararla con cada una bloquearía un móvil lento.
  const names =
    useRef<{ bike: IndexedBike; name: string; parts: string[] }[]>(null);
  if (words.length && catalog)
    names.current ??= catalog.map((bike) => {
      const parts = describe(bike)
        .split(/[^\p{L}\d]+/u)
        .map(squash);
      return { bike, name: parts.join(''), parts };
    });
  const found = words.length
    ? (names.current ?? [])
        .filter(({ name }) => words.every((word) => name.includes(word)))
        .map(({ bike, parts }) => ({
          bike,
          // Las palabras completas tienen prioridad: con «r1», la YZF-R1 aparece antes que la
          // SR125.
          exact: words.filter((word) => parts.includes(word)).length,
        }))
        .sort(
          (a, b) =>
            b.exact - a.exact ||
            (b.bike.registrations ?? 0) - (a.bike.registrations ?? 0),
        )
        .map(({ bike }) => bike)
    : [];
  const offered = found.slice(0, OFFERED);

  return (
    <div className="picker">
      <label htmlFor={id}>{label}</label>
      <Autocomplete
        items={offered}
        filter={null}
        value={text}
        itemToStringValue={describe}
        autoHighlight
        onValueChange={(value, { reason }) => {
          const chosen =
            reason === 'item-press' &&
            offered.find((bike) => describe(bike) === value);
          if (chosen) onPick(chosen);
          setText(chosen ? '' : value);
        }}
      >
        <Search size={18} aria-hidden="true" />
        <AutocompleteInput
          id={id}
          placeholder="Marca y modelo"
          autoComplete="off"
        />
        {words.length > 0 && (
          <AutocompleteContent className="picker-list">
            <AutocompleteEmpty>
              {catalog
                ? 'No hay otra moto con ese nombre.'
                : 'Cargando el catálogo…'}
            </AutocompleteEmpty>
            <AutocompleteList>
              {(bike: IndexedBike) => (
                <AutocompleteItem key={bike.id} value={bike}>
                  <img
                    src={`${baseUrl}${pictureOf(bike)}`}
                    alt=""
                    loading="lazy"
                  />
                  <span>
                    {fullName(bike)} <small>{versionOf(bike)}</small>
                  </span>
                </AutocompleteItem>
              )}
            </AutocompleteList>
            <AutocompleteStatus>
              {found.length > OFFERED &&
                'Hay más motos. Escribe el año o la cilindrada.'}
            </AutocompleteStatus>
          </AutocompleteContent>
        )}
      </Autocomplete>
    </div>
  );
}
