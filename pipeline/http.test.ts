import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get, getJson } from './http.ts';

describe('get', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([429, 503])(
    'con un %d espera lo que pide el servidor antes de reintentar',
    async (status) => {
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(
          new Response('', { status, headers: { 'retry-after': '30' } }),
        )
        .mockResolvedValueOnce(new Response('bien'));
      vi.stubGlobal('fetch', fetch);

      const response = get('https://example.org/');
      await vi.advanceTimersByTimeAsync(29_000);
      expect(fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(await (await response).text()).toBe('bien');
    },
  );

  it('espera cada vez más aunque el servidor pida siempre un segundo', async () => {
    const fetch = vi.fn(
      async () =>
        new Response('', { status: 429, headers: { 'retry-after': '1' } }),
    );
    vi.stubGlobal('fetch', fetch);
    const failure = expect(get('https://example.org/')).rejects.toThrow('429');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch.mock.calls.length).toBeLessThan(7);
    await vi.runAllTimersAsync();
    await failure;
  });

  it('reintenta una descarga que se corta a mitad', async () => {
    const cut = new Response(
      new ReadableStream({ start: (c) => c.error(new Error('cortado')) }),
    );
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(cut)
        .mockResolvedValueOnce(new Response('entero')),
    );
    const response = get('https://example.org/');
    await vi.runAllTimersAsync();
    expect(await (await response).text()).toBe('entero');
  });

  it('no insiste con lo que no existe y lo deja saber en la causa', async () => {
    const fetch = vi.fn(async () => new Response('', { status: 404 }));
    vi.stubGlobal('fetch', fetch);
    await expect(get('https://example.org/')).rejects.toMatchObject({
      cause: 404,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('se rinde si la red no vuelve, en vez de colgar la release', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('sin red');
      }),
    );
    const failure = expect(get('https://example.org/')).rejects.toThrow(
      'sin red',
    );
    await vi.runAllTimersAsync();
    await failure;
  });

  it('se identifica con nombre propio y sin datos personales', async () => {
    const fetch = vi.fn(
      async (_: string, _init: RequestInit) => new Response(''),
    );
    vi.stubGlobal('fetch', fetch);
    await get('https://example.org/');
    const headers = new Headers(fetch.mock.calls[0]?.[1].headers);
    expect(headers.get('user-agent')).toBe(
      'moto-catalog/1.0 (non-commercial open data catalog)',
    );
  });
});

it('no escribe la consulta en el error: puede llevar matrículas', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 400 }));
  const failure = get('https://example.org/api?plates=1234BBB');
  await expect(failure).rejects.toThrow(/api$/);
});

describe('getJson', () => {
  it('no toma por vacía una respuesta 200 que lleva un error dentro', async () => {
    const body = { error: { code: 'maxlag' } };
    vi.stubGlobal('fetch', async () => Response.json(body));
    await expect(getJson('https://example.org/')).rejects.toThrow('maxlag');
  });
});
