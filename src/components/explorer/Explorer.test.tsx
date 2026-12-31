// @vitest-environment happy-dom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { toColumns } from '~/columns';
import {
  CHOICES,
  type Filters,
  RANGES,
  select,
  writeFilters,
} from '~/explore/filters';
import { rankByWeights } from '~/explore/ranking';
import { reachableSeat } from '~/search/rider';
import type Explorer from './Explorer';

const TYPES = ['naked', 'sport', 'adventure'] as const;
/** 60 motos: más que las 12 mejores y que las que se muestran de una vez. */
const catalog = Array.from(
  { length: 60 },
  (_, index): IndexedBike => ({
    id: `m${index}`,
    brand: index % 2 ? 'Honda' : 'Yamaha',
    model: `Modelo ${index}`,
    yearFrom: 2020,
    yearTo: 2026,
    category: TYPES[index % 3] as (typeof TYPES)[number],
    fuel: 'gasoline',
    // La primera moto no tiene peso.
    specs: {
      powerKw: 30 + index,
      ...(index && { weightKg: 150 + index }),
      // Solo la última, una trail, tiene todos los datos.
      ...(index === 59 && {
        displacementCc: 700,
        cylinders: 2,
        engineLayout: 'inline',
        finalDrive: 'chain',
        seatHeightMm: 850,
        consumptionL100Km: 4,
        tankL: 16,
        topSpeedKmh: 190,
        priceEur: 9000,
      }),
    },
    registrations: 1000 - index,
  }),
);

