// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import Finder from './Finder';

const catalog: IndexedBike[] = [
  {
    id: 'kawasaki-z900-2017',
    brand: 'Kawasaki',
    model: 'Z900',
    yearFrom: 2017,
    yearTo: 2026,
    fuel: 'gasoline',
    specs: {},
  },
];

function search(query: string) {
  fireEvent.focus(screen.getByRole('textbox'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: query } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Finder', () => {
  it('enlaza la ficha encontrada y descarga el catálogo una sola vez', async () => {
    const fetch = vi.fn(async () => Response.json(catalog));
    vi.stubGlobal('fetch', fetch);
    render(<Finder indexUrl="/c.json" bikesUrl="/base/motos/" />);
    search('z900');
    const link = await screen.findByRole('link', { name: 'Kawasaki Z900' });
    expect(link.getAttribute('href')).toBe('/base/motos/kawasaki-z900-2017/');
    search('kawasaki');
    await screen.findByRole('link');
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
    expect(await screen.findByRole('link')).toBeTruthy();
    expect(screen.queryByText(/No se ha podido cargar/)).toBeNull();
  });
});
