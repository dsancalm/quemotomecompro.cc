import { figureOf } from '~/bike/figures';
import { MAX_COMPARED, versusUrl } from '~/bike/versus';
import { miniOf, pictureOf } from '~/catalog/drawings';
import { fullName, named, versionOf } from '~/catalog/names';
import type { IndexedBike } from '~/catalog/schema';
import { formatNumber } from '~/catalog/specs';
import { loadCatalog } from '~/explore/load';
import { joinList } from '~/search/text';
import { matchesIn, type Page, SHOWN, type Suggestions, suggest } from './find';
import { seenIds } from './seen';

const EXAMPLES = [
  'Naked para el A2 que gaste poco',
  'Mido 1,60 m y quiero una custom',
  'MT-07 vs Z650',
];
const ANNOUNCE_MS = 700;
const NOTHING: Suggestions = {
  duels: [],
  bikes: [],
  total: 0,
  pages: [],
  isPage: false,
};
/** Trozos en tinta que admite un nombre. Con más palabras, las demás quedan en gris. */
const MARKS = 4;

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}
const times = <T>(count: number, create: () => T): T[] =>
  Array.from({ length: count }, create);

/** Fila con todas sus piezas, que se rellena con cada sugerencia. */
function makeRow(className: string, ...children: (Node | string)[]) {
  const row = make('a', className, ...children);
  row.role = 'option';
  row.tabIndex = -1;
  row.hidden = true;
  return row;
}

function makeGroup(id: string, rows: HTMLElement[]) {
  const title = make('p', 'title', '');
  title.id = id;
  const box = make('div', '', title, ...rows);
  box.role = 'group';
  box.setAttribute('aria-labelledby', id);
  return { box, title };
}

/** Escribe el nombre y deja en tinta lo que coincide. El grosor no cambia, y así nada se mueve. */
function makeName() {
  const parts = times(MARKS * 2 + 1, () => new Text());
  const element = make(
    'b',
    '',
    ...parts.map((part, at) => (at % 2 ? make('mark', '', part) : part)),
  );
  const write = (name: string, text: string) => {
    const found = matchesIn(name, text).slice(0, MARKS);
    const cuts = [0, ...found.flat(), name.length];
    element.toggleAttribute('data-partial', found.length > 0);
    parts.forEach((part, at) => {
      part.data = name.slice(cuts[at] ?? name.length, cuts[at + 1]);
    });
  };
  return { element, write };
}

function makeFace(base: string) {
  const photo = new Image();
  photo.alt = '';
  const element = make('span', 'face', photo);
  const show = (bike: IndexedBike | undefined) => {
    element.hidden = !bike;
    const src = bike && `${base}${miniOf(pictureOf(bike))}`;
    if (!src || photo.getAttribute('src') === src) return;
    // Sin quitarla antes, la moto anterior se vería junto al nombre de esta hasta que llegue la suya.
    photo.removeAttribute('src');
    photo.src = src;
    element.classList.toggle('whole', !!bike.photo && !bike.photo.cutout);
    element.classList.toggle('drawn', !bike.photo);
  };
  return { element, show };
}

function makeBikeRow(base: string) {
  const face = makeFace(base);
  const name = makeName();
  const [version, power, unit] = [make('small'), new Text(), make('small')];
  const row = makeRow(
    'find',
    face.element,
    make('span', 'what', name.element, ' ', version),
    make('span', 'figure', power, ' ', unit),
  );
  const fill = (bike: IndexedBike | undefined, text: string) => {
    row.hidden = !bike;
    if (!bike) return;
    const figure = figureOf('powerKw', bike);
    row.href = `${base}motos/${bike.id}/`;
    face.show(bike);
    name.write(fullName(bike), text);
    version.textContent = versionOf(bike);
    power.data = figure?.value ?? '';
    unit.textContent = figure?.unit ?? '';
  };
  return { row, fill };
}

function makeDuelRow(base: string) {
  const faces = times(MAX_COMPARED, () => makeFace(base));
  const name = make('b');
  const row = makeRow(
    'find duel',
    make('span', 'faces-of', ...faces.map(({ element }) => element)),
    make('span', 'what', name),
  );
  const fill = (bikes: IndexedBike[] | undefined) => {
    row.hidden = !bikes;
    if (!bikes) return;
    row.href = versusUrl(base, bikes.map(named));
    faces.forEach(({ show }, at) => {
      show(bikes[at]);
    });
    // En el móvil, «MT-07» se partiría por el guion.
    name.textContent = `Comparar ${joinList(bikes.map(fullName)).replaceAll('-', '-\u2060')}`;
  };
  return { row, fill };
}

function makePageRow(base: string) {
  const [kind, count] = [make('span', 'kind'), make('small')];
  const name = makeName();
  const row = makeRow('find page', kind, ' ', name.element, ' ', count);
  const fill = (page: Page | undefined, text: string) => {
    row.hidden = !page;
    if (!page) return;
    row.href = `${base}${page.path}`;
    kind.textContent = page.kind;
    name.write(page.name, text);
    count.textContent = page.count ? bikesText(page.count) : '';
  };
  return { row, fill };
}