let View: typeof Explorer;
let isWide = true;
beforeEach(async () => {
  // El catálogo se guarda en el módulo. Con uno nuevo, cada test parte de cero.
  vi.resetModules();
  View = (await import('./Explorer')).default;
  isWide = true;
  vi.stubGlobal('matchMedia', () => ({
    matches: isWide,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.stubGlobal('scrollTo', vi.fn());
  history.replaceState(null, '', '/catalogo/');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function open(
  search = '',
  preset: Filters = {},
  fetch: () => Promise<Response> = async () =>
    Response.json(toColumns(catalog)),
) {
  vi.stubGlobal('fetch', fetch);
  history.replaceState(null, '', `/catalogo/${search}`);
  const { bikes, facets } = select(catalog, preset);
  const { container } = render(
    <View
      baseUrl="/"
      indexUrl="/c.json"
      presetQuery={writeFilters(preset)}
      initial={{
        bikes: rankByWeights(bikes, { ventas: 100 }).slice(0, 24),
        total: bikes.length,
        facets,
      }}
    />,
  );
  return container;
}
// En una máquina con carga, los filtros tardan más del segundo que `waitFor` concede por defecto.
const ready = (container: HTMLElement) =>
  vi.waitFor(
    () => {
      expect(container.querySelector('[data-live]')).toBeTruthy();
      // Los filtros se descargan aparte. Con una búsqueda, además, esperan a la respuesta.
      if (isWide && !location.search.includes('q='))
        expect(container.querySelector('.group')).toBeTruthy();
    },
    { timeout: 5000 },
  );
const total = () => screen.getByRole('status').textContent;
const type = (name: string, value: string) => {
  const field = screen.getByRole('textbox', { name, hidden: true });
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};
/** Despliega un grupo de filtros. */
const unfold = (name: string) =>
  fireEvent.click(screen.getByText(name, { selector: 'summary' }));
const cards = () => screen.queryAllByRole('heading', { level: 3 });

it('enseña las 12 mejores numeradas y deja llegar hasta la última', async () => {
  const container = await open();
  await ready(container);
  expect(total()).toBe('60 motos');
  expect(
    screen.getByRole('heading', { level: 2, name: 'Las más matriculadas' }),
  ).toBeTruthy();
  const places = [...container.querySelectorAll('.place')];
  expect(places.map(({ textContent }) => textContent)).toEqual(
    Array.from({ length: 12 }, (_, index) => `Puesto ${index + 1}`),
  );
  expect(cards()).toHaveLength(24);
  fireEvent.click(screen.getByRole('button', { name: 'Ver más motos' }));
  expect(cards()).toHaveLength(60);
  expect(screen.queryByRole('button', { name: 'Ver más motos' })).toBeNull();
});

it('se ve la lista antes de que llegue el catálogo', async () => {
  await open('', { tipo: ['sport'] }, () => new Promise(() => {}));
  expect(total()).toBe('20 motos');
  expect(cards()).toHaveLength(20);
});

// Hasta que llega el catálogo no hay más motos que enseñar, y pulsar el botón no haría nada.
it('«Ver más motos» espera a que llegue el catálogo', async () => {
  await open('', {}, () => new Promise(() => {}));
  expect(cards()).toHaveLength(24);
  expect(screen.queryByRole('button', { name: 'Ver más motos' })).toBeNull();
});

it('filtra al marcar, lo escribe en la dirección y vuelve atrás', async () => {
  await ready(await open());
  fireEvent.click(screen.getByText('Naked'));
  expect(total()).toBe('20 motos');
  expect(location.search).toBe('?tipo=naked');
  unfold('Marca');
  fireEvent.click(screen.getByText('Honda', { selector: 'label *' }));
  expect(total()).toBe('10 motos');
  expect(location.search).toBe('?tipo=naked&marca=Honda');
  history.replaceState(null, '', '/catalogo/?tipo=naked');
  fireEvent.popState(window);
  expect(total()).toBe('20 motos');
});

// El panel lleva su propio orden, y un filtro nuevo que falte en él no se podría usar.
it('el panel tiene todos los filtros', async () => {
  const container = await open();
  await ready(container);
  const shown = [...container.querySelectorAll('.group > summary')];
  const all = [...Object.values(CHOICES), ...Object.values(RANGES)];
  expect(shown.map(({ textContent }) => textContent).sort()).toEqual(
    all.map(({ label }) => label).sort(),
  );
});

// En las eléctricas, «Carnet mínimo» y «Potencia» se abrirían vacíos, y al usarlos quedarían 0 motos.
it('no se ofrece un filtro sin ningún dato, y el que se vacía al filtrar se queda', async () => {
  const labels = (container: HTMLElement) =>
    [...container.querySelectorAll('.group > summary')].map(
      ({ textContent }) => textContent,
    );
  const container = await open();
  await ready(container);
  fireEvent.click(screen.getByText('Naked', { selector: 'label span' }));
  expect(total()).toBe('20 motos');
  expect(labels(container)).toContain('Consumo');
  cleanup();
  const naked = await open('', { tipo: ['naked'] });
  expect(labels(naked)).toContain('Potencia');
  expect(labels(naked)).not.toContain('Consumo');
});

it('cada filtro activo se quita por separado', async () => {
  await ready(await open('?tipo=naked,sport&potencia=100-'));
  const active = within(screen.getByRole('list', { name: 'Filtros activos' }));
  expect(active.getByText('Potencia desde 100 CV')).toBeTruthy();
  fireEvent.click(active.getByRole('button', { name: 'Quitar Naked' }));
  expect(location.search).toBe('?tipo=sport&potencia=100-');
  fireEvent.click(screen.getByRole('button', { name: 'Quitar todos' }));
  expect(location.search).toBe('');
  expect(total()).toBe('60 motos');
});

// El botón pulsado desaparece. Sin esto, quien usa el teclado volvería al principio de la página.
it('al quitar un filtro, el foco pasa al recuento', async () => {
  await ready(await open('?tipo=naked&velocidad=200-'));
  expect(document.activeElement).toBe(document.body);
  for (const name of [/^Quitar «Velocidad/, 'Quitar Naked']) {
    const button = screen.getByRole('button', { name });
    button.focus();
    fireEvent.click(button);
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('status')),
    );
  }
  // Una casilla sigue en su sitio y conserva el foco.
  const box = screen.getByRole('checkbox', { name: /^Naked/ });
  box.focus();
  fireEvent.click(box);
  await new Promise(requestAnimationFrame);
  expect(document.activeElement).toBe(box);
});

it.each(['', '?vista=tabla'])(
  '«Ver más motos» lleva el foco a la primera nueva, con %j',
  async (search) => {
    await ready(await open(search));
    fireEvent.click(screen.getByRole('button', { name: 'Ver más motos' }));
    await vi.waitFor(() =>
      expect(document.activeElement?.closest('a')?.textContent).toContain(
        'Modelo 24',
      ),
    );
  },
);

it('explica el orden por matriculaciones solo cuando se usa', async () => {
  await ready(await open());
  expect(screen.getByText(/Las motos recientes cuentan más/)).toBeTruthy();
  fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por' }), {
    target: { value: 'peso' },
  });
  expect(screen.queryByText(/Las motos recientes cuentan más/)).toBeNull();
});

it('una lista empieza con sus filtros, y al quitarlos se ve todo', async () => {
  await ready(await open('', { tipo: ['sport'] }));
  expect(total()).toBe('20 motos');
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Deportiva' }));
  expect(location.search).toBe('?todo');
  expect(total()).toBe('60 motos');
});

it('escribir un límite filtra, y escrito al revés se entiende igual', async () => {
  await ready(await open());
  type('Potencia: desde', '100');
  expect(location.search).toBe('?potencia=100-');
  type('Potencia: hasta', '60');
  expect(location.search).toBe('?potencia=60-100');
});

// El teclado del móvil no tiene tabulador, y sin esto no pasaría nada al pulsar «Intro».
it('Intro aplica el límite escrito', async () => {
  await ready(await open());
  const field = screen.getByRole('textbox', { name: 'Potencia: desde' });
  act(() => field.focus());
  fireEvent.change(field, { target: { value: '70' } });
  expect(location.search).toBe('');
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(location.search).toBe('?potencia=70-');
});

// Cada paso del historial de más es un «Atrás» que no hace nada.
it('escribir un límite y borrarlo no es un cambio', async () => {
  await ready(await open());
  const push = vi.spyOn(history, 'pushState');
  const field = screen.getByRole('textbox', { name: 'Potencia: desde' });
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: '5' } });
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.blur(field);
  expect(push).not.toHaveBeenCalled();
  push.mockRestore();
});

