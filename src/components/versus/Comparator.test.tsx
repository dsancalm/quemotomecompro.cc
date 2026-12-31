// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { toColumns } from '~/columns';
import { testBikes } from '~/search/testBikes';
import type Comparator from './Comparator';

const featured = testBikes.slice(0, 2);
let View: typeof Comparator;
beforeEach(async () => {
  // El catálogo se guarda en el módulo. Con uno nuevo, cada test parte de cero.
  vi.resetModules();
  View = (await import('./Comparator')).default;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function open(
  search = '',
  fetch: (url: string) => Promise<Response> = async (url) => {
    if (url === '/c.json') return Response.json(toColumns(testBikes));
    const bike = testBikes.find(({ id }) => url === `/motos/${id}.json`);
    return bike ? Response.json(bike) : new Response(null, { status: 404 });
  },
) {
  vi.stubGlobal('fetch', fetch);
  history.replaceState(null, '', `/comparar/${search}`);
  render(
    <View baseUrl="/" indexUrl="/c.json" featured={featured}>
      <p>Las dudas de siempre</p>
    </View>,
  );
}
const compared = async () =>
  within(await screen.findByRole('list', { name: 'Motos comparadas' }))
    .getAllByRole('heading', { level: 3 })
    .map(({ textContent }) => textContent);
const Z900 = 'kawasaki-z900-2025';
const CB650R = 'honda-cb650r-2019';

it('compara las motos de la dirección y destaca cuál elegir', async () => {
  open(`?id=${Z900}&id=${CB650R}&id=${Z900}&id=no-existe`);
  expect(await compared()).toEqual(['Kawasaki Z900', 'Honda CB650R']);
  expect(document.title).toBe('Z900 o CB650R');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Z900 o CB650R',
  );
  // Cada consejo va junto a su moto. Si se cruzaran, la página recomendaría la otra.
  const lanes = screen.getAllByRole('listitem').map((lane) => lane.textContent);
  expect(lanes[0]).toMatch(/Z900.*Elígela si buscas .*más potencia/);
  expect(lanes[1]).toMatch(/CB650R/);
  expect(screen.getByRole('table', { name: 'Todos los datos' })).toBeTruthy();
});

// El catálogo pesa cien veces más que dos motos, y en un móvil lento se esperaría por él.
it('un enlace con las motos se ve sin esperar al catálogo', async () => {
  open(`?q=z900 vs cb650r&id=${Z900}&id=${CB650R}`, async (url) => {
    if (url === '/c.json') return new Promise(() => {});
    return Response.json(testBikes.find(({ id }) => url.includes(id)));
  });
  expect(await compared()).toEqual(['Kawasaki Z900', 'Honda CB650R']);
});

// Quien pregunta espera la respuesta en grande, y una sola vez.
it('contesta en grande a lo que se pregunta', async () => {
  open('?q=z900 2025 vs cb650r cual pesa mas');
  await compared();
  const said = [...document.querySelectorAll('.versus .verdict')].map(
    ({ textContent }) => textContent,
  );
  expect(said[0]).toMatch(/^La que más pesa es la Z900/);
  expect(said[1]).toMatch(/^Elígela si buscas /);
  expect(document.querySelector('.notices')?.textContent).not.toMatch(
    /La que más pesa|Elige/,
  );
});

// Se copia para enviarlo, y quien lo recibe tiene que saber de qué motos habla y poder abrirlas.
it('el resumen se copia con los nombres y el enlace', async () => {
  const writeText = vi
    .fn<(text: string) => Promise<void>>()
    .mockResolvedValueOnce()
    .mockRejectedValue(new Error('Sin permiso'));
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  open(`?id=${Z900}&id=${CB650R}`);
  await compared();
  fireEvent.click(screen.getByRole('button', { name: 'Copiar resumen' }));
  const button = await screen.findByRole('button', { name: 'Copiado' });
  const [title, ...lines] = (writeText.mock.calls[0]?.[0] ?? '').split('\n');
  expect(title).toBe('Z900 o CB650R');
  expect(lines[0]).toMatch(/^La Z900 da \d+ CV más/);
  expect(lines.at(-1)).toBe(location.href);

  fireEvent.click(button);
  expect(await screen.findByText(/^No se ha podido copiar/)).toBeTruthy();
});

// Si falta una moto de las que se han enviado, quien abre el enlace tiene que saberlo antes de comparar.
it.each([
  [[Z900, 'no-existe'], /ya no está en el catálogo/],
  [testBikes.slice(0, 5).map(({ id }) => id), /lleva 5 motos/],
])('avisa en la cabecera de lo que falta del enlace', async (ids, warning) => {
  open(`?${ids.map((id) => `id=${id}`).join('&')}`);
  await compared();
  expect(document.querySelector('header')?.textContent).toMatch(warning);
});

// Un enlace antiguo o una dirección escrita a mano pueden llevar una búsqueda, y el comparador saldría
// vacío y sin explicación.
it('lo que no es una comparación lo responde el catálogo', async () => {
  const replace = vi
    .spyOn(location, 'replace')
    .mockImplementation(() => undefined);
  open('?q=naked para el A2');
  await vi.waitFor(() =>
    expect(replace).toHaveBeenCalledWith('/catalogo/?q=naked%20para%20el%20A2'),
  );
});

// Si una de las motos no se reconoce o está repetida, el comparador enseña solo la otra. Sin un aviso,
// parecería que la comparación ha fallado.
it('dice por qué solo se ve una moto', async () => {
  open('?q=z900 2025 vs motoinventada 500');
  expect(await compared()).toEqual(['Kawasaki Z900']);
  expect(screen.getByText(/«motoinventada 500»/)).toBeTruthy();
  cleanup();
  open('?q=cb650r vs cb650r');
  await compared();
  expect(screen.getByText(/la misma moto más de una vez/)).toBeTruthy();
});

it('avisa si una moto del enlace ya no está en el catálogo', async () => {
  const gone = 'Alguna moto de este enlace ya no está en el catálogo.';
  open(`?id=${CB650R}&id=no-existe`);
  expect(await compared()).toEqual(['Honda CB650R']);
  expect(screen.getByText(gone)).toBeTruthy();
  cleanup();
  open('?id=no-existe');
  expect(await screen.findByText(gone)).toBeTruthy();
  cleanup();
  open(`?id=${CB650R}`);
  await compared();
  expect(screen.queryByText(gone)).toBeNull();
});

it('entiende una comparación escrita', async () => {
  open('?q=z900 2025 vs cb650r');
  expect(await compared()).toEqual(['Kawasaki Z900', 'Honda CB650R']);
});

// Los enlaces antiguos llevan los identificadores y el texto, y «z900» a secas puede ser otra generación.
it('los identificadores tienen prioridad sobre el texto, salvo que falte alguno', async () => {
  open(`?q=z900 2025 vs cb650r&id=${CB650R}&id=kawasaki-z900-2017`);
  expect(await compared()).toEqual(['Honda CB650R', 'Kawasaki Z900']);
  cleanup();
  open(`?q=z900 2025 vs cb650r&id=${CB650R}&id=no-existe`);
  expect(await compared()).toEqual(['Kawasaki Z900', 'Honda CB650R']);
});

// Los nombres pueden ser de motos que el buscador ya no conoce. Se enseña lo que queda de la comparativa,
// y no el catálogo.
it('si los nombres no bastan, enseña las motos que siguen en el catálogo', async () => {
  const replace = vi
    .spyOn(location, 'replace')
    .mockImplementation(() => undefined);
  open(`?q=motoinventada&id=${CB650R}&id=no-existe`);
  expect(await compared()).toEqual(['Honda CB650R']);
  expect(screen.getByText(/ya no está en el catálogo/)).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
});

it('sin motos en la dirección, empieza con las que se han apartado', async () => {
  localStorage.setItem('garage', JSON.stringify([{ id: CB650R, name: 'x' }]));
  open();
  expect(await compared()).toEqual(['Honda CB650R']);
});

// Cada mes salen motos del catálogo. Si la barra conservara una, dejaría de seguir a la comparativa.
it('la barra olvida las motos que ya no están en el catálogo', async () => {
  const parked = [CB650R, 'no-existe'].map((id) => ({ id, name: 'x' }));
  localStorage.setItem('garage', JSON.stringify(parked));
  open();
  expect(await compared()).toEqual(['Honda CB650R']);
  expect(location.search).toBe(`?id=${CB650R}`);
  expect(JSON.parse(localStorage.getItem('garage') ?? '')).toHaveLength(1);
});

it('una comparación escrita no se cambia por las motos que se han apartado', async () => {
  const parked = [{ id: 'kawasaki-z900-2017', name: 'x' }];
  localStorage.setItem('garage', JSON.stringify(parked));
  open('?q=z900 2025 vs cb650r');
  expect(await compared()).toEqual(['Kawasaki Z900', 'Honda CB650R']);
});

// Si no se guardara, al volver al catálogo a por una tercera moto la barra estaría vacía y la
// comparativa se perdería.
it('guarda en la barra la comparativa abierta desde la propia web', async () => {
  const from = (referrer: string) =>
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer);
  const parked = () =>
    JSON.parse(localStorage.getItem('garage') ?? '[]').map(
      ({ id }: { id: string }) => id,
    );
  const versus = `?id=${Z900}&id=${CB650R}`;
  from('https://otra.web/');
  open(versus);
  await compared();
  expect(parked()).toEqual([]);
  cleanup();
  from(`${location.origin}/motos/${Z900}/`);
  open(`?id=${Z900}`);
  await compared();
  expect(parked()).toEqual([]);
  cleanup();
  open(versus);
  await compared();
  await waitFor(() => expect(parked()).toEqual([Z900, CB650R]));
  cleanup();
  // El enlace «Compararlas» también se puede pulsar en la ficha de una moto que ya está en la barra.
  localStorage.setItem('garage', JSON.stringify([{ id: Z900, name: 'x' }]));
  open(versus);
  await compared();
  await waitFor(() => expect(parked()).toEqual([Z900, CB650R]));
  cleanup();
  // Las motos que ya se habían elegido no se pierden.
  const own = [{ id: 'yamaha-mt-07-2021', name: 'x' }];
  localStorage.setItem('garage', JSON.stringify(own));
  open(versus);
  await compared();
  expect(parked()).toEqual(['yamaha-mt-07-2021']);
});

