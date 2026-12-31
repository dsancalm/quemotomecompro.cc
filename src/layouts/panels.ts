/** Lo que se espera antes de abrir, para no hacerlo cuando el ratón solo está de paso. */
const OPEN_MS = 110;
/** Lo que se espera antes de cerrar, para poder salirse un momento. */
const CLOSE_MS = 280;
/** Un clic justo después de abrirse con el ratón no lo cierra: iba a abrirlo. */
const JUST_OPENED_MS = 500;

const isOpen = (panel: HTMLElement) => panel.matches(':popover-open');

/**
 * Menús de la cabecera. El rótulo es un enlace y el botón abre el panel, así que sin este código
 * funcionan igual con un clic. Con el ratón se abren al detenerse encima, y al pasar de uno a otro el
 * panel cambia de alto y de contenido sin cerrarse.
 */
export function openPanels(nav: HTMLElement) {
  const items = [...nav.children].flatMap((item) => {
    const button = item.querySelector<HTMLButtonElement>(':scope > button');
    const panel = button?.popoverTargetElement as HTMLElement | null;
    return button && panel
      ? [{ item: item as HTMLElement, button, panel }]
      : [];
  });
  let waiting = 0;
  let openedAt = 0;

  for (const { item, button, panel } of items) {
    item.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType !== 'mouse') return;
      clearTimeout(waiting);
      if (isOpen(panel)) return;
      waiting = window.setTimeout(() => {
        // `source` conserva el orden del tabulador y a qué botón vuelve el foco.
        panel.showPopover({ source: button });
        openedAt = performance.now();
      }, OPEN_MS);
    });
    item.addEventListener('pointerleave', ({ pointerType }) => {
      if (pointerType !== 'mouse') return;
      clearTimeout(waiting);
      waiting = window.setTimeout(() => {
        // Puede seguir abierto el de otro rótulo, si por este solo se ha pasado de largo.
        const open = items.find((one) => isOpen(one.panel))?.panel;
        // Quien está dentro con el teclado no lo pierde por mover el ratón.
        if (!open?.contains(document.activeElement)) open?.hidePopover();
      }, CLOSE_MS);
    });
    button.addEventListener('click', (event) => {
      if (isOpen(panel) && performance.now() - openedAt < JUST_OPENED_MS)
        event.preventDefault();
    });

    panel.addEventListener('toggle', ({ newState }) =>
      item.toggleAttribute('data-open', newState === 'open'),
    );
    // El que se abre crece o encoge desde el alto del que había, que espera debajo.
    panel.addEventListener('beforetoggle', (event) => {
      if (event.newState !== 'open') return;
      const old = items.find((one) => one.panel !== panel && isOpen(one.panel));
      for (const one of items) one.panel.removeAttribute('data-swap');
      panel.style.setProperty('--from', `${old?.panel.offsetHeight ?? 0}px`);
      if (!old) return;
      panel.dataset.swap = 'in';
      old.panel.dataset.swap = 'out';
      queueMicrotask(() =>
        old.panel.style.setProperty('--to', `${panel.offsetHeight}px`),
      );
    });
  }
}