// Base UI empieza en 0, y «hasta 0 CV» no deja ninguna moto.
it('en un campo vacío las flechas no ponen un 0', async () => {
  await ready(await open());
  const field = screen.getByRole('textbox', { name: 'Potencia: hasta' });
  for (const key of ['ArrowUp', 'ArrowDown', 'Home'])
    fireEvent.keyDown(field, { key });
  fireEvent.blur(field);
  expect(location.search).toBe('');
});

// En muchos teclados numéricos, el separador decimal es un punto.
it('un punto se lee como coma, salvo donde separa los miles', async () => {
  await ready(await open());
  fireEvent.click(screen.getByText('Consumo', { selector: 'summary' }));
  type('Consumo: hasta', '4.5');
  expect(location.search).toBe('?consumo=-4.5');
  type('Consumo: hasta', '');
  fireEvent.click(screen.getByText('Cilindrada', { selector: 'summary' }));
  type('Cilindrada: desde', '1.000');
  expect(location.search).toBe('?cilindrada=1000-');
});

// El control se dibuja en su tope, y ese tope no debe sustituir al límite escrito.
it('un límite escrito fuera del control filtra tal cual', async () => {
  await ready(await open());
  fireEvent.click(screen.getByText('Precio de nueva', { selector: 'summary' }));
  type('Precio de nueva: desde', '40000');
  expect(location.search).toBe('?precio=40000-');
  expect(total()).toBe('0 motos');
  type('Precio de nueva: desde', '');
  expect(location.search).toBe('');
  type('Precio de nueva: hasta', '35000');
  expect(location.search).toBe('?precio=-35000');
  type('Precio de nueva: hasta', '');
  fireEvent.click(screen.getByText('Peso', { selector: 'summary' }));
  type('Peso: hasta', '50');
  expect(location.search).toBe('?peso=-50');
});

describe('con las flechas del teclado', () => {
  const press = (name: string, key: string) =>
    fireEvent.keyDown(screen.getByLabelText(name), { key });
  afterEach(() => void vi.useRealTimers());

  it('varias pulsaciones seguidas cuentan como un solo cambio', async () => {
    await ready(await open());
    const push = vi.spyOn(history, 'pushState');
    vi.useFakeTimers();
    for (let step = 0; step < 4; step += 1)
      press('Potencia, mínimo', 'ArrowRight');
    expect(push).not.toHaveBeenCalled();
    act(() => void vi.runAllTimers());
    expect(push).toHaveBeenCalledTimes(1);
    expect(location.search).toBe('?potencia=20-');
    push.mockRestore();
  });

  it('también en el campo donde se escribe el límite', async () => {
    await ready(await open('?potencia=50-'));
    const push = vi.spyOn(history, 'pushState');
    vi.useFakeTimers();
    for (let step = 0; step < 3; step += 1) press('Potencia: desde', 'ArrowUp');
    act(() => void vi.runAllTimers());
    expect(push).toHaveBeenCalledTimes(1);
    expect(location.search).toBe('?potencia=65-');
    push.mockRestore();
  });

  it('un filtro marcado durante la espera no se pierde', async () => {
    await ready(await open());
    vi.useFakeTimers();
    press('Potencia, mínimo', 'ArrowRight');
    fireEvent.click(screen.getByText('Naked'));
    act(() => void vi.runAllTimers());
    expect(location.search).toBe('?tipo=naked&potencia=5-');
  });

  it('mover un lado no quita el límite escrito en el otro', async () => {
    await ready(await open('?precio=-35000'));
    fireEvent.click(
      screen.getByText('Precio de nueva', { selector: 'summary' }),
    );
    vi.useFakeTimers();
    press('Precio de nueva, mínimo', 'ArrowRight');
    act(() => void vi.runAllTimers());
    expect(location.search).toBe('?precio=500-35000');
    // En cambio, llevar el control hasta su tope significa que no hay límite.
    press('Precio de nueva, mínimo', 'ArrowLeft');
    press('Precio de nueva, máximo', 'ArrowLeft');
    press('Precio de nueva, máximo', 'ArrowRight');
    act(() => void vi.runAllTimers());
    expect(location.search).toBe('?precio=-35000');
  });
});

