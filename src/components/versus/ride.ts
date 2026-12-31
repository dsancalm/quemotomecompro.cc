/** Da un nombre a cada parte de las motos, y el navegador las lleva de un sitio a otro. */
function name(root: HTMLElement, isNamed: boolean) {
  const mark = (element: HTMLElement | null, id: string, part: string) => {
    element?.style.setProperty('view-transition-name', isNamed ? id : '');
    element?.style.setProperty('view-transition-class', isNamed ? part : '');
  };
  for (const lane of root.querySelectorAll<HTMLElement>('.versus .lane')) {
    const id = lane.dataset.bike ?? 'space';
    // La moto y el texto van aparte del fondo, que es lo único que puede estirarse.
    mark(lane, `stage-${id}`, 'stage');
    mark(lane.querySelector('.say'), `say-${id}`, 'say');
    mark(lane.querySelector('.shot img, .drawn'), `bike-${id}`, 'bike');
  }
  mark(root.querySelector('.versus .bar'), 'bar', 'say');
}

/** Último cambio que ha empezado. */
let latest: ViewTransition | undefined;

/**
 * Cambia las motos sin perder el hilo: las que siguen se mueven a su sitio nuevo, la que llega entra
 * por la derecha y la que se va se funde.
 */
export function ride(root: HTMLElement | null, update: () => void) {
  if (
    !root ||
    !document.startViewTransition ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return update();
  name(root, true);
  const transition = document.startViewTransition(() => {
    update();
    name(root, true);
  });
  // Si se pulsa otra vez antes de que termine, se omite. No es un error que deba salir en la consola.
  transition.ready.catch(() => {});
  // El que se omite termina el primero, y no debe quitar los nombres que usa el siguiente.
  latest = transition;
  transition.finished.finally(() => {
    if (latest === transition) name(root, false);
  });
}