it('se añade una moto por su nombre y se quita con su botón', async () => {
  open(`?id=${CB650R}`);
  await compared();
  const field = screen.getByRole('combobox', { name: 'Añadir otra moto' });
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: 'z900' } });
  fireEvent.keyDown(field, { key: 'ArrowDown' });
  // La moto que ya está en la comparativa no se vuelve a ofrecer.
  const [option] = await screen.findAllByRole('option');
  fireEvent.click(option as HTMLElement);
  await vi.waitFor(async () => expect(await compared()).toHaveLength(2));
  expect(new URLSearchParams(location.search).getAll('id')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: /^Quitar Honda CB650R/ }));
  await vi.waitFor(async () =>
    expect(await compared()).toEqual(['Kawasaki Z900']),
  );
});

// Los controles se dibujan de nuevo con cada moto. Sin esto, quien usa el teclado volvería al principio
// de la página después de cada una.
it('al añadir o quitar motos, el foco pasa al siguiente control', async () => {
  const pick = async (name: string) => {
    const field = screen.getByRole('combobox');
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: name } });
    fireEvent.keyDown(field, { key: 'ArrowDown' });
    const [option] = await screen.findAllByRole('option');
    fireEvent.click(option as HTMLElement);
  };
  const remove = () => {
    const [button] = screen.getAllByRole('button', { name: /^Quitar/ });
    fireEvent.click(button as HTMLElement);
  };
  const isOnRemove = () =>
    vi.waitFor(() =>
      expect(document.activeElement?.getAttribute('aria-label')).toMatch(
        /^Quitar/,
      ),
    );
  const isOnField = () =>
    vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('combobox')),
    );
  const ids = testBikes.slice(0, 3).map(({ id }) => `id=${id}`);
  open(`?${ids.join('&')}`);
  await compared();
  expect(document.activeElement).toBe(document.body);

  await pick('a');
  await vi.waitFor(async () => expect(await compared()).toHaveLength(4));
  await isOnRemove();
  for (const left of [3, 2, 1]) {
    remove();
    await vi.waitFor(async () => expect(await compared()).toHaveLength(left));
    await isOnRemove();
  }
  remove();
  await screen.findByText('Las dudas de siempre');
  await isOnField();
  await pick('z900');
  await compared();
  await isOnField();
});