it('avisa de las que no tienen el dato que se pide', async () => {
  await ready(await open('?peso=-400'));
  expect(total()).toBe('59 motos');
  expect(screen.getByText('A otra le falta el dato de peso.')).toBeTruthy();
});

it('sin resultados, ofrece quitar el filtro que los devuelve', async () => {
  await ready(await open('?tipo=naked&velocidad=200-'));
  expect(screen.getByText('Ninguna moto cumple todo')).toBeTruthy();
  // La velocidad de estas motos no se conoce, y el aviso lo tiene que decir.
  expect(
    screen.getByText('A otras 20 les falta el dato de velocidad máxima.'),
  ).toBeTruthy();
  // Quitar el tipo no serviría de nada, porque ninguna tiene velocidad.
  expect(screen.queryByRole('button', { name: /Quitar «Naked»/ })).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: /Quitar «Velocidad máxima.*\(20\)/ }),
  );
  expect(total()).toBe('20 motos');
});

// Prometer que basta con quitar uno, sin decir cuál, deja sin salida.
it('si no basta con quitar un filtro, no lo propone', async () => {
  const container = await open('?velocidad=200-&precio=-100');
  await ready(container);
  expect(
    screen.getByText(
      'Prueba a quitar varios filtros o a escribirlo de otra forma.',
    ),
  ).toBeTruthy();
  expect(container.querySelector('.empty ul')).toBeNull();
});

// Un enlace mal escrito no debe dejar la página sin lista ni filtros.
it.each(['tipo=constructor', 'energia=toString', 'carnet=valueOf'])(
  'con ?%s no sale ninguna moto, pero se puede quitar',
  async (search) => {
    const container = await open(`?${search}`);
    await ready(container);
    expect(total()).toBe('0 motos');
    expect(container.textContent).not.toMatch(/NaN|native code/);
    fireEvent.click(screen.getByRole('button', { name: /^Quitar «/ }));
    expect(total()).toBe('60 motos');
  },
);

it('la tabla ordena por el título que se pulsa', async () => {
  await ready(await open());
  fireEvent.click(screen.getByRole('radio', { name: 'Tabla' }));
  fireEvent.click(screen.getByRole('button', { name: /^Potencia/ }));
  expect(location.search).toBe('?orden=potencia&vista=tabla');
  const [, first] = screen.getAllByRole('row');
  expect(first?.textContent).toContain('Modelo 59');
  const header = screen.getByRole('columnheader', { name: /^Potencia/ });
  expect(header.getAttribute('aria-sort')).toBe('descending');
  // Pulsarlo otra vez vuelve al orden de la lista.
  fireEvent.click(screen.getByRole('button', { name: /^Potencia/ }));
  expect(location.search).toBe('?vista=tabla');
});

it('ordena las tarjetas con el desplegable', async () => {
  await ready(await open());
  fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por' }), {
    target: { value: 'peso' },
  });
  expect(location.search).toBe('?orden=peso');
  expect(cards()[0]?.textContent).toBe('Honda Modelo 1');
});

