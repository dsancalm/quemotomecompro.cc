// La moto pulsada y la de la ficha comparten nombre: el navegador la lleva de una página a otra.
const card = 'li:has(.shot)';
let pressed = null;
addEventListener('click', ({ target }) => {
  pressed = target.closest?.('a');
});
// Mientras las fotos viajan, la animación tapa la página y se queda el toque: se salta, y llega a lo que había debajo.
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
// De la moto y del color que tiene detrás.
const named = (tile) => [
  [tile, 'field'],
  [tile.querySelector('.shot'), 'bike'],
];
// La caja de la moto, justo de su tamaño: las de dos páginas tienen huecos distintos y se verían dos motos.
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
  // La misma moto puede estar varias veces: la que se pulsó o, al volver, la que se ve.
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
  // Solo las fichas tienen la moto en grande.
  if (!link || !url.includes('/motos/')) return;
  const own = document.querySelector('.scene .tile');
  const place = link.closest(card);
  hug(place.querySelector('.shot'), transition);
  // Si no está pintada en el primer cuadro, viaja el color vacío.
  Object.assign(place.querySelector('.shot img'), {
    loading: 'eager',
    decoding: 'sync',
  });
  const before = [
    // Las demás de la lista se quedan en su página: con nombre propio, flotarían sobre la nueva.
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
// El aviso de cada foto no sube por la página ni llega a la ventana: solo se oye al bajar por el documento.
document.addEventListener(
  'load',
  ({ target }) => {
    const shot = target.closest?.('.shot');
    const show = () => shot.setAttribute('data-loaded', '');
    // Cargada no es pintada: se descodifica ya, antes de que asome, y la sombra espera a que lo esté.
    // La sombra, que es un SVG, también avisa.
    if (shot && target.decode) target.decode().then(show, show);
  },
  true,
);
// Sin ella, el navegador dibuja su icono de imagen rota. Como ya no va a llegar, las demás no la esperan.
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
// Al volver, la moto necesita su sitio en la lista: se espera a leer la página entera antes de pintar.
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
  // Saltarse el viaje no es un error que deba salir en la consola.
  viewTransition.ready.catch(() => {});
  hug(document.querySelector('.scene .shot'), viewTransition);
  if (activation?.entry) pair(activation.entry.url, viewTransition);
});
addEventListener('pagereveal', ({ viewTransition }) => {
  const { from, navigationType } = window.navigation?.activation ?? {};
  if (!viewTransition) return;
  viewTransition.ready.catch(() => {});
  // Con la moto viajando de una página a otra, las de la portada no vuelven a entrar.
  document.documentElement.dataset.toured = '';
  // Al volver, los resultados tardan un momento: no hay adónde llevar la moto.
  if (
    navigationType === 'traverse' &&
    document.querySelector('[data-searching] .reply:empty')
  )
    viewTransition.skipTransition();
  const own = document.querySelector('.scene .shot');
  // En una ficha, la foto que llega es la grande, que ya tiene el nombre.
  if (own) hug(own, viewTransition);
  else if (from) pair(from.url, viewTransition);
});
// Antes de pintar: si no, la barra aparecería tarde en cada página.
try {
  document.documentElement.toggleAttribute(
    'data-parked',
    JSON.parse(localStorage.garage).length > 0,
  );
} catch {}