it('con una sola moto, el lector de pantalla dice cuál y qué falta', async () => {
  open(`?id=${CB650R}`);
  await compared();
  expect(screen.getByRole('status').textContent).toBe(
    'CB650R elegida. Añade otra para comparar',
  );
});

it('con cuatro motos ya no ofrece añadir otra', async () => {
  const ids = testBikes.slice(0, 5).map(({ id }) => `id=${id}`);
  open(`?${ids.join('&')}`);
  expect(await compared()).toHaveLength(4);
  expect(screen.queryByRole('combobox')).toBeNull();
});

it('sin ninguna moto propone comparativas, y al quitar la última también', async () => {
  open(`?id=${CB650R}`);
  await compared();
  expect(screen.queryByText('Las dudas de siempre')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Quitar Honda CB650R/ }));
  expect(await screen.findByText('Las dudas de siempre')).toBeTruthy();
  expect(document.title).toBe('Comparador de motos');
});

it('si el catálogo no carga, se puede reintentar', async () => {
  open(
    `?id=${CB650R}`,
    vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValue(Response.json(toColumns(testBikes))),
  );
  expect((await screen.findByRole('alert')).textContent).toContain('catálogo');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await compared()).toEqual(['Honda CB650R']);
});

// La comparativa se ve antes que el catálogo, que tarda más con una conexión lenta.
it('se puede quitar una moto antes de que llegue el catálogo', async () => {
  open(`?id=${Z900}&id=${CB650R}`, (url) => {
    const bike = testBikes.find(({ id }) => url === `/motos/${id}.json`);
    return bike
      ? Promise.resolve(Response.json(bike))
      : new Promise<Response>(() => {});
  });
  await compared();
  fireEvent.click(screen.getByRole('button', { name: /^Quitar Honda CB650R/ }));
  expect(await compared()).toEqual(['Kawasaki Z900']);
  expect(location.search).not.toContain(CB650R);
});