it('una búsqueda escrita usa el buscador y se combina con los filtros', async () => {
  await ready(await open('?q=naked&marca=Honda'));
  await vi.waitFor(() => expect(total()).toBe('10 naked'));
  expect(screen.getByRole('heading', { level: 2, name: 'naked' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar «naked»' }));
  expect(location.search).toBe('?marca=Honda');
  expect(total()).toBe('30 motos');
});

it('una búsqueda empieza por la que mejor encaja, no por la más matriculada', async () => {
  await ready(await open('?q=la mas potente'));
  await vi.waitFor(() =>
    expect(cards()[0]?.textContent).toBe('Honda Modelo 59'),
  );
});

it('una comparación escrita en el buscador lleva al comparador', async () => {
  const replace = vi.spyOn(location, 'replace').mockReturnValue();
  const referrer = vi
    .spyOn(document, 'referrer', 'get')
    .mockReturnValue(`${location.origin}/motos/`);
  await open('?q=modelo 1 vs modelo 2');
  await vi.waitFor(() =>
    expect(replace).toHaveBeenCalledWith(
      '/comparar/?q=modelo%201%20vs%20modelo%202',
    ),
  );
  referrer.mockRestore();
  replace.mockRestore();
});

it('si el catálogo no carga, se puede reintentar', async () => {
  const fetch = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValue(Response.json(toColumns(catalog)));
  await open('?tipo=naked', {}, fetch);
  expect((await screen.findByRole('alert')).textContent).toContain('catálogo');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  await vi.waitFor(() => expect(total()).toBe('20 motos'));
});

// El recuento ya se ve, y sin aviso el hueco del mapa parecería que sigue cargando.
it('si el mapa se queda sin catálogo, se puede reintentar', async () => {
  const fetch = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValue(new Response(null, { status: 503 }));
  await open('?vista=mapa', {}, fetch);
  expect((await screen.findByRole('alert')).textContent).toContain('catálogo');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
});

it('si no se descarga el programa del mapa, se avisa en su sitio', async () => {
  vi.doMock('~/map/map', () => {
    throw new Error('sin red');
  });
  await open('?vista=mapa');
  expect((await screen.findByRole('alert')).textContent).toContain(
    'No se ha podido cargar esta parte',
  );
  vi.doUnmock('~/map/map');
});

it('si el resto del catálogo no carga, se dice y se puede reintentar', async () => {
  const fetch = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValue(Response.json(toColumns(catalog)));
  await open('', {}, fetch);
  const retry = await screen.findByRole('button', { name: 'Reintentar' });
  expect(screen.getByRole('alert').textContent).toMatch(/cargar el resto/);
  expect(cards()).toHaveLength(24);
  // El botón de siempre no haría nada, porque no hay más motos que enseñar.
  expect(screen.queryByRole('button', { name: 'Ver más motos' })).toBeNull();
  fireEvent.click(retry);
  await vi.waitFor(() => expect(cards()).toHaveLength(24));
});

// Se reconocen por su principio: si cambia en `recommend.ts`, hay que cambiarlo también en el
// explorador.
it('las frases que repiten el recuento o las primeras motos no se escriben', async () => {
  for (const [search, rest] of [
    ['naked', ''],
    ['naked que gaste poco', 'Primero, las de menos consumo.'],
  ] as const) {
    const container = await open(`?q=${search}`);
    await vi.waitFor(() => expect(total()).toBe('20 naked'));
    const said = container.querySelector('.summary')?.textContent;
    expect(said).toContain(rest);
    expect(said).not.toMatch(/motos cumplen|La que mejor encaja|Después/);
    cleanup();
  }
});

// La respuesta se redacta para la lista entera y en su orden. Al filtrar, diría «en 12 de las 12
// primeras» con menos motos, o «Estas son las que más se acercan» sin ninguna.
it.each([
  [
    'naked que gaste poco',
    '',
    /^Primero, las de menos consumo\.$/,
    /no descarta.*Falta/,
  ],
  [
    'naked que gaste poco',
    '&marca=Honda',
    /^Primero[^.]*\.$/,
    /no descarta[^.]*\.$/,
  ],
  ['naked que gaste poco', '&orden=potencia', /^$/, /Consumo bajo$/],
  ['naked de mas de 200 cv', '', /ninguna moto cumple.*Estas son/, /200/],
  ['naked de mas de 200 cv', '&marca=Honda', /cumple[^.]*\.$/, /200/],
  ['naked de mas de 200 cv', '&orden=potencia', /cumple.*Estas/, /200/],
])(
  '«%s%s» solo dice lo que es cierto de esa lista',
  async (search, rest, said, explained) => {
    const container = await open(`?q=${search}${rest}`);
    await vi.waitFor(() => expect(total()).toMatch(/moto|naked/));
    const texts = (selector: string) =>
      [...container.querySelectorAll(selector)]
        .map(({ textContent }) => textContent)
        .join(' ');
    // La respuesta va a la vista, y el cálculo, plegado.
    expect(texts('.summary > p')).toMatch(said);
    expect(texts('.summary details')).toMatch(explained);
  },
);

// El recuento incluye las motos que solo se acercan, y sin esta frase parecería que todas sirven.
it('si alguna moto no cumple todo, se ve cuántas lo cumplen', async () => {
  await ready(await open('?q=naked de mas de 115 cv'));
  expect(
    (await screen.findByText('1 moto cumple todo lo que pides.')).className,
  ).toBe('');
  expect(total()).not.toBe('1 moto');
});

// Esta frase avisa de que falta algo, y el recuento de arriba no lo dice.
it('si no se ha entendido todo, se ve', async () => {
  await ready(await open('?q=naked zxqwv'));
  expect((await screen.findByText(/que se han entendido\.$/)).className).toBe(
    '',
  );
});

// Sin unirlas, saldrían dos cajas seguidas, «No se ha entendido» y «Ninguna moto cumple todo».
it('una búsqueda sin ninguna moto se explica en una sola caja', async () => {
  const container = await open('?q=xyzzy');
  expect(
    await screen.findByRole('heading', {
      name: 'No se ha entendido la búsqueda',
    }),
  ).toBeTruthy();
  expect(container.querySelector('.empty')?.textContent).toContain(
    'Puedes indicar la cilindrada',
  );
  expect(container.querySelector('.summary')?.textContent).toBe('');
  // No hay nada que filtrar ni que ordenar.
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(container.textContent).not.toMatch(/cumple todo|usa los filtros/);
  // El recuento es lo que anuncian los lectores de pantalla.
  expect(total()).toBe('0 motos. No se ha entendido la búsqueda.');
});

// Un «0» haría creer que no hay ninguna, cuando todavía no se sabe.
it('el panel no dice cuántas motos hay hasta que llega el catálogo', async () => {
  isWide = false;
  await open('', {}, () => new Promise(() => {}));
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
  const panel = within(await screen.findByRole('dialog', { name: 'Filtros' }));
  fireEvent.click(panel.getByText('Naked'));
  expect(panel.getByRole('button', { name: 'Ver motos' })).toBeTruthy();
});

it('desmarcar y volver a marcar una opción deja los filtros de la lista', async () => {
  await ready(await open('', { tipo: ['sport', 'naked'] }));
  fireEvent.click(screen.getByText('Deportiva', { selector: 'label span' }));
  expect(location.search).toBe('?tipo=naked');
  fireEvent.click(screen.getByText('Deportiva', { selector: 'label span' }));
  expect(location.search).toBe('');
});

it('en una lista se puede volver a sus filtros', async () => {
  await ready(await open('', { tipo: ['naked'] }));
  const back = () =>
    screen.queryByRole('button', { name: 'Volver a los de la lista' });
  expect(back()).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Naked' }));
  expect(total()).toBe('60 motos');
  fireEvent.click(back() as HTMLElement);
  expect(total()).toBe('20 motos');
  expect(location.search).toBe('');
  expect(back()).toBeNull();
});

// Al quitar la marca, el título seguiría diciendo «Motos Yamaha» encima del catálogo entero.
it('en la página de una marca, la marca no se puede quitar', async () => {
  await ready(await open('?tipo=naked', { marca: ['Yamaha'] }));
  expect(total()).toBe('10 motos');
  expect(screen.queryByRole('button', { name: 'Quitar Yamaha' })).toBeNull();
  expect(screen.queryByText('Marca', { selector: 'summary' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Naked' }));
  expect(total()).toBe('30 motos');
  expect(location.search).toBe('');
});

// Quien ya ha dicho su estatura no tiene por qué saber qué altura de asiento le va bien.
it('con la estatura guardada se ofrecen las motos a las que se llega', async () => {
  localStorage.setItem('stature', '170');
  await ready(await open());
  fireEvent.click(
    screen.getByRole('button', { name: /^Solo a las que llegas con 1,70/ }),
  );
  expect(location.search).toBe(`?asiento=-${reachableSeat(170)}`);
  expect(
    screen.queryByRole('button', { name: /^Solo a las que llegas/ }),
  ).toBeNull();
});

it('el catálogo entero no tiene filtros a los que volver', async () => {
  await ready(await open('?tipo=naked'));
  expect(screen.queryByRole('button', { name: /^Volver/ })).toBeNull();
});

// Con la cabecera, en un móvil no cabría ninguna moto. La página la oculta mientras lleva
// `data-searching`.
it('la cabecera de la página deja el sitio a una búsqueda y vuelve al quitarla', async () => {
  const isSearching = () =>
    document.documentElement.hasAttribute('data-searching');
  await ready(await open('?q=naked'));
  expect(isSearching()).toBe(true);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Quitar «naked»' }),
  );
  expect(isSearching()).toBe(false);
});

// Sin su sitio reservado, la respuesta empujaría la lista hacia abajo.
it('mientras se busca, ya se ve dónde irá la respuesta', async () => {
  const container = await open('?q=naked');
  const place = container.querySelector('.summary');
  expect(place?.textContent).toBe('Buscando las motos que mejor encajan…');
  await vi.waitFor(() => expect(place?.textContent).not.toContain('Buscando'));
  expect(container.querySelector('.summary')).toBe(place);
});

it('en pantallas estrechas, los filtros se abren en un panel', async () => {
  isWide = false;
  await ready(await open());
  expect(screen.queryByRole('checkbox')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
  const panel = within(await screen.findByRole('dialog', { name: 'Filtros' }));
  fireEvent.click(panel.getByText('Naked'));
  expect(panel.getByRole('button', { name: 'Ver 20 motos' })).toBeTruthy();
});

// Con el panel abierto no se ve la lista, y sin el aviso parecería que el catálogo tiene pocas motos.
it('el panel de filtros avisa de las motos que se descartan sin conocer el dato', async () => {
  isWide = false;
  await ready(await open('?peso=-300'));
  fireEvent.click(screen.getByRole('button', { name: /^Filtros/ }));
  const panel = within(await screen.findByRole('dialog', { name: 'Filtros' }));
  expect(panel.getByText('A otra le falta el dato de peso.')).toBeTruthy();
});

it('entre muchas marcas se puede buscar sin tildes', async () => {
  const many = catalog.map((bike, index) => ({
    ...bike,
    brand: index ? `Marca ${index}` : 'Mondiál',
  }));
  await ready(await open('', {}, async () => Response.json(toColumns(many))));
  unfold('Marca');
  const field = screen.getByRole('searchbox', { name: 'Buscar en marca' });
  expect(screen.queryAllByRole('checkbox', { name: /^Marca/ })).toHaveLength(7);
  fireEvent.change(field, { target: { value: 'mondial' } });
  expect(screen.getByRole('checkbox', { name: /^Mondiál/ })).toBeTruthy();
  fireEvent.change(field, { target: { value: 'zzz' } });
  expect(screen.getByText('No hay ninguna con ese nombre.')).toBeTruthy();
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ver las 60' }));
  expect(screen.queryAllByRole('checkbox', { name: /^Marca/ })).toHaveLength(
    59,
  );
});

// Si la lista se reordena al marcar, la siguiente pulsación cae en otra opción.
it('las opciones no cambian de sitio al marcarlas ni al filtrar', async () => {
  // Cada marca tiene menos motos que la anterior y, salvo la primera, más deportivas.
  const many = Array.from({ length: 15 }, (_, brand) =>
    Array.from({ length: 16 - brand }, (_, index) => ({
      ...(catalog[0] as IndexedBike),
      id: `${brand}-${index}`,
      brand: `Marca ${brand}`,
      category: brand === 14 || (brand && index < brand) ? 'sport' : 'naked',
    })),
  ).flat() as IndexedBike[];
  vi.stubGlobal('fetch', async () => Response.json(toColumns(many)));
  const { bikes, facets } = select(many, {});
  const { container } = render(
    <View
      baseUrl="/"
      indexUrl="/c.json"
      initial={{ bikes: bikes.slice(0, 24), total: bikes.length, facets }}
    />,
  );
  await ready(container);
  unfold('Marca');
  const brands = () =>
    screen
      .getAllByRole('checkbox', { name: /^Marca/ })
      .map((box) =>
        box.closest('label')?.querySelector(':scope > span:last-of-type'),
      )
      .map((name) => name?.textContent);
  const mark = (name: string) =>
    fireEvent.click(screen.getByText(name, { selector: 'label *' }));
  const before = brands();
  expect(before).toHaveLength(8);
  mark('Marca 5');
  expect(location.search).toBe('?marca=Marca%205');
  expect(brands()).toEqual(before);
  // Con otro tipo cambian los recuentos, pero no el orden.
  mark('Deportiva');
  expect(brands().slice(0, 7)).toEqual(before.slice(1));
  // Una elegida que no cabe entre las primeras se enseña detrás.
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en marca' }), {
    target: { value: 'marca 14' },
  });
  mark('Marca 14');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en marca' }), {
    target: { value: '' },
  });
  expect(brands().at(-1)).toBe('Marca 14');
});

// El precio es una tarifa de Países Bajos. Sin la aclaración, parecería el de España.
it.each(['?precio=-6000', '?orden=precio', '?q=la mas barata'])(
  'con %s se explica de dónde sale el precio',
  async (search) => {
    await ready(await open(search));
    expect(
      await screen.findByText(/Tarifa en Países Bajos/, {
        selector: '.unknown',
      }),
    ).toBeTruthy();
  },
);

it('sin pedir el precio no se explica', async () => {
  const container = await open('?tipo=naked');
  await ready(container);
  expect(container.querySelector('.found')?.textContent).not.toContain(
    'Países Bajos',
  );
});

it('la búsqueda queda escrita en el buscador hasta que se quita', async () => {
  const field = document.createElement('input');
  field.id = 'buscar';
  document.body.append(field);
  await ready(await open('?q=naked'));
  expect(field.value).toBe('naked');
  fireEvent.click(
    await screen.findByRole('button', { name: 'Quitar «naked»' }),
  );
  expect(field.value).toBe('');
  field.remove();
});

it('al volver de una ficha recupera las motos que se veían y su altura', async () => {
  history.replaceState({ shown: 96, scrollY: 900 }, '', '/catalogo/');
  vi.stubGlobal('fetch', async () => Response.json(toColumns(catalog)));
  const { bikes, facets } = select(catalog, {});
  const { container } = render(
    <View
      baseUrl="/"
      indexUrl="/c.json"
      initial={{ bikes: bikes.slice(0, 24), total: 60, facets }}
    />,
  );
  await ready(container);
  expect(cards()).toHaveLength(60);
  await vi.waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 900));
});

