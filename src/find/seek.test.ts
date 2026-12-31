// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest';
import { toColumns } from '~/columns';
import { testBikes } from '~/search/testBikes';

const input = () => document.querySelector('input') as HTMLInputElement;
const rows = () =>
  [...document.querySelectorAll<HTMLAnchorElement>('[role="option"]')].filter(
    (row) => !row.closest('[hidden]'),
  );
const chosen = () => rows().filter((row) => row.ariaSelected === 'true');
const isOpen = () => input().ariaExpanded === 'true';
const type = (text: string) => {
  input().value = text;
  input().dispatchEvent(new Event('input'));
};
const press = (key: string, more = {}) => {
  const event = new KeyboardEvent('keydown', {
    key,
    cancelable: true,
    ...more,
  });
  input().dispatchEvent(event);
  return event;
};

async function open(
  fetch: () => Promise<Response> = async () =>
    Response.json(toColumns(testBikes)),
) {
  // El catálogo se guarda en el módulo. Con uno nuevo, cada test parte de cero.
  vi.resetModules();
  vi.stubGlobal('fetch', vi.fn(fetch));
  const { attach } = await import('./seek');
  const paths = { base: '/web/', catalogUrl: '/web/c.json' };
  attach(input(), paths);
  // El puntero y el foco lo piden varias veces.
  attach(input(), paths);
  input().focus();
}
const ready = () =>
  vi.waitFor(() => {
    type('z900');
    expect(rows().length).toBeGreaterThan(1);
  });

beforeEach(() => {
  vi.stubGlobal(
    'visualViewport',
    Object.assign(new EventTarget(), { height: 800, offsetTop: 0 }),
  );
  localStorage.clear();
  document.body.innerHTML =
    '<form data-seek><input id="buscar" name="q" type="search"></form><button>Fuera</button>';
});

it('sin escribir nada ofrece ejemplos y las últimas motos vistas', async () => {
  localStorage.setItem(
    'seen',
    JSON.stringify(['honda-cb650r-2019', 'ya-no-existe']),
  );
  await open();
  await vi.waitFor(() => expect(rows()).toHaveLength(4));
  expect(rows()[0]?.search).toMatch(/^\?q=Naked/);
  expect(rows()[3]?.pathname).toBe('/web/motos/honda-cb650r-2019/');
  // Intro sin elegir nada deja que el formulario pida que se escriba algo.
  expect(chosen()).toEqual([]);
  expect(press('Enter').defaultPrevented).toBe(false);
});

// Las sugerencias son un atajo. Quien describe la moto que busca debe llegar siempre al buscador.
it('la primera fila busca la frase, e Intro no la secuestra', async () => {
  await open();
  await ready();
  expect(rows()[0]?.textContent).toContain('Buscar «z900»');
  expect(rows()[0]?.href).toMatch(/\/web\/catalogo\/\?q=z900$/);
  expect(chosen()).toEqual([rows()[0]]);
  expect(press('Enter').defaultPrevented).toBe(false);
});

// Quien escribe el nombre completo de una moto ya ha elegido. Pasar por el catálogo sería un paso de más.
it('con el nombre de una sola moto, Intro abre su ficha', async () => {
  await open();
  await ready();
  type('cb650r');
  const bike = rows().find((row) => /motos\/honda-cb650r/.test(row.href));
  expect(chosen()).toEqual([bike]);
  const clicked = vi.fn((event: Event) => event.preventDefault());
  bike?.addEventListener('click', clicked);
  expect(press('Enter').defaultPrevented).toBe(true);
  expect(clicked).toHaveBeenCalledOnce();
  // Con una palabra más ya describe lo que busca, y la frase vuelve a mandar.
  type('cb650r con a2');
  expect(chosen()).toEqual([rows()[0]]);
  expect(press('Enter').defaultPrevented).toBe(false);
});

it('con las flechas se elige una moto, e Intro la abre', async () => {
  await open();
  await ready();
  // Mientras se escribe, un lector no debe leer una moto con cada letra.
  expect(input().hasAttribute('aria-activedescendant')).toBe(false);
  press('ArrowDown');
  const second = rows()[1] as HTMLAnchorElement;
  expect(chosen()).toEqual([second]);
  expect(input().getAttribute('aria-activedescendant')).toBe(second.id);
  const clicked = vi.fn((event: Event) => event.preventDefault());
  second.addEventListener('click', clicked);
  expect(press('Enter', { isComposing: true }).defaultPrevented).toBe(false);
  expect(press('Enter').defaultPrevented).toBe(true);
  expect(clicked).toHaveBeenCalledOnce();
  press('ArrowUp');
  press('ArrowUp');
  expect(chosen()).toEqual([rows().at(-1)]);
});

it('Escape cierra primero la lista y después borra lo escrito', async () => {
  await open();
  await ready();
  press('Escape');
  expect(isOpen()).toBe(false);
  expect(input().value).toBe('z900');
  press('Escape');
  expect(input().value).toBe('');
  press('ArrowDown');
  expect(isOpen()).toBe(true);
  document.querySelector('button')?.focus();
  expect(isOpen()).toBe(false);
});

it('con «a vs b» lleva a la comparativa de las dos', async () => {
  await open();
  await ready();
  type('z900 vs cb650r');
  const duel = rows()[1];
  expect(duel?.textContent).toContain('Comparar Kawasaki Z900 y Honda CB650R');
  expect(new URL(duel?.href ?? '').searchParams.getAll('id')).toEqual([
    'kawasaki-z900-2017',
    'honda-cb650r-2019',
  ]);
});

// La marca exacta interesa más que una de sus motos, y con un modelo es al revés.
it('la página de una marca va antes que sus motos', async () => {
  await open();
  await ready();
  type('honda');
  expect(rows()[1]?.pathname).toBe('/web/marcas/honda/');
  type('cb650');
  expect(rows()[1]?.pathname).toBe('/web/motos/honda-cb650r-2019/');
});

// Las filas se reutilizan. Un nombre con menos coincidencias que el anterior no debe quedarse con sus restos.
it('el nombre se lee entero y una sola vez, con lo escrito en tinta', async () => {
  await open();
  await ready();
  for (const [text, ink] of [
    ['honda cb650', ['Honda', 'CB650']],
    ['cb650', ['CB650']],
  ] as const) {
    type(text);
    const name = rows().find((row) => row.pathname.includes('/motos/'));
    expect(name?.querySelector('b')?.textContent).toBe('Honda CB650R');
    expect(
      [...(name?.querySelectorAll('mark') ?? [])]
        .map((part) => part.textContent)
        .filter(Boolean),
    ).toEqual(ink);
  }
});

// Insertar elementos recalcula la página entera por los selectores con `:has`.
it('al escribir no crea elementos', async () => {
  await open();
  await ready();
  const before = document.querySelectorAll('*').length;
  for (const text of ['z', 'z9', 'honda cb', 'z900 vs cb', 'nada de nada'])
    type(text);
  expect(document.querySelectorAll('*')).toHaveLength(before);
});

it('si el catálogo no llega, lo dice y la frase se puede buscar igual', async () => {
  await open(async () => new Response('', { status: 500 }));
  await vi.waitFor(() => {
    type('z900');
    expect(document.querySelector('.note')?.textContent).toMatch(
      /No se ha podido/,
    );
  });
  expect(rows()).toHaveLength(1);
});
