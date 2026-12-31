/**
 * Estatura de quien visita la web, en centímetros. Se pide una vez, se guarda en su navegador y la usan
 * todas las páginas.
 */
import { reachableSeat } from '~/search/rider';

export const MIN_STATURE = 145;
export const MAX_STATURE = 200;
/** La que marcan los mandos mientras no se elige ninguna. */
export const INITIAL_STATURE = 170;

/** Lugar de una estatura en el mando, de 0 a 1. */
export const placeOf = (stature: number) =>
  (stature - MIN_STATURE) / (MAX_STATURE - MIN_STATURE);

/** El navegador puede tener bloqueado el almacenamiento, y entonces no se recuerda. */
export function readStature(): number | undefined {
  try {
    const stature = Number(localStorage.stature);
    return stature >= MIN_STATURE && stature <= MAX_STATURE
      ? stature
      : undefined;
  } catch {
    return undefined;
  }
}

export function saveStature(stature: number) {
  try {
    localStorage.stature = stature;
  } catch {}
  dispatchEvent(new CustomEvent('stature', { detail: stature }));
}

const SOMEONE_ELSE =
  /\b(ella|él|mujer|marido|novi[oa]|pareja|hij[oa]|madre|padre|herman[oa]|amig[oa])\b/i;

/** Estatura que alguien dice de sí mismo en una búsqueda, según cómo la ha entendido el buscador. */
export function toldStature(
  query: string,
  criteria: string[],
): number | undefined {
  const [, height, which] =
    criteria
      .map((one) => /^Estatura de (\d,\d\d) m(, la tuya)?/.exec(one))
      .find(Boolean) ?? [];
  if (!height || (SOMEONE_ELSE.test(query) && !which)) return undefined;
  const stature = Number(height.replace(',', ''));
  return stature >= MIN_STATURE && stature <= MAX_STATURE ? stature : undefined;
}

/** Avisa al cambiar la estatura, en esta pestaña o en otra. Devuelve cómo dejar de escuchar. */
export function onStature(listener: (stature: number) => void): () => void {
  const here = (event: Event) =>
    listener((event as CustomEvent<number>).detail);
  const elsewhere = ({ key }: StorageEvent) => {
    const stature = key === 'stature' && readStature();
    if (stature) listener(stature);
  };
  addEventListener('stature', here);
  addEventListener('storage', elsewhere);
  return () => {
    removeEventListener('stature', here);
    removeEventListener('storage', elsewhere);
  };
}

/** Con menos margen, en milímetros, no se puede asegurar que se llega bien: es una estimación. */
export const ROOM = 15;
/** Margen, en milímetros, en el que se llega con la punta de los pies. */
const TIPTOES = 40;

/** Cómo se llega al suelo con esa estatura desde un asiento, que se mide en milímetros. */
export function reachOf(stature: number, seat: number) {
  const spare = reachableSeat(stature) - seat;
  if (spare >= ROOM) return 'Llegas bien';
  return spare >= -TIPTOES ? 'Llegas justo' : 'Te queda alto';
}

/** «1,70 m». */
export const describeStature = (stature: number) =>
  `${(stature / 100).toFixed(2).replace('.', ',')} m`;
