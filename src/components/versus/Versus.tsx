import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { datedName } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import BikeCard from '~/components/BikeCard';
import type { Comparison } from '~/search/compare';
import ComparisonTable from './ComparisonTable';

interface Props {
  result: Comparison;
  baseUrl: string;
  /** Buscador para añadir otra moto, si todavía cabe. */
  picker: ReactNode;
  onRemove: (bike: IndexedBike) => void;
}

export default function Versus({ result, baseUrl, picker, onRemove }: Props) {
  const { bikes, rows, summary, verdict, prose } = result;
  const notices = summary
    .slice(1)
    .filter((one) => one !== verdict && one !== prose);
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
