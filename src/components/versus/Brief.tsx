import { useState } from 'react';
import { unbroken } from '~/catalog/specs';

interface Props {
  /** Nombres de las motos, que encabezan lo que se copia. */
  title: string;
  /** El resumen, que es lo que se copia. */
  lines: string[];
  /** Avisos sobre los datos. */
  notices: string[];
}

/** Resumen escrito de la comparativa, que se puede copiar para enviarlo. */
export default function Brief({ title, lines, notices }: Props) {
  const [outcome, setOutcome] = useState<'copied' | 'failed'>();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        [title, ...lines, location.href].join('\n'),
      );
      setOutcome('copied');
      setTimeout(setOutcome, 2500, undefined);
    } catch {
      setOutcome('failed');
    }
  };
  return (
    <div className="brief wrap">
      {lines.length > 0 && (
        <>
          <div className="lead">
            <h2>Resumen</h2>
            <button type="button" className="btn btn-quiet" onClick={copy}>
              {outcome === 'copied' ? 'Copiado' : 'Copiar resumen'}
            </button>
            <p role="status" data-outcome={outcome}>
              {outcome === 'copied' && 'Resumen copiado'}
              {outcome === 'failed' &&
                'No se ha podido copiar. Selecciona el texto y cópialo.'}
            </p>
          </div>
          <div className="lines">
            {lines.map((line) => (
              <p key={line}>{unbroken(line)}</p>
            ))}
          </div>
        </>
      )}
      {notices.length > 0 && (
        <div className="notices">
          {notices.map((notice) => (
            <p key={notice}>{unbroken(notice)}</p>
          ))}
        </div>
      )}
    </div>
  );
}
