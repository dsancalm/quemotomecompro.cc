// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toColumns } from '~/columns';
import { testBikes } from '~/search/testBikes';
import Finder from './Finder';

const catalog = toColumns(
  testBikes.filter(({ id }) =>
    ['kawasaki-z900-2025', 'honda-cb650r-2019'].includes(id),
  ),
);

function search(query: string) {
  fireEvent.focus(screen.getByRole('textbox'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: query } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
}

function start(
  fetch: () => Promise<Response> = async () => Response.json(catalog),
) {
  vi.stubGlobal('fetch', fetch);
  render(<Finder indexUrl="/c.json" baseUrl="/base/" />);
}

afterEach(() => {
  cleanup();
  history.replaceState(null, '', '/');
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('Finder', () => {
  it('enlaza la ficha encontrada y descarga el catálogo una sola vez', async () => {
    const fetch = vi.fn(async () => Response.json(catalog));
    start(fetch);
    search('z900');
    const link = await screen.findByRole('link', { name: 'Kawasaki Z900' });
    expect(link.getAttribute('href')).toBe('/base/motos/kawasaki-z900-2025/');
    search('kawasaki');
    await screen.findByRole('list', { name: 'Motos recomendadas' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('avisa si el catálogo no carga y se recupera al reintentar', async () => {
    const fetch = vi
      .fn<() => Promise<Response>>()
      // El catálogo se solicita al enfocar la caja y al buscar.
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValue(Response.json(catalog));
    start(fetch);
    search('z900');
    await screen.findByText(/No se ha podido cargar/);
    search('z900');
    expect(
      await screen.findByRole('link', { name: 'Kawasaki Z900' }),
    ).toBeTruthy();
    expect(screen.queryByText(/No se ha podido cargar/)).toBeNull();
  });

  it('al buscar sin escribir nada, lleva al campo', () => {
    start();
    search('  ');
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
    expect(location.search).toBe('');
  });

  it('al volver a la portada quita el aviso de fallo', async () => {
    start(async () => new Response(null, { status: 503 }));
    search('z900');
    await screen.findByText(/No se ha podido cargar/);
    history.replaceState(null, '', '/');
    fireEvent.popState(window);
    expect(screen.queryByText(/No se ha podido cargar/)).toBeNull();
  });

  // Safari guarda la página completa al salir y la recupera desplazada al principio.
  it('al volver de una ficha en Safari, la lista sigue por donde iba', async () => {
    start();
    search('z900');
    await screen.findByRole('link', { name: 'Kawasaki Z900' });
    await vi.waitFor(() => expect(history.state?.scrollY).toBe(0));
    history.replaceState({ ...history.state, scrollY: 900 }, '');
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    const back = (persisted: boolean) =>
      dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
    back(false);
    expect(scrollTo).not.toHaveBeenCalled();
    back(true);
    expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'instant' });
  });

  it('al volver a la portada quita los resultados y su título', async () => {
    start();
    search('z900 vs cb650r');
    await screen.findByRole('table');
    expect(document.title).toBe('Z900 o CB650R');
    history.replaceState(null, '', '/');
    fireEvent.popState(window);
    await vi.waitFor(() => expect(screen.queryByRole('table')).toBeNull());
    expect(document.title).toBe('¿Qué moto me compro?');
  });

  it('no muestra los resultados de una búsqueda ya abandonada', async () => {
    let respond = (_: Response) => {};
    start(
      () =>
        new Promise((resolve) => {
          respond = resolve;
        }),
    );
    search('naked');
    // Hasta este punto, la búsqueda ni siquiera espera al catálogo.
    await screen.findByText('Buscando…');
    history.replaceState(null, '', '/');
    fireEvent.popState(window);
    respond(Response.json(toColumns(testBikes)));
    await new Promise((resolve) => setTimeout(resolve));
    expect(
      screen.queryByRole('list', { name: 'Motos recomendadas' }),
    ).toBeNull();
  });

  it('ni componer una palabra ni Mayús+Intro buscan', () => {
    start();
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'nake' } });
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(location.search).toBe('');
  });

  it('si falla la descarga anticipada, la búsqueda la repite', async () => {
    const fetch = vi
      .fn<() => Promise<Response>>()
      .mockRejectedValueOnce(new Error('sin red'))
      .mockResolvedValue(Response.json(catalog));
    start(fetch);
    fireEvent.focus(screen.getByRole('textbox'));
    await new Promise((resolve) => setTimeout(resolve));
    fireEvent.click(screen.getByRole('link', { name: 'Z900 vs CB650R' }));
    expect(await screen.findByRole('table')).toBeTruthy();
  });

  it('compara en una tabla y señala los datos que faltan', async () => {
    start();
    search('z900 vs cb650r');
    const table = await screen.findByRole('table');
    expect(table.textContent).toContain('124 CV');
    expect(table.textContent).toContain('(la mejor)');
    expect(table.textContent).toContain('Sin dato');
    expect(screen.getByText(/Comparativa de la Kawasaki Z900/)).toBeTruthy();
    // La conclusión y los datos que faltan se muestran fuera del resumen plegado.
    expect(document.querySelector('.verdict')?.textContent).toMatch(/^Elige /);
    expect(
      screen
        .getAllByText(/^Sin datos/)
        .every((line) => !line.closest('details')),
    ).toBe(true);
    // El texto que repite las cifras de la tabla sí queda plegado.
    const figures = screen.getByText(/es la más potente/);
    expect(figures.closest('details')).toBeTruthy();
  });

  it('lo que se pregunta se contesta antes que el veredicto general', async () => {
    start();
    search('z900 vs cb650r, cuál pesa menos');
    await screen.findByRole('table');
    expect(document.querySelector('.verdict')?.textContent).toMatch(
      /^Para «La más ligera» encaja mejor la Honda CB650R/,
    );
    const choice = screen.getByText(/^Elige /);
    expect(choice.closest('details')).toBeNull();
  });

  // «Elige…» podría proponer una moto que no cumple los requisitos de la búsqueda.
  it('también si todas cumplen una parte de lo que se pregunta', async () => {
    start();
    search('z900 vs cb650r de menos de 300 kg');
    await screen.findByRole('table');
    expect(document.querySelector('.verdict')?.textContent).toMatch(
      /^Las dos cumplen /,
    );
  });

  it('con varias condiciones destaca con cuál quedarse y explica el resto', async () => {
    start();
    search('z900 vs cb650r, que pese poco y con más de 100 cv');
    await screen.findByRole('table');
    const verdict = document.querySelector('.verdict')?.textContent;
    expect(verdict).toMatch(/^En conjunto, encaja mejor la [^.]+\.$/);
    const reasons = screen.getByText(/^Para «/);
    expect(reasons.textContent).not.toContain('En conjunto');
  });

  // Con letra grande, los requisitos que incumple cada moto ocupaban once líneas y desplazaban la
  // respuesta.
  it.each([
    ['con dos motos', 'z900 vs cb650r'],
    ['con cuatro', 'z900 vs cb650r vs mt07 vs v-strom 650'],
  ])(
    '%s, el titular responde y lo que no cumplen va al lado',
    async (_, bikes) => {
      start(async () => Response.json(toColumns(testBikes)));
      search(`${bikes} con carnet A2`);
      await screen.findByRole('table');
      expect(document.querySelector('.verdict')?.textContent).toMatch(
        /^Para «Carnet A2» [^:]+\.$/,
      );
      const misses = screen.getByText(/No cumple: Carnet A2/);
      expect(misses.className).toBe('');
      expect(misses.closest('details')).toBeNull();
    },
  );

  it('el título distingue dos generaciones del mismo modelo', async () => {
    history.replaceState(
      null,
      '',
      '/?q=z900 vs z900&id=kawasaki-z900-2017&id=kawasaki-z900-2025',
    );
    start(async () => Response.json(toColumns(testBikes)));
    await screen.findByRole('table');
    expect(document.title).toBe(
      'Kawasaki Z900 de 2017-2024 o Kawasaki Z900 de 2025-2026',
    );
  });

  it('dice qué motos de la comparativa no ha encontrado', async () => {
    start();
    search('z900 vs xyzabc');
    expect(await screen.findByText(/«xyzabc»/)).toBeTruthy();
    expect(screen.getByText(/al menos dos motos/)).toBeTruthy();
  });

  it('con las motos exactas en la URL no las busca por su nombre', async () => {
    history.replaceState(
      null,
      '',
      '/?q=una vs otra&id=honda-cb650r-2019&id=kawasaki-z900-2025',
    );
    start();
    const table = await screen.findByRole('table');
    expect(
      [...table.querySelectorAll('thead th')].map((name) => name.textContent),
    ).toEqual(['Honda CB650R 2019-2026', 'Kawasaki Z900 2025-2026']);
    // Al volver a pulsar Buscar se conservan las motos exactas, aunque sus nombres correspondan a
    // otras.
    search('una vs otra');
    expect(new URLSearchParams(location.search).getAll('id')).toHaveLength(2);
    search('z900');
    await screen.findByRole('list', { name: 'Motos recomendadas' });
    expect(new URLSearchParams(location.search).getAll('id')).toEqual([]);
  });

  it('una moto guardada que ha cambiado de dirección se encuentra por su nombre', async () => {
    history.replaceState(
      null,
      '',
      '/?q=Kawasaki Z900 vs Honda CB650R vs Yamaha MT-07&id=kawasaki-z900-2025&id=honda-cb650r-2019&id=yamaha-mt-07-1999',
    );
    start(async () => Response.json(toColumns(testBikes)));
    await screen.findByRole('table');
    expect(
      screen.getAllByRole('columnheader').map(({ textContent }) => textContent),
    ).toEqual([
      expect.stringContaining('Z900'),
      expect.stringContaining('CB650R'),
      expect.stringContaining('MT-07'),
    ]);
  });

  it('una dirección con más de cuatro motos compara cuatro', async () => {
    const ids = testBikes.slice(0, 5).map(({ id }) => ['id', id]);
    const asked = new URLSearchParams([['q', 'muchas'], ...ids]);
    history.replaceState(null, '', `/?${asked}`);
    start(async () => Response.json(toColumns(testBikes)));
    await screen.findByRole('table');
    expect(screen.getAllByRole('columnheader')).toHaveLength(4);
    expect(screen.queryByLabelText('Añadir otra moto')).toBeNull();
  });

  it('en los resultados se ve cuáles están ya apartadas', async () => {
    const parked = [{ id: 'kawasaki-z900-2025', name: 'Kawasaki Z900' }];
    localStorage.setItem('garage', JSON.stringify(parked));
    start();
    search('kawasaki');
    const button = await screen.findByRole('button', {
      name: 'Comparar Kawasaki Z900',
    });
    expect(button.ariaPressed).toBe('true');
  });

  it('dice qué requisito no cumple cada moto', async () => {
    start();
    search('moto de 600');
    expect(await screen.findByText(/No cumple: Cilindrada/)).toBeTruthy();
    // Si no se indicara en la tabla, parecería que son las motos solicitadas.
    fireEvent.click(screen.getByRole('radio', { name: 'Tabla' }));
    expect(
      screen.getByRole('cell', { name: /No cumple: Cilindrada/ }),
    ).toBeTruthy();
  });

  it('añade y quita motos de la comparativa, y de la barra, sin recargar', async () => {
    const parked = ['kawasaki-z900-2025', 'honda-cb650r-2019'];
    localStorage.setItem(
      'garage',
      JSON.stringify(parked.map((id) => ({ id, name: id }))),
    );
    const inTray = () =>
      JSON.parse(localStorage.garage).map(({ id }: { id: string }) => id);
    start(async () => Response.json(toColumns(testBikes)));
    search('z900 vs cb650r');
    const box = await screen.findByLabelText('Añadir otra moto');
    fireEvent.change(box, { target: { value: 'Yamaha MT07' } });
    fireEvent.click(screen.getByRole('button', { name: 'Añadir' }));
    const remove = await screen.findByRole('link', {
      name: 'Quitar Kawasaki Z900',
    });
    const ids = () => new URLSearchParams(location.search).getAll('id');
    expect(ids()).toHaveLength(3);
    const [z900, ...others] = ids();
    expect(z900).toMatch(/z900/);
    expect(others).toContain('yamaha-mt-07-2014');
    expect(inTray()).toEqual(ids());
    fireEvent.click(remove);
    await vi.waitFor(() => expect(ids()).toEqual(others));
    expect(inTray()).toEqual(others);
    // Si hay dos motos, quitar una dejaría la comparativa incompleta.
    await vi.waitFor(() =>
      expect(screen.queryByRole('link', { name: /^Quitar/ })).toBeNull(),
    );
  });

  it('de las motos que se pueden añadir, ofrece antes la más matriculada', async () => {
    start(async () => Response.json(toColumns(testBikes)));
    search('z900 vs cb650r');
    const box = await screen.findByLabelText('Añadir otra moto');
    // Un lector de pantalla solo anuncia los cambios de un aviso que ya estaba en la página.
    const status = screen.getByRole('status');
    fireEvent.change(box, { target: { value: 'xyz' } });
    expect(status.textContent).toMatch(/^No hay otra moto con ese nombre/);
    fireEvent.change(box, { target: { value: 'honda' } });
    const offered = [...document.querySelectorAll('datalist option')].map(
      (option) => option.getAttribute('value'),
    );
    expect(offered[0]).toBe('Honda SH125AD, 2012-2026, 125 cc');
    // Una moto que ya está en la comparativa no se puede repetir.
    expect(offered.join()).not.toContain('CB650R');
    // Elegir una moto de la lista la añade sin necesidad de pulsar el botón.
    fireEvent.change(box, { target: { value: offered[1] } });
    await vi.waitFor(() =>
      expect(new URLSearchParams(location.search).getAll('id')[2]).toBe(
        'honda-cb500f-2013',
      ),
    );
  });

  it('al añadir «r1» ofrece la R1 antes que otra más vendida que también lo lleva', async () => {
    start(async () =>
      Response.json(
        toColumns(
          testBikes.map((bike) =>
            bike.model === 'YZF-R125'
              ? { ...bike, registrations: 99999 }
              : bike,
          ),
        ),
      ),
    );
    search('z900 vs cb650r');
    const box = await screen.findByLabelText('Añadir otra moto');
    fireEvent.change(box, { target: { value: 'r1' } });
    expect(document.querySelector('datalist option')).toHaveProperty(
      'value',
      expect.stringMatching(/^Yamaha YZF-R1,/),
    );
  });

  it('abre sin recargar la comparativa de la barra, y solo esa vez las motos no entran rodando', async () => {
    const { dataset } = document.documentElement;
    start();
    const isFree = dispatchEvent(
      new CustomEvent('versus', {
        detail: '/?q=z900 vs cb650r&id=kawasaki-z900-2025&id=honda-cb650r-2019',
        cancelable: true,
      }),
    );
    // Si nadie gestiona el evento, la barra navega como un enlace normal.
    expect(isFree).toBe(false);
    await screen.findByRole('list', { name: 'Motos comparadas' });
    expect(new URLSearchParams(location.search).getAll('id')).toHaveLength(2);
    expect(dataset.flown).toBe('');
    search('kawasaki');
    await screen.findByRole('list', { name: 'Motos recomendadas' });
    expect(dataset.flown).toBeUndefined();
  });

  it('ordena por consumo y deja al final las que no tienen el dato', async () => {
    start(async () => Response.json(toColumns(testBikes)));
    search('naked');
    const list = await screen.findByRole('list', {
      name: 'Motos recomendadas',
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Consumo' }));
    // El botón se marca de inmediato y la lista cambia después.
    await vi.waitFor(() => {
      const values = [...list.querySelectorAll('.card')].map((card) => {
        const text = card.textContent?.match(/Consumo([\d,]+)/)?.[1];
        return text ? Number(text.replace(',', '.')) : Infinity;
      });
      expect(values).toContain(Infinity);
      expect(values).toEqual(values.toSorted((a, b) => (a < b ? -1 : 1)));
    });
  });

  it('ordenar por otra cifra no esconde aquella por la que encaja', async () => {
    start(async () => Response.json(toColumns(testBikes)));
    search('naked que gaste poco');
    fireEvent.click(await screen.findByRole('radio', { name: 'Precio' }));
    const known = testBikes.filter(({ specs }) => specs.consumptionL100Km);
    const cards = [...document.querySelectorAll('.card')].filter((card) =>
      known.some(({ id }) => card.querySelector(`[href*="${id}"]`)),
    );
    expect(cards.length).toBeGreaterThan(0);
    for (const { textContent } of cards) expect(textContent).toContain('l/100');
  });

  it('cada moto no repite lo que cumplen todas ni una cifra que ya se ve', async () => {
    start(async () => Response.json(toColumns(testBikes)));
    search('custom y mido 1,60');
    fireEvent.click(await screen.findByRole('radio', { name: 'Asiento' }));
    const text = document.querySelector('.card')?.textContent;
    expect(text?.match(/690 mm/g)).toHaveLength(1);
    expect(text).not.toMatch(/tipo custom/i);
    // Las primeras motos ya se ven por orden, por lo que esta frase solo se anuncia en el lector de
    // pantalla.
    expect(screen.getByText(/^La que mejor encaja/).className).toBe('sr-only');
  });

  it('otra búsqueda empieza por las que mejor encajan, aunque la respuesta sea igual', async () => {
    start(async () => Response.json(toColumns(testBikes)));
    search('naked');
    fireEvent.click(await screen.findByRole('radio', { name: 'Precio' }));
    search('una naked');
    await vi.waitFor(() =>
      expect(
        (screen.getByRole('radio', { name: 'Relevancia' }) as HTMLInputElement)
          .checked,
      ).toBe(true),
    );
  });

  it('en la tabla, lo que una eléctrica no tiene no pasa por un dato que falta', async () => {
    start(async () => Response.json(toColumns(testBikes)));
    search('scooter eléctrico');
    fireEvent.click(await screen.findByRole('radio', { name: 'Tabla' }));
    const row = screen.getByRole('row', { name: /CE 04/ });
    const cells = [...row.querySelectorAll('td')].map((td) => td.textContent);
    // Una eléctrica no tiene cilindrada ni consumo de gasolina. El precio sí existe, pero no se
    // conoce.
    expect(cells.filter((text) => text === 'No aplica')).toHaveLength(2);
    expect(cells.filter((text) => text === 'Sin dato')).toHaveLength(1);
  });

  it('al volver a la búsqueda, la tabla sigue con la más potente delante', async () => {
    start(async () => Response.json(toColumns(testBikes)));
    search('naked');
    fireEvent.click(await screen.findByRole('radio', { name: 'Potencia' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Tabla' }));
    cleanup();
    start(async () => Response.json(toColumns(testBikes)));
    const table = await screen.findByRole('table');
    expect(table.querySelectorAll('thead th')[1]?.textContent).toBe('CV');
    const powers = [...table.querySelectorAll('td[data-order="true"]')]
      .map((cell) => Number(cell.textContent))
      .filter(Number.isFinite);
    expect(powers.length).toBeGreaterThan(1);
    expect(powers).toEqual(powers.toSorted((a, b) => b - a));
  });

  it('busca con un ejemplo y con la tecla Intro', async () => {
    start();
    const example = screen.getByRole('link', { name: 'Z900 vs CB650R' });
    // Con Ctrl, el enlace se abre en otra pestaña.
    expect(fireEvent.click(example, { ctrlKey: true })).toBe(true);
    fireEvent.click(example);
    await screen.findByRole('table');
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'honda' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await screen.findByRole('list', { name: 'Motos recomendadas' });
  });

  it('guarda la búsqueda en la URL y la repite al abrirla', async () => {
    start();
    search('z900 vs cb650r');
    await screen.findByRole('table');
    expect(location.search).toBe('?q=z900+vs+cb650r');
    cleanup();
    start();
    await screen.findByRole('table');
  });

  it('al buscar lleva el foco a los resultados y cierra el teclado del móvil', async () => {
    start();
    const box = screen.getByRole('textbox');
    box.focus();
    search('z900 vs cb650r');
    await screen.findByRole('table');
    expect(document.activeElement?.textContent).toMatch(/^Z900 o CB650R/);
  });

  it('no busca si solo hay espacios', () => {
    start();
    search('   ');
    expect(location.search).toBe('');
  });
});
