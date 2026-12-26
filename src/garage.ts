import { versusUrl } from './bike/versus';
import { MAX_COMPARED } from './search/compare';

/** Una moto apartada para comparar. Se guarda en el navegador y sigue de página en página. */
interface Parked {
  id: string;
  name: string;
  photo?: string | undefined;
}

const KEY = 'garage';
const NOTICE_MS = 5000;
/** Sin permiso para guardar, la comparativa dura lo que la página. */
let unsaved: Parked[] = [];

const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = () =>
  document.querySelectorAll<HTMLButtonElement>('[data-compare]');

function read(): Parked[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!Array.isArray(saved)) return unsaved;
    return saved
      .filter((one) => typeof one?.id === 'string' && one.name)
      .slice(0, MAX_COMPARED);
  } catch {
    return unsaved;
  }
}

function write(parked: Parked[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(parked));
  } catch {
    unsaved = parked;
  }
}

/** La que se quita de una comparativa deja también su plaza de la barra. */
export function unpark(id: string) {
  write(read().filter((bike) => bike.id !== id));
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
function fly(from: Element, to: Element) {
  const start = from.getBoundingClientRect();
  const end = to.getBoundingClientRect();
  // Con la primera moto, la barra todavía está subiendo.
  const tray = to.closest('.tray')?.getBoundingClientRect().bottom ?? 0;
  const rising = Math.max(0, tray - innerHeight);
  // Hasta que llega, su hueco sigue vacío.
  const parked = to.firstElementChild?.animate(
    { opacity: [0, 0] },
    { duration: 600 },
  );
  const scale = end.height / start.height;
  const ghost = from.cloneNode() as HTMLImageElement;
  ghost.alt = '';
  ghost.className = 'ghost';
  Object.assign(ghost.style, {
    left: `${start.left}px`,
    top: `${start.top}px`,
    width: `${start.width}px`,
    height: `${start.height}px`,
    viewTransitionName: 'none',
  });
  document.body.append(ghost);
  const x = end.left + (end.width - start.width * scale) / 2 - start.left;
  const y = end.top - rising - start.top;
  ghost
    .animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${x * 0.4}px, ${Math.min(y * 0.15, 0) - 30}px) scale(${(1 + scale) / 1.7})`,
          offset: 0.35,
        },
        { transform: `translate(${x}px, ${y}px) scale(${scale})` },
      ],
      { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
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
        photo.src = `${base}photos/${bike.photo}`;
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
    go?.toggleAttribute('data-waiting', !isReady);
    if (go) {
      go.textContent = isReady ? `Comparar ${parked.length}` : 'Falta otra';
      if (isReady) go.href = versusUrl(base, parked);
      else go.removeAttribute('href');
    }
    document.body.toggleAttribute('data-parked', parked.length > 0);
    markButtons(parked);
  }

  /** Lo que no se nota mirando la barra se enseña además unos segundos. */
  function say(text: string, isShown = false) {
    if (!voice) return;
    voice.textContent = text;
    voice.toggleAttribute('data-shown', isShown);
    clearTimeout(hiding);
    if (isShown)
      hiding = window.setTimeout(
        () => voice.removeAttribute('data-shown'),
        NOTICE_MS,
      );
  }

  function toggle(button: HTMLButtonElement) {
    const { compare: id = '', name = '', photo } = button.dataset;
    const parked = read();
    if (parked.some((bike) => bike.id === id)) return remove(id);
    if (parked.length === spaces.length) {
      say(`Ya hay ${spaces.length}. Quita una para añadir la ${name}.`, true);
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
    say(`${name}, ${next.length} de ${spaces.length} para comparar`);
    const shot = button.closest('.bay, .pinned')?.querySelector('.shot img');
    const space = spaces[parked.length];
    if (shot && space && !isCalm()) fly(shot, space);
  }

  function remove(id: string) {
    const parked = read();
    const next = parked.filter((bike) => bike.id !== id);
    write(next);
    draw(next);
    say(`${parked.find((bike) => bike.id === id)?.name}, fuera`);
  }

  /** El botón pulsado ya no está: el foco sigue en la barra o vuelve a la página. */
  function leave() {
    const next =
      tray.querySelector<HTMLElement>('[data-remove]') ??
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
      write([]);
      draw([]);
      say('No queda ninguna moto apartada');
      leave();
    }
  });
  // Otra pestaña, o la página que el navegador guardó al salir.
  addEventListener('storage', () => draw());
  addEventListener('pageshow', () => draw());
  draw();
}
