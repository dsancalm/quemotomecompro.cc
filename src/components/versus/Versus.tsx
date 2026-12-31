import type { ReactNode } from 'react';
import { briefOf } from '~/bike/brief';
import type { IndexedBike } from '~/catalog/schema';
import { unbroken } from '~/catalog/specs';
import type { Comparison } from '~/search/compare';
import { adviceFor } from './advice';
import Brief from './Brief';
import ComparisonTable from './ComparisonTable';
import Wall from './Wall';

interface Props {
  result: Comparison;
  /** Nombres de las motos, que son el título de la página. */
  names: string;
  /** Lo que no se ha podido abrir del enlace. */
  warning: string | undefined;
  baseUrl: string;
  /** Buscador para añadir otra moto, si todavía cabe. */
  picker: ReactNode;
  onRemove: (bike: IndexedBike) => void;
}

export default function Versus({
  result,
  names,
  warning,
  baseUrl,
  picker,
  onRemove,
}: Props) {
  const { bikes, rows, summary, verdict, prose } = result;
  const { own, shared } = adviceFor(verdict, bikes);
  // Las cifras de `prose` son las de la tabla, y `briefOf` cuenta las diferencias.
  const rest = summary.filter((one) => !verdict.includes(one) && one !== prose);
  const isLicence = (one: string) => one.startsWith('Con el ');
  const brief = [...briefOf(bikes), ...rest.filter(isLicence)];
  const notices = rest.filter((one) => !isLicence(one));
  const isAlone = bikes.length < 2;
  return (
    <section className="versus">
      <header className="wrap">
        <h1>{unbroken(names)}</h1>
        {warning && <p className="warning">{warning}</p>}
        {shared.map((one) => (
          <p key={one} className="verdict">
            {unbroken(one)}
          </p>
        ))}
      </header>
      <h2 className="sr-only">Las motos</h2>
      <Wall
        bikes={bikes}
        advice={own}
        baseUrl={baseUrl}
        onRemove={onRemove}
        space={isAlone && picker}
      >
        {!isAlone && picker}
      </Wall>
      {(brief.length > 0 || notices.length > 0) && (
        <Brief title={names} lines={brief} notices={notices} />
      )}
      <ComparisonTable bikes={bikes} rows={rows} />
    </section>
  );
}
