import { flushSync } from 'react-dom';

/** Espera a que se vea lo que acaba de cambiar: lo que tarda va después y no retrasa la respuesta al dedo. */
export const painted = () =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

/** Cambia la página de una vez; donde se puede, las fotos viajan a su nuevo sitio. */
export function transition(update: () => void, type?: 'page' | 'order') {
  const paint = () => flushSync(update);
  if (!document.startViewTransition) return paint();
  const view = document.startViewTransition(paint);
  // Si otro cambio se adelanta, se salta el viaje, no el cambio.
  view.ready.catch(() => {});
  if (type) view.types?.add(type);
  return view.updateCallbackDone;
}
