// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testBikes } from '~/search/testBikes';
import Finder from './Finder';

const catalog = testBikes.filter(({ id }) =>
  ['kawasaki-z900-2025', 'honda-cb650r-2019'].includes(id),
);

function search(query: string) {
  fireEvent.focus(screen.getByRole('textbox'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: query } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
}

const start = () => {
  vi.stubGlobal('fetch', async () => Response.json(catalog));
  render(<Finder indexUrl="/c.json" bikesUrl="/motos/" />);
};

afterEach(() => {
  cleanup();
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('Finder', () => {
  it('enlaza la ficha encontrada y descarga el catálogo una sola vez', async () => {
    const fetch = vi.fn(async () => Response.json(catalog));
    vi.stubGlobal('fetch', fetch);
    render(<Finder indexUrl="/c.json" bikesUrl="/base/motos/" />);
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
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValue(Response.json(catalog));
    vi.stubGlobal('fetch', fetch);
    render(<Finder indexUrl="/c.json" bikesUrl="/motos/" />);
    search('z900');
    await screen.findByText(/No se ha podido cargar/);
    search('z900');
    expect(
      await screen.findByRole('link', { name: 'Kawasaki Z900' }),
    ).toBeTruthy();
    expect(screen.queryByText(/No se ha podido cargar/)).toBeNull();
  });

  it('al volver a la portada quita el aviso de fallo', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
    render(<Finder indexUrl="/c.json" bikesUrl="/motos/" />);
    search('z900');
    await screen.findByText(/No se ha podido cargar/);
    history.replaceState(null, '', '/');
    fireEvent.popState(window);
    expect(screen.queryByText(/No se ha podido cargar/)).toBeNull();
  });

  it('no muestra los resultados de una búsqueda ya abandonada', async () => {
    let respond = (_: Response) => {};
    vi.stubGlobal(
      'fetch',
      () =>
        new Promise<Response>((resolve) => {
          respond = resolve;
        }),
    );
    render(<Finder indexUrl="/c.json" bikesUrl="/motos/" />);
    search('naked');
    history.replaceState(null, '', '/');
    fireEvent.popState(window);
    respond(Response.json(testBikes));
    await new Promise((resolve) => setTimeout(resolve));
    expect(
      screen.queryByRole('list', { name: 'Motos recomendadas' }),
    ).toBeNull();
  });

  it('Intro no busca mientras se compone una palabra', () => {
    start();
    const box = screen.getByRole('textbox');
    fireEvent.change(box, { target: { value: 'nake' } });
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });
    expect(location.search).toBe('');
  });

  it('si falla la descarga anticipada, la búsqueda la repite', async () => {
    const fetch = vi
      .fn<() => Promise<Response>>()
      .mockRejectedValueOnce(new Error('sin red'))
      .mockResolvedValue(Response.json(catalog));
    vi.stubGlobal('fetch', fetch);
    render(<Finder indexUrl="/c.json" bikesUrl="/motos/" />);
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
    expect(screen.getByText(/Comparo la Kawasaki Z900/)).toBeTruthy();
  });

  it('dice qué requisito no cumple cada moto', async () => {
    start();
    search('moto de 600');
    expect(await screen.findByText(/No cumple: Cilindrada/)).toBeTruthy();
  });

  it('busca con un ejemplo y con la tecla Intro', async () => {
    start();
    fireEvent.click(screen.getByRole('link', { name: 'Z900 vs CB650R' }));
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
    expect(document.activeElement?.textContent).toMatch(/^Comparo/);
  });

  it('no busca si solo hay espacios', () => {
    start();
    search('   ');
    expect(screen.queryByText('Buscando…')).toBeNull();
  });
});
