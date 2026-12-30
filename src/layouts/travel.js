// La moto pulsada y la de su ficha comparten nombre, y el navegador la lleva de una página a otra.
const isSheet = (url) => /\/motos\/[^/]+\/$/.test(new URL(url).pathname);

function lend(url, transition) {
  if (!isSheet(url)) return;
  // La misma moto puede aparecer varias veces. Se elige la que está a la vista.
  const photo = [...document.querySelectorAll('.card')]
    .filter((card) => card.querySelector('h3 a')?.href === url)
    .map((card) => card.querySelector('.shot img'))
    .find((img) => {
      const { top, bottom } = img?.getBoundingClientRect() ?? {};
      return bottom > 0 && top < innerHeight;
    });
  if (!photo) return;
  // Si la foto no está pintada en el primer cuadro, viajaría un hueco vacío.
  photo.loading = 'eager';
  photo.decoding = 'sync';
  photo.style.viewTransitionName = 'bike';
  transition.finished.finally(() => {
    photo.style.viewTransitionName = '';
  });
}

addEventListener('pageswap', ({ viewTransition, activation }) => {
  if (!viewTransition || !activation?.entry) return;
  // Omitir la transición no es un error que deba aparecer en la consola.
  viewTransition.ready.catch(() => {});
  lend(activation.entry.url, viewTransition);
});
addEventListener('pagereveal', ({ viewTransition }) => {
  if (!viewTransition) return;
  viewTransition.ready.catch(() => {});
  const from = window.navigation?.activation?.from?.url;
  if (from) lend(from, viewTransition);
});
// Los eventos de cada foto no se propagan, por lo que se escuchan en la fase de captura. La sombra
// espera a que la moto se vea, y si la foto falta no aparece el icono de imagen rota.
for (const type of ['load', 'error'])
  document.addEventListener(
    type,
    ({ target }) => {
      const shot = target.closest?.('.shot');
      if (!shot || target.tagName !== 'IMG') return;
      if (type === 'error') shot.hidden = true;
      shot.setAttribute('data-loaded', '');
    },
    true,
  );
// Se ejecuta antes de pintar. De lo contrario, la barra de comparar aparecería tarde.
try {
  document.documentElement.toggleAttribute(
    'data-parked',
    JSON.parse(localStorage.garage).length > 0,
  );
} catch {}
