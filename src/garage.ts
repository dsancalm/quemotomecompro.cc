import { MAX_COMPARED, versusUrl } from './bike/versus';
import { miniOf } from './catalog/drawings';

/** Una moto elegida para comparar. Se guarda en el navegador y se conserva al cambiar de página. */
interface Parked {
  id: string;
  name: string;
  /** Ruta de su foto o de la silueta de su tipo. */
  photo?: string | undefined;
}

const KEY = 'garage';
const NOTICE_MS = 10_000;
const FLIGHT_MS = 380;
/** Sin permiso para guardar, la selección se conserva solo mientras la página está abierta. */
let unsaved: Parked[] | undefined;

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = () =>
  document.querySelectorAll<HTMLButtonElement>('[data-compare]');

function read(): Parked[] {
  // Con el almacén lleno se puede leer, pero el contenido guardado ya no es el último.
  if (unsaved) return unsaved;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!Array.isArray(saved)) return [];
    return saved
      .filter(
        (one) =>
          typeof one?.id === 'string' &&
          one.name &&
          typeof one.name === 'string' &&
          typeof (one.photo ?? '') === 'string',
      )
      .slice(0, MAX_COMPARED);
  } catch {
    return [];
  }
}

function write(parked: Parked[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(parked));
    unsaved = undefined;
  } catch {
    unsaved = parked;
  }
}

/** Motos de la barra. El comparador empieza con ellas si la dirección no indica otras. */
export const parkedIds = () => read().map(({ id }) => id);

/**
 * La barra pasa a tener las motos de la comparativa. Solo se deja como está si contiene alguna que
 * no se estaba comparando, porque se perdería.
 */
export function follow(compared: string[], next: Parked[]) {
  if (!read().every(({ id }) => compared.includes(id))) return;
  write(next);
  dispatchEvent(new Event('storage'));
}

/**
 * Marca los botones de las motos que ya están en la barra. Se debe llamar cuando aparecen botones
 * nuevos.
 */
export function markButtons(parked = read()) {
  for (const button of buttons()) {
    const isAdded = parked.some(({ id }) => id === button.dataset.compare);
    button.toggleAttribute('data-added', isAdded);
    // El botón ancho no lo lleva, porque lo dice con su texto.
    if (button.hasAttribute('aria-pressed'))
      button.ariaPressed = String(isAdded);
  }
}

/** Anima la moto desde su posición hasta su hueco en la barra. */
function fly(from: HTMLImageElement, to: Element) {
  const photo = to.querySelector('img');
  const start = from.getBoundingClientRect();
  const end = (photo ?? to).getBoundingClientRect();
  // Al añadir la primera moto, la barra todavía está subiendo.
  const tray = to.closest('.tray');
  // En el móvil se apoya en el menú inferior, no en el borde de la pantalla.
  const rising = tray
    ? tray.getBoundingClientRect().bottom +
      Number.parseFloat(getComputedStyle(tray).bottom) -
      innerHeight
    : 0;
  // El hueco permanece vacío hasta que llega la moto.
  const parked = photo?.animate({ opacity: [0, 0] }, { duration: FLIGHT_MS });
  // La moto no ocupa toda su caja, por lo que se compara la parte visible en cada sitio.
  const visible = ({ width, height }: DOMRect) =>
    Math.min(width / from.naturalWidth, height / from.naturalHeight);
  const scale = visible(end) / visible(start);
  const ghost = from.cloneNode() as HTMLImageElement;
  ghost.alt = '';
  // La moto no puede verse en dos sitios a la vez. La original reaparece cuando la copia ha
  // llegado.
  from
    .closest('.shot')
    ?.animate({ opacity: [0, 0, 1], offset: [0, 0.72, 1] }, FLIGHT_MS + 160);
  ghost.className = 'ghost';
  Object.assign(ghost.style, {
    left: `${start.left}px`,
    top: `${start.top}px`,
    width: `${start.width}px`,
    height: `${start.height}px`,
    opacity: getComputedStyle(from).opacity,
  });
  document.body.append(ghost);
  const x = end.left + (end.width - start.width * scale) / 2 - start.left;
  const y = end.bottom - start.height * scale - rising - start.top;
  ghost
    .animate(
      [
        { transform: 'none', easing: 'ease-out' },
        {
          transform: 'translate(0, -28px) scale(1.04)',
          offset: 0.25,
          easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
        },
        {
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
        },
      ],
      FLIGHT_MS,
    )
    .finished.finally(() => {
      ghost.remove();
      parked?.cancel();
    });
}

