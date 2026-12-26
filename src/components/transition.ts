import { flushSync } from 'react-dom';

/** Cambia la página de una vez; donde se puede, las fotos viajan a su nuevo sitio. */
export function transition(update: () => void) {
  const paint = () => flushSync(update);
  if (!document.startViewTransition) return paint();
  return document.startViewTransition(paint).updateCallbackDone;
}
