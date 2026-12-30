import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { datedName } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import BikeCard from '~/components/BikeCard';
import { type Comparison, compare } from '~/search/compare';
import ComparisonTable from './ComparisonTable';

interface Props {
  result: Comparison;
  baseUrl: string;
  /** Buscador para añadir otra moto, si todavía cabe. */
  picker: ReactNode;
  onRemove: (bike: IndexedBike) => void;
}

/** Separa del resumen la recomendación, que es lo primero que se quiere leer. */
export function readVerdict({ bikes, summary }: Comparison) {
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
  return { verdict, prose, notices };
}

export default function Versus({ result, baseUrl, picker, onRemove }: Props) {
  const { bikes, rows } = result;
  const { verdict, prose, notices } = readVerdict(result);
  return (
    <section className="versus wrap">
      <h2 className="sr-only">Las motos</h2>
      <ol
        aria-label="Motos comparadas"
        className="cards"
        data-bikes={bikes.length}
      >
        {bikes.map((bike) => (
          <BikeCard
            key={bike.id}
            bike={bike}
            baseUrl={baseUrl}
            isEager
            action={
              <button
                type="button"
                className="compare"
                aria-label={`Quitar ${datedName(bike)}`}
                onClick={() => onRemove(bike)}
              >
                <X aria-hidden="true" />
              </button>
            }
          />
        ))}
        {picker && <li className="space">{picker}</li>}
      </ol>
      {(verdict || prose) && bikes.length > 1 && (
        <div className="judgement on-night">
          {/* El carácter invisible evita que «MT-07» se divida por el guion. */}
          {verdict && (
            <p key={verdict} className="verdict">
              {verdict.replaceAll('-', '-\u2060')}
            </p>
          )}
          {prose && (
            <details>
              <summary>Leer el resumen con todas las cifras</summary>
              <p>{prose}</p>
            </details>
          )}
        </div>
      )}
      {bikes.length > 1 && notices.length > 0 && (
        <div className="notices">
          {notices.map((notice) => (
            <p key={notice}>{notice}</p>
          ))}
        </div>
      )}
      <ComparisonTable bikes={bikes} rows={rows} />
    </section>
  );
}
