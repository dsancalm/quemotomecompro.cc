import { afterEach, expect, it, vi } from 'vitest';
import { toColumns } from '~/columns';
import { testBikes } from '~/search/testBikes';
import { loadCatalog } from './load';

afterEach(() => vi.unstubAllGlobals());

it('descarga el catálogo una vez, y si falla se puede reintentar', async () => {
  const fetch = vi
    .fn<() => Promise<Response>>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValue(Response.json(toColumns(testBikes)));
  vi.stubGlobal('fetch', fetch);
  await expect(loadCatalog('/c.json')).rejects.toThrow('503');
  await expect(loadCatalog('/c.json')).resolves.toHaveLength(testBikes.length);
  await loadCatalog('/c.json');
  expect(fetch).toHaveBeenCalledTimes(2);
});

// Sin un límite, «Buscando…» no acabaría nunca y no habría forma de reintentarlo.
it('si el servidor no contesta, se deja de esperar', async () => {
  vi.resetModules();
  vi.useFakeTimers();
  const { loadCatalog: load } = await import('./load');
  vi.stubGlobal(
    'fetch',
    (_: string, { signal }: RequestInit) =>
      new Promise((_, reject) => {
        signal?.addEventListener('abort', () => reject(signal.reason));
      }),
  );
  const failure = expect(load('/c.json')).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(20_000);
  await failure;
  vi.useRealTimers();
});