const bikesText = (count: number) =>
  count === 1 ? '1 moto' : `${formatNumber(count)} motos`;

/**
 * Muestra sugerencias debajo de un campo de búsqueda. El campo y su formulario son los de la página y
 * siguen funcionando igual: sin elegir ninguna sugerencia, Intro busca la frase escrita. La excepción es
 * el nombre completo de una sola moto, que abre su ficha.
 *
 * Todas las filas se crean una vez y después solo cambian su texto, su enlace y su foto. Al insertar
 * un elemento, los selectores con `:has` obligan a recalcular la página entera, y con cada letra se
 * notaría en un móvil lento.
 */
export function attach(
  input: HTMLInputElement,
  { base, catalogUrl }: { base: string; catalogUrl: string },
) {
  const host = input.closest<HTMLElement>('[data-seek]');
  if (!host || input.role) return;
  const askUrl = (q: string) =>
    `${base}catalogo/?${new URLSearchParams({ q })}`;

  const phrase = make('b');
  const ask = makeRow('ask', make('span', '', 'Buscar «', phrase, '»'));
  const examples = EXAMPLES.map((text) => {
    const row = makeRow('try', text);
    row.href = askUrl(text);
    row.hidden = false;
    return row;
  });
  const duels = times(SHOWN.duels, () => makeDuelRow(base));
  const bikes = times(SHOWN.bikes, () => makeBikeRow(base));
  const pages = times(SHOWN.pages, () => makePageRow(base));

  const listId = `${input.id}-list`;
  const rowsOf = (all: { row: HTMLElement }[]) => all.map(({ row }) => row);
  const byExample = makeGroup(`${listId}-examples`, examples);
  const byDuel = makeGroup(`${listId}-duels`, rowsOf(duels));
  const byBike = makeGroup(`${listId}-bikes`, rowsOf(bikes));
  const byPage = makeGroup(`${listId}-pages`, rowsOf(pages));
  byExample.title.textContent = 'Prueba con';
  byDuel.title.textContent = 'Comparador';
  byPage.title.textContent = 'Marcas, tipos y listas';
  const note = make('p', 'note');

  const list = make(
    'div',
    'finds',
    ask,
    byExample.box,
    byDuel.box,
    byBike.box,
    byPage.box,
  );
  list.id = listId;
  list.role = 'listbox';
  list.ariaLabel = 'Sugerencias';
  const all = [...list.querySelectorAll<HTMLAnchorElement>('a')];
  all.forEach((row, at) => {
    row.id = `${listId}-${at}`;
  });
  const panel = make('div', 'finds-panel', list, note);
  panel.hidden = true;
  const voice = make('p', 'sr-only');
  voice.role = 'status';
  // Con «search», cada navegador añade su botón de borrar y no admite el papel de cuadro combinado.
  input.type = 'text';
  input.role = 'combobox';
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', listId);
  input.ariaExpanded = 'false';
  host.append(panel, voice);

  let catalog: IndexedBike[] | undefined;
  let hasFailed = false;
  /** Fila que abre Intro. Al escribir es la que busca la frase, salvo si se ha escrito el nombre de una moto. */
  let active: HTMLAnchorElement | undefined;
  let announcing = 0;
  const isOverlay = () => host.closest(':popover-open') !== null;
  /** Filas a la vista, en el orden en que se leen. */
  const options = () =>
    [...list.querySelectorAll<HTMLAnchorElement>('a')].filter(
      (row) => !row.hidden && !row.parentElement?.hidden,
    );

  function mark(row: HTMLAnchorElement | undefined, isKeyboard = false) {
    if (active) active.ariaSelected = 'false';
    active = row;
    if (row) row.ariaSelected = 'true';
    // Mientras se escribe no se señala ninguna, porque un lector la leería con cada letra.
    if (row && isKeyboard) {
      input.setAttribute('aria-activedescendant', row.id);
      row.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  /** Motos vistas hace poco, sin la de esta página. */
  const seen = () =>
    seenIds()
      .filter((id) => !location.pathname.endsWith(`/${id}/`))
      .flatMap((id) => catalog?.find((bike) => bike.id === id) ?? []);

  function explain(text: string, hasFound: boolean) {
    if (!text || hasFound) return '';
    if (hasFailed)
      return 'No se ha podido cargar la lista de motos. Buscar la frase sí funciona.';
    if (!catalog) return 'Cargando las motos…';
    return 'Busca la frase para ver las motos que encajan con ella.';
  }

  function draw() {
    const text = input.value.trim();
    const found = text && catalog ? suggest(text, catalog) : NOTHING;
    const shown = text ? found.bikes : seen();
    const hasPageFirst = found.isPage;

    ask.hidden = !text;
    ask.href = askUrl(text);
    phrase.textContent = text;
    byExample.box.hidden = Boolean(text);
    duels.forEach(({ fill }, at) => {
      fill(found.duels[at]);
    });
    byDuel.box.hidden = !found.duels.length;
    bikes.forEach(({ fill }, at) => {
      fill(shown[at], text);
    });
    byBike.box.hidden = !shown.length;
    byBike.title.textContent = !text
      ? 'Vistas hace poco'
      : // De una marca o un tipo ya se dice cuántas hay al lado de su nombre.
        found.total > shown.length && !hasPageFirst
        ? `Motos, ${shown.length} de ${formatNumber(found.total)}`
        : 'Motos';
    pages.forEach(({ fill }, at) => {
      fill(found.pages[at], text);
    });
    byPage.box.hidden = !found.pages.length;
    const isPageFirst = byPage.box.nextSibling === byBike.box;
    if (hasPageFirst !== isPageFirst)
      if (hasPageFirst) byBike.box.before(byPage.box);
      else byBike.box.after(byPage.box);
    const hasFound = found.duels.length + found.bikes.length > 0;
    note.textContent = explain(text, hasFound);
    note.hidden = !note.textContent;
    // Con el nombre completo de una sola moto, Intro abre su ficha. Si no, busca la frase.
    const exact = found.exact && shown.indexOf(found.exact);
    const chosen = exact === undefined ? ask : bikes[exact]?.row;
    mark(text ? chosen : undefined);

    clearTimeout(announcing);
    announcing = window.setTimeout(() => {
      if (!panel.hidden && text && catalog)
        voice.textContent = found.duels.length
          ? `Comparativas: ${found.duels.length}`
          : found.exact
            ? `Intro abre la ficha de la ${fullName(found.exact)}`
            : `${bikesText(found.total)}. Marcas, tipos y listas: ${found.pages.length}`;
    }, ANNOUNCE_MS);
  }

  /** La lista llega hasta el borde de la pantalla o hasta el teclado del móvil. */
  function adjust() {
    if (!visualViewport) return;
    const { height, offsetTop } = visualViewport;
    const room = height + offsetTop - panel.getBoundingClientRect().top;
    panel.style.maxHeight = `${Math.max(160, room - (isOverlay() ? 0 : 12))}px`;
  }

  function open() {
    draw();
    panel.hidden = false;
    document.body.toggleAttribute('data-seeking', true);
    panel.scrollTop = 0;
    input.ariaExpanded = 'true';
    adjust();
  }

  function close() {
    panel.hidden = true;
    document.body.toggleAttribute('data-seeking', false);
    input.ariaExpanded = 'false';
    input.removeAttribute('aria-activedescendant');
    clearTimeout(announcing);
    voice.textContent = '';
  }

  function load() {
    if (catalog) return;
    loadCatalog(catalogUrl).then(
      (loaded) => {
        catalog = loaded;
        hasFailed = false;
        if (!panel.hidden) draw();
        // La primera búsqueda ordena los nombres y las palabras de todo el catálogo. Se adelanta, para
        // que no la espere quien ya está escribiendo.
        setTimeout(() => suggest('zzzz', loaded), 60);
      },
      () => {
        hasFailed = true;
        if (!panel.hidden) draw();
      },
    );
  }

  input.addEventListener('focus', () => {
    load();
    open();
  });
  input.addEventListener('click', () => {
    if (panel.hidden) open();
  });
  input.addEventListener('input', () => {
    load();
    if (panel.hidden) return open();
    draw();
    panel.scrollTop = 0;
  });
  input.addEventListener('keydown', (event) => {
    // Con un teclado japonés o chino, Intro confirma lo que se está componiendo.
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (panel.hidden) return open();
      const rows = options();
      const at = active ? rows.indexOf(active) : -1;
      const next = event.key === 'ArrowDown' ? at + 1 : Math.max(at, 0) - 1;
      mark(rows.at(next % rows.length), true);
    } else if (event.key === 'Enter' && !panel.hidden) {
      // La primera fila es la frase escrita, que ya envía el formulario.
      if (!active || active === ask) return;
      event.preventDefault();
      active.click();
    } else if (event.key === 'Escape' && !isOverlay()) {
      if (panel.hidden) input.value = '';
      else event.preventDefault();
      close();
    }
  });
  host.addEventListener('focusout', ({ relatedTarget }) => {
    // Al ocultar el teclado del móvil, el campo pierde el foco pero el buscador sigue abierto.
    if (!isOverlay() && !host.contains(relatedTarget as Node | null)) close();
  });
  // El cursor se queda en el campo al pulsar en la lista.
  panel.addEventListener('mousedown', (event) => event.preventDefault());
  list.addEventListener('pointermove', ({ target }) => {
    const row = (target as Element).closest('a');
    if (row && row !== active) mark(row);
  });
  visualViewport?.addEventListener('resize', () => {
    if (!panel.hidden) adjust();
  });

  load();
  if (document.activeElement === input) open();
}
