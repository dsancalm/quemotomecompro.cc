// La moto pulsada y la de la ficha comparten nombre, y el navegador la desplaza de una página a
// otra.
const card = 'li:has(.shot)';
let pressed = null;
addEventListener('click', ({ target }) => {
  pressed = target.closest?.('a');
});
// Mientras las fotos se desplazan, la animación cubre la página y recibe la pulsación. En ese caso
// se omite la animación y la pulsación se envía al elemento que había debajo.
addEventListener(
  'click',
  async ({ target, clientX, clientY, ctrlKey, metaKey, shiftKey }) => {
    const travel = document.activeViewTransition;
    if (
      !travel ||
      target !== document.documentElement ||
      ctrlKey ||
      metaKey ||
      shiftKey
    )
      return;
    travel.skipTransition();
    await travel.finished;
    document
      .elementFromPoint(clientX, clientY)
      ?.closest('a, button, label, summary, textarea, input')
      ?.click();
  },
);
// Nombres de la moto y del color que tiene detrás.
const named = (tile) => [
  [tile, 'field'],
  [tile.querySelector('.shot'), 'bike'],
];
// Ajusta la caja al tamaño exacto de la moto. Los huecos de las dos páginas son distintos y, sin el
// ajuste, se verían dos motos.
function hug(shot, transition) {
  const drawn = shot?.querySelector('.shadow-cast')?.viewBox.baseVal;
  if (!drawn) return;
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight, style } = shot;
  const scale = Math.min(
    offsetWidth / drawn.width,
    offsetHeight / drawn.height,
  );
  const width = drawn.width * scale;
  const height = drawn.height * scale;
  style.inset = 'auto';
  style.left = `${offsetLeft + (offsetWidth - width) / 2}px`;
  style.top = `${offsetTop + offsetHeight - height}px`;
  style.width = `${width}px`;
  style.height = `${height}px`;
  transition.finished.finally(() => {
    for (const part of ['inset', 'width', 'height']) style.removeProperty(part);
  });
}
function pair(url, transition) {
  const links = [...document.querySelectorAll('main a')].filter(
    (a) => a.href === url && a.closest(card),
  );
  // La misma moto puede aparecer varias veces. Se elige la que se pulsó o, al volver, la que está
  // visible.
  const link = links.includes(pressed)
    ? pressed
    : links.find((a) => {
        const { top, bottom, left, right } = a
          .closest(card)
          .getBoundingClientRect();
        return (
          bottom > 0 && top < innerHeight && right > 0 && left < innerWidth
        );
      });
  // Solo las fichas muestran la moto en grande.
  if (!link || !url.includes('/motos/')) return;
  const own = document.querySelector('.scene .tile');
  const place = link.closest(card);
  hug(place.querySelector('.shot'), transition);
  // Si la foto no está pintada en el primer cuadro, se desplaza el color vacío.
  Object.assign(place.querySelector('.shot img'), {
    loading: 'eager',
    decoding: 'sync',
  });
  const before = [
    // Las demás motos de la lista permanecen en su página. Con un nombre propio, flotarían sobre la
    // nueva.
    ...[...document.querySelectorAll('.shot')]
      .filter((shot) => shot.style.viewTransitionName && !place.contains(shot))
      .map((shot) => [shot, 'none']),
    ...(own ? named(own).map(([part]) => [part, 'none']) : []),
    ...named(place.querySelector('.tile')),
  ].map(([part, name]) => {
    const { viewTransitionName } = part.style;
    part.style.viewTransitionName = name;
    return [part, viewTransitionName];
  });
  transition.finished.finally(() => {
    for (const [part, name] of before) part.style.viewTransitionName = name;
  });
}
// El evento de carga de cada foto no se propaga hasta la ventana, por lo que se escucha en la fase
// de captura del documento.
document.addEventListener(
  'load',
  ({ target }) => {
    const shot = target.closest?.('.shot');
    const show = () => shot.setAttribute('data-loaded', '');
    // Una foto cargada puede no estar pintada. Se descodifica antes de que se vea, y la sombra
    // espera a que termine.
    // La sombra, que es un SVG, también genera este evento.
    if (shot && target.decode) target.decode().then(show, show);
  },
  true,
);
// Si la foto falta, el navegador muestra su icono de imagen rota. Como ya no va a llegar, las demás
// no la esperan.
document.addEventListener(
  'error',
  ({ target }) => {
    const shot = target.closest?.('.shot');
    if (!shot) return;
    shot.hidden = true;
    shot.setAttribute('data-loaded', '');
  },
  true,
);
// Al volver, la moto necesita su sitio en la lista, por lo que se espera a leer la página completa
// antes de pintar.
if (window.navigation?.activation?.navigationType === 'traverse')
  document.head.append(
    Object.assign(document.createElement('link'), {
      rel: 'expect',
      href: '#pie',
      blocking: 'render',
    }),
  );
addEventListener('pageswap', ({ viewTransition, activation }) => {
  if (!viewTransition) return;
  // Omitir la transición no es un error que deba aparecer en la consola.
  viewTransition.ready.catch(() => {});
  hug(document.querySelector('.scene .shot'), viewTransition);
  if (activation?.entry) pair(activation.entry.url, viewTransition);
});
addEventListener('pagereveal', ({ viewTransition }) => {
  const { from, navigationType } = window.navigation?.activation ?? {};
  if (!viewTransition) return;
  viewTransition.ready.catch(() => {});
  // Durante la transición entre páginas, las motos de la portada no repiten su entrada.
  document.documentElement.dataset.toured = '';
  // Al volver, los resultados tardan un momento y la moto no tiene todavía un destino.
  if (
    navigationType === 'traverse' &&
    document.querySelector('[data-searching] .reply:empty')
  )
    viewTransition.skipTransition();
  const own = document.querySelector('.scene .shot');
  // En una ficha, la foto de destino es la grande, que ya tiene el nombre.
  if (own) hug(own, viewTransition);
  else if (from) pair(from.url, viewTransition);
});
// Se ejecuta antes de pintar. De lo contrario, la barra aparecería tarde en cada página.
try {
  document.documentElement.toggleAttribute(
    'data-parked',
    JSON.parse(localStorage.garage).length > 0,
  );
} catch {}
