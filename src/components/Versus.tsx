import { type CSSProperties, useId, useRef, useState } from 'react';
import { versusUrl } from '~/bike/versus';
import { pictureOf } from '~/catalog/drawings';
import { fullName, versionOf } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { park, unpark } from '~/garage';
import { type Comparison, compare, MAX_COMPARED } from '~/search/compare';
import BikeCard from './BikeCard';
import ComparisonTable from './ComparisonTable';

interface Props {
  result: Comparison;
  baseUrl: string;
  catalog: IndexedBike[];
  /** Abre otra comparativa sin recargar la página. */
  onNavigate: (url: string) => void;
}

const OFFERED = 12;

/** Permite encontrar la MT-07 y la V-Strom al escribir «mt07» y «vstrom». */
const squash = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z\d]/g, '');
const describe = (bike: IndexedBike) => `${fullName(bike)}, ${versionOf(bike)}`;

function Adder({
  catalog,
  onAdd,
}: {
  catalog: IndexedBike[];
  onAdd: (bike: IndexedBike) => void;
}) {
  const [text, setText] = useState('');
  const id = useId();
  const words = text.split(/\s+/).map(squash).filter(Boolean);
  // La lista se prepara con la primera letra. Prepararla con cada una bloquearía un móvil lento.
  const names =
    useRef<{ bike: IndexedBike; name: string; parts: string[] }[]>(null);
  if (words.length)
    names.current ??= catalog.map((bike) => {
      const parts = describe(bike)
        .split(/[^\p{L}\d]+/u)
        .map(squash);
      return { bike, name: parts.join(''), parts };
    });
  const offered = words.length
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
        .slice(0, OFFERED)
        .map(({ bike }) => bike)
    : [];

  return (
    <form
      className="adder"
      onSubmit={(event) => {
        event.preventDefault();
        if (offered[0]) onAdd(offered[0]);
      }}
    >
      <label htmlFor={`${id}-input`}>Añadir otra moto</label>
      <input
        id={`${id}-input`}
        list={`${id}-list`}
        autoComplete="off"
        value={text}
        onChange={({ target: { value } }) => {
          setText(value);
          // Al elegir una moto de la lista se escribe su descripción completa.
          const chosen = offered.find((bike) => describe(bike) === value);
          if (chosen) onAdd(chosen);
        }}
      />
      <datalist id={`${id}-list`}>
        {offered.map((bike) => (
          <option key={bike.id} value={describe(bike)} />
        ))}
      </datalist>
      <button type="submit" className="solid">
        Añadir
      </button>
      {/* El aviso está siempre en la página. Si apareciera ya con texto, el lector de pantalla no lo anunciaría. */}
      <p role="status">
        {words.length > 0 &&
          !offered.length &&
          'No hay otra moto con ese nombre. Prueba con la marca y el modelo.'}
      </p>
    </form>
  );
}

export default function Versus({
  result: { bikes, rows, summary },
  baseUrl,
  catalog,
  onNavigate,
}: Props) {
  if (!bikes.length) return null;
  const urlOf = (chosen: IndexedBike[]) =>
    versusUrl(
      baseUrl,
      chosen.map((bike) => ({ id: bike.id, name: fullName(bike) })),
    );
  const [, ...said] = summary;
  // Si la búsqueda incluye una pregunta, como «¿cuál pesa menos?», se contesta en primer lugar.
  const asked = said.find((one) =>
    /^(Para «|(Las dos|Todas) cumplen )/.test(one),
  );
  // Se destaca qué moto elegir o, si no hay una clara, cuál encaja mejor en cada condición. Las
  // condiciones que incumple cada moto se muestran a su lado.
  const [answered] =
    asked?.match(/En conjunto, .+?\.(?= |$)/) ??
    asked?.match(/^(?:(?:Para «|Las dos |Todas ).+?\.(?: |$))+/) ??
    [];
  const verdict =
    answered?.trim() ?? said.find((one) => one.startsWith('Elige '));
  // Las cifras ya figuran en la tabla, pero los datos que faltan o se estiman no.
  const prose = compare(bikes).summary.find(
    (one) => !/^(Comparativa|Elige|Sin datos|La autonomía) /.test(one),
  );
  const notices = said
    .filter((one) => one !== verdict && one !== prose)
    .map((one) =>
      one === asked && verdict ? one.replace(verdict, '').trim() : one,
    );

  const adder = bikes.length < MAX_COMPARED && (
    <Adder
      key={bikes.map(({ id }) => id).join()}
      catalog={catalog.filter((bike) => !bikes.includes(bike))}
      onAdd={(bike) => {
        park(
          { id: bike.id, name: fullName(bike), photo: pictureOf(bike) },
          bikes.map(({ id }) => id),
        );
        onNavigate(urlOf([...bikes, bike]));
      }}
    />
  );

  return (
    <section
      className="versus"
      data-bikes={bikes.length}
      style={{ '--bikes': bikes.length } as CSSProperties}
    >
      <h2 className="sr-only">Las motos</h2>
      <ol aria-label="Motos comparadas" className="cards">
        {bikes.map((bike) => (
          <BikeCard
            key={bike.id}
            bike={bike}
            baseUrl={baseUrl}
            isEager
            isTravelling
            action={
              // Si hay dos motos, quitar una dejaría la comparativa incompleta.
              bikes.length > 2 && (
                <a
                  className="compare"
                  href={urlOf(bikes.filter((one) => one !== bike))}
                  onClick={(event) => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey)
                      return;
                    event.preventDefault();
                    unpark(
                      bike.id,
                      bikes.map(({ id }) => id),
                    );
                    onNavigate(event.currentTarget.href);
                  }}
                >
                  Quitar<span className="sr-only"> {fullName(bike)}</span>
                </a>
              )
            }
          />
        ))}
      </ol>
      {bikes.length > 1 && (
        <div className="judgement">
          {/* El carácter invisible evita que «MT-07» se divida por el guion. */}
          {verdict && (
            <p className="verdict">{verdict.replaceAll('-', '-\u2060')}</p>
          )}
          <div>
            {notices.map((notice) => (
              <p key={notice}>{notice}</p>
            ))}
            {prose && (
              <details>
                <summary>Leer el resumen con todas las cifras</summary>
                <p>{prose}</p>
              </details>
            )}
          </div>
        </div>
      )}
      {/* Cuando solo hay una moto, el primer paso es añadir la segunda. */}
      {bikes.length === 1 && adder}
      <ComparisonTable bikes={bikes} rows={rows} baseUrl={baseUrl} />
      {bikes.length > 1 && adder}
    </section>
  );
}
