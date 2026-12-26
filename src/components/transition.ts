import { flushSync } from 'react-dom';

/** Cambia la página de una vez; donde se puede, las fotos viajan a su nuevo sitio. */
export function transition(update: () => void, type?: 'page') {
  const paint = () => flushSync(update);
  if (!document.startViewTransition) return paint();
  const view = document.startViewTransition(paint);
  if (type) view.types?.add(type);
  return view.updateCallbackDone;
}