/** Inicia la barra de `Base.astro` y los botones «Comparar» de la página. */
export function openGarage(tray: HTMLElement) {
  const base = tray.dataset.base ?? '/';
  const spaces = [...tray.querySelectorAll('li')];
  const go = tray.querySelector<HTMLAnchorElement>('a');
  const voice = document.querySelector('.notice');
  let hiding = 0;
  if (!go || !voice) return;

  function draw(parked = read()) {
    spaces.forEach((space, index) => {
      const bike = parked[index];
      if (!bike) {
        space.replaceChildren();
        return;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.remove = bike.id;
      button.ariaLabel = `Quitar ${bike.name}`;
      button.dataset.name = bike.name;
      if (bike.photo) {
        const photo = new Image();
        photo.onerror = () => photo.replaceWith(bike.name);
        photo.src = `${base}${miniOf(bike.photo)}`;
        photo.alt = '';
        button.append(photo);
      } else button.append(bike.name);
      button.insertAdjacentHTML(
        'beforeend',
        '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" /></svg>',
      );
      space.replaceChildren(button);
    });
    const isReady = parked.length > 1;
    // El catálogo se solicita ya, porque la comparativa lo va a necesitar.
    if (isReady && tray.dataset.catalog)
      fetch(tray.dataset.catalog, { priority: 'low' }).catch(() => {});
    go?.toggleAttribute('data-waiting', !isReady);
    if (go) {
      go.textContent = isReady ? `Comparar ${parked.length}` : 'Elegir otra';
      go.href = isReady ? versusUrl(base, parked) : `${base}comparar/`;
    }
    document.documentElement.toggleAttribute('data-parked', parked.length > 0);
    for (const count of document.querySelectorAll('[data-parked-count]'))
      count.textContent = parked.length ? String(parked.length) : '';
    markButtons(parked);
  }

  /**
   * Anuncia el mensaje. Si la barra no permite deducirlo, se muestra además durante unos segundos.
   */
  function say(text: string, isShown = false) {
    if (!voice) return;
    voice.textContent = text;
    voice.toggleAttribute('data-shown', isShown);
    clearTimeout(hiding);
    // El aviso se vacía. Si quedara oculto con «Deshacer» dentro, el tabulador se detendría en él.
    if (isShown) hiding = window.setTimeout(hush, NOTICE_MS);
  }

  /**
   * Mientras el foco del teclado está en «Deshacer», el aviso se mantiene para que se pueda pulsar.
   */
  function hush() {
    if (voice?.querySelector(':focus-visible')) {
      hiding = window.setTimeout(hush, NOTICE_MS);
      return;
    }
    const isFocused = voice?.contains(document.activeElement);
    say('');
    if (isFocused) leave();
  }

  function toggle(button: HTMLButtonElement) {
    const { compare: id = '', name = '', photo } = button.dataset;
    const parked = read();
    if (parked.some((bike) => bike.id === id)) return remove(id);
    if (parked.length === spaces.length) {
      say(
        `Se pueden comparar hasta ${spaces.length} motos. Quita una para añadir la ${name}.`,
        true,
      );
      if (!isCalm())
        tray.animate(
          { translate: ['0', '-6px', '6px', '0'] },
          { duration: 240 },
        );
      return;
    }
    const next = [...parked, { id, name, photo }];
    write(next);
    draw(next);
    if (!parked.length) slide('up');
    say(
      `Se ha añadido la ${name}. Motos para comparar: ${next.length} de ${spaces.length}`,
    );
    const shot = button
      .closest('.card, .top')
      ?.querySelector<HTMLImageElement>('.shot img');
    const space = spaces[parked.length];
    if (shot?.naturalWidth && space && !isCalm()) fly(shot, space);
  }

  /** La barra sube al añadir la primera moto y baja al quitar la última. */
  function slide(way: 'up' | 'down') {
    if (isCalm()) return;
    // El aviso está apoyado en la barra y se mueve con ella.
    const [moving] = [tray, voice].map((bar) =>
      bar?.animate(
        { translate: [`0 ${tray.offsetHeight}px`, '0'] },
        {
          duration: way === 'up' ? 250 : 150,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          direction: way === 'up' ? 'normal' : 'reverse',
        },
      ),
    );
    return moving?.finished;
  }

  function empty() {
    write([]);
    markButtons([]);
    // Mientras la barra baja se puede añadir otra moto, por lo que al terminar se dibuja el
    // contenido actual.
    const isDown = slide('down');
    if (isDown) isDown.then(() => draw());
    else draw();
  }

  function remove(id: string) {
    const parked = read();
    const gone = parked.find((bike) => bike.id === id);
    // Mientras la barra baja, la última moto sigue visible y se puede volver a pulsar.
    if (!gone) return;
    const next = parked.filter((bike) => bike !== gone);
    if (next.length) {
      write(next);
      draw(next);
    } else empty();
    say(`Se ha quitado la ${gone.name}`);
  }

  /** El botón pulsado ya no existe. El foco se mantiene en la barra o vuelve a la página. */
  function leave() {
    const next =
      (read().length && tray.querySelector<HTMLElement>('[data-remove]')) ||
      document.querySelector('main');
    next?.focus({ preventScroll: true });
  }

  document.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>('button');
    if (button?.dataset.compare) toggle(button);
    else if (button?.dataset.remove) {
      remove(button.dataset.remove);
      leave();
    } else if (button?.dataset.empty !== undefined) {
      const before = read();
      // Con dos clics seguidos, «Deshacer» no tendría nada que recuperar.
      if (!before.length) return;
      empty();
      say('Se ha vaciado la comparativa.', true);
      const undo = document.createElement('button');
      undo.type = 'button';
      undo.className = 'link';
      undo.textContent = 'Deshacer';
      undo.onclick = () => {
        write(before);
        draw(before);
        slide('up');
        say(`Motos para comparar: ${before.length} de ${spaces.length}`);
        leave();
      };
      voice?.append(' ', undo);
      undo.focus();
    }
  });
  // La selección puede cambiar en otra pestaña o mientras el navegador tenía guardada la página.
  addEventListener('storage', () => draw());
  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) draw();
  });
  draw();
}
