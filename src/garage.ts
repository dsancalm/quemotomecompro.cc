import { versusUrl } from './bike/versus';
import { MAX_COMPARED } from './search/compare';

/** Una moto apartada para comparar. Se guarda en el navegador y sigue de página en página. */
interface Parked {
  id: string;
  name: string;
  /** Ruta de su foto, o de la silueta de su tipo. */
  photo?: string | undefined;
}

const KEY = 'garage';
const NOTICE_MS = 5000;
const FLIGHT_MS = 620;
/** Sin permiso para guardar, la comparativa dura lo que la página. */
let unsaved: Parked[] | undefined;

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = () =>
  document.querySelectorAll<HTMLButtonElement>('[data-compare]');

function read(): Parked[] {
  // Con el almacén lleno se puede leer, pero lo guardado ya no es lo último.
  if (unsaved) return unsaved;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((one) => typeof one?.id === 'string' && one.name)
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

/** Una comparativa que llega por un enlace no toca lo apartado. */
const isParked = (compared: string[], parked: Parked[]) =>
  parked.length === compared.length &&
  parked.every(({ id }) => compared.includes(id));

/** La que se quita de la comparativa de la barra deja también su hueco. */
export function unpark(gone: string, compared: string[]) {
  const parked = read();
  if (!isParked(compared, parked)) return;
  write(parked.filter(({ id }) => id !== gone));
  dispatchEvent(new Event('storage'));
}

/** La que se añade a la comparativa de la barra ocupa también el suyo. */
export function park(bike: Parked, compared: string[]) {
  const parked = read();
  if (!isParked(compared, parked)) return;
  write([...parked, bike]);
  dispatchEvent(new Event('storage'));
}

/** Marca los botones de las motos ya apartadas. Hay que llamarlo cuando aparecen botones nuevos. */
export function markButtons(parked = read()) {
  for (const button of buttons())
    button.ariaPressed = String(
      parked.some(({ id }) => id === button.dataset.compare),
    );
}

/** La moto vuela de donde está a su hueco de la barra. */
function fly(from: HTMLImageElement, to: Element) {
  const photo = to.querySelector('img');
  const start = from.getBoundingClientRect();
  const end = (photo ?? to).getBoundingClientRect();
  // Con la primera moto, la barra todavía está subiendo.
  const tray = to.closest('.tray')?.getBoundingClientRect().bottom ?? 0;
  const rising = Math.max(0, tray - innerHeight);
  // Hasta que llega, su hueco sigue vacío.
  const parked = photo?.animate({ opacity: [0, 0] }, { duration: FLIGHT_MS });
  // La moto no llena su caja: se compara lo que se ve de ella en cada sitio.
  const visible = ({ width, height }: DOMRect) =>
    Math.min(width / from.naturalWidth, height / from.naturalHeight);
  const scale = visible(end) / visible(start);
  const ghost = from.cloneNode() as HTMLImageElement;
  ghost.alt = '';
  // No puede estar en dos sitios: vuelve cuando la otra ha llegado.
  from
    .closest('.shot')
    ?.animate({ opacity: [0, 0, 1], offset: [0, 0.72, 1] }, FLIGHT_MS + 240);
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

/** Pone en marcha la barra de `Base.astro` y los botones «Comparar» de la página. */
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
      if (bike.photo) {
        const photo = new Image();
        photo.onerror = () => photo.replaceWith(bike.name);
        photo.src = `${base}${bike.photo}`;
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
    // La comparativa lo va a necesitar: que ya esté al llegar.
    if (isReady && tray.dataset.catalog)
      fetch(tray.dataset.catalog, { priority: 'low' }).catch(() => {});
    go?.toggleAttribute('data-waiting', !isReady);
    if (go) {
      go.textContent = isReady ? `Comparar ${parked.length}` : 'Falta otra';
      if (isReady) go.href = versusUrl(base, parked);
      else go.removeAttribute('href');
    }
    document.documentElement.toggleAttribute('data-parked', parked.length > 0);
    markButtons(parked);
  }

  /** Lo que no se nota mirando la barra se enseña además unos segundos. */
  function say(text: string, isShown = false) {
    if (!voice) return;
    voice.textContent = text;
    voice.toggleAttribute('data-shown', isShown);
    clearTimeout(hiding);
    // Vacío: oculto pero con «Deshacer» dentro, el tabulador se pararía en él.
    if (isShown) hiding = window.setTimeout(hush, NOTICE_MS);
  }

  /** Con el teclado en «Deshacer», espera: se iría justo antes de pulsarlo. */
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
      .closest('.card, .pinned')
      ?.querySelector<HTMLImageElement>('.shot img');
    const space = spaces[parked.length];
    if (shot?.naturalWidth && space && !isCalm()) fly(shot, space);
  }

  /** La barra sube con la primera moto y baja con la última. */
  function slide(way: 'up' | 'down') {
    if (isCalm()) return;
    return tray.animate(
      { translate: ['0 100%', '0'] },
      {
        duration: 320,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        direction: way === 'up' ? 'normal' : 'reverse',
      },
    ).finished;
  }

  function empty() {
    write([]);
    markButtons([]);
    // Mientras baja se puede apartar otra: se dibuja lo que haya al llegar.
    const isDown = slide('down');
    if (isDown) isDown.then(() => draw());
    else draw();
  }

  function remove(id: string) {
    const parked = read();
    const gone = parked.find((bike) => bike.id === id);
    // Mientras la barra baja, la última sigue a la vista y se puede volver a pulsar.
    if (!gone) return;
    const next = parked.filter((bike) => bike !== gone);
    if (next.length) {
      write(next);
      draw(next);
    } else empty();
    say(`Se ha quitado la ${gone.name}`);
  }

  /** El botón pulsado ya no está: el foco sigue en la barra o vuelve a la página. */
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
      // Con dos clics seguidos, «Deshacer» no tendría nada que devolver.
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
  // En la portada, el buscador enseña la comparativa sin salir y las motos van de la barra a su sitio.
  go.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || !go.href) return;
    const isTaken = !dispatchEvent(
      new CustomEvent('versus', { detail: go.href, cancelable: true }),
    );
    if (!isTaken) return;
    event.preventDefault();
    say('');
    for (const photo of tray.querySelectorAll('img')) {
      const name = `bike-${photo.closest('button')?.dataset.remove}`;
      // Un nombre repetido anula el viaje de todas: la de la barra manda.
      for (const shot of document.querySelectorAll<HTMLElement>('.shot'))
        if (shot.style.viewTransitionName === name)
          shot.style.viewTransitionName = 'none';
      photo.style.viewTransitionName = name;
    }
  });
  // Otra pestaña, o la página que el navegador guardó al salir.
  addEventListener('storage', () => draw());
  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) draw();
  });
  draw();
}
