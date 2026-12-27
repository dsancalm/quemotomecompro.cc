import { flushSync } from 'react-dom';

/**
 * Espera a que se vea el último cambio. Las tareas lentas se ejecutan después y no retrasan la
 * respuesta a la pulsación.
 */
export const painted = () =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));

/**
 * Aplica el cambio de una vez. En los navegadores que lo permiten, las fotos se desplazan a su
 * nuevo sitio.
 */
export function transition(update: () => void, type?: 'page' | 'order') {
  const paint = () => flushSync(update);
  if (!document.startViewTransition) return paint();
  const view = document.startViewTransition(paint);
  // Si otro cambio se adelanta, se omite la transición, pero el cambio se aplica.
  view.ready.catch(() => {});
  if (type) view.types?.add(type);
  return view.updateCallbackDone;
}