it('Atrás recupera la altura y las motos cargadas que había antes de filtrar', async () => {
  await ready(await open());
  fireEvent.click(screen.getByRole('button', { name: 'Ver más motos' }));
  vi.stubGlobal('scrollY', 900);
  const { length } = history;
  fireEvent.click(screen.getByText('Naked'));
  expect(history.length).toBe(length + 1);
  expect(cards()).toHaveLength(20);
  history.back();
  await vi.waitFor(() => expect(scrollTo).toHaveBeenLastCalledWith(0, 900));
  expect(cards()).toHaveLength(60);
});

// La lista nueva es más corta, y sin esto se vería su final o el pie de la página.
it('al filtrar desde abajo se vuelve al principio de la lista', async () => {
  const container = await open();
  await ready(container);
  const top = container.querySelector('.explorer') as HTMLElement;
  const jump = vi.spyOn(top, 'scrollIntoView');
  fireEvent.click(screen.getByText('Naked'));
  // Con el principio a la vista, la página no se mueve.
  expect(jump).not.toHaveBeenCalled();
  vi.spyOn(top, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, -3000, 0, 0),
  );
  fireEvent.click(screen.getByText('Deportiva'));
  expect(jump).toHaveBeenCalledTimes(1);
});

// Sin marcar, parecería que la moto no está apartada, y al pulsar se quitaría.
it.each([
  ['filtrar', () => screen.getByText('Naked')],
  ['cargar más', () => screen.getByRole('button', { name: 'Ver más motos' })],
  ['pasar a la tabla', () => screen.getByRole('radio', { name: 'Tabla' })],
])('al %s, las motos apartadas siguen marcadas', async (_, control) => {
  localStorage.setItem(
    'garage',
    JSON.stringify(['m0', 'm57'].map((id) => ({ id, name: id }))),
  );
  const container = await open();
  await ready(container);
  fireEvent.click(control());
  const parked = container.querySelectorAll<HTMLElement>(
    '[data-compare=m0], [data-compare=m57]',
  );
  expect(parked.length).toBeGreaterThan(0);
  for (const { ariaPressed } of parked) expect(ariaPressed).toBe('true');
});
