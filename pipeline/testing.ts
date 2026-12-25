import { vi } from 'vitest';

/** Sustituye la red: cada URL que contiene la clave recibe esa respuesta. */
export function mockFetch(replies: Record<string, () => Response>) {
  const fetch = vi.fn(async (input: string | URL) => {
    const url = decodeURIComponent(String(input)).replaceAll('+', ' ');
    const reply = Object.entries(replies).find(([part]) => url.includes(part));
    return reply ? reply[1]() : new Response('no esperada', { status: 404 });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
