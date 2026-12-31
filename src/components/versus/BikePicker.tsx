import { Search } from 'lucide-react';
import { useId, useState } from 'react';
import { miniOf, pictureOf } from '~/catalog/drawings';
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
import { findByName, longName } from '~/find/find';

interface Props {
  label: string;
  baseUrl: string;
  /** Es `undefined` mientras se descarga. */
  catalog: IndexedBike[] | undefined;
  onPick: (bike: IndexedBike) => void;
}

const OFFERED = 50;

/** Busca una moto por su nombre, con su foto y sus años para distinguir las generaciones. */
export default function BikePicker({ label, baseUrl, catalog, onPick }: Props) {
  const [text, setText] = useState('');
  const id = useId();
  const found = catalog ? findByName(text, catalog) : [];
  const offered = found.slice(0, OFFERED);

  return (
    <div className="picker">
      <label htmlFor={id}>{label}</label>
      <Autocomplete
        items={offered}
        filter={null}
        value={text}
        itemToStringValue={longName}
        autoHighlight
        onValueChange={(value, { reason }) => {
          const chosen =
            reason === 'item-press' &&
            offered.find((bike) => longName(bike) === value);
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
        {text.trim() && (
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
                    src={`${baseUrl}${miniOf(pictureOf(bike))}`}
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
