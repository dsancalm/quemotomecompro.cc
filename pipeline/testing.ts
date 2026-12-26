import { deflateRawSync } from 'node:zlib';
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

/** Línea de 714 caracteres con cada campo en su posición. */
export function dgtLine(fields: Record<number, string> = {}): string {
  const line = Array.from({ length: 714 }, () => ' ');
  const all = {
    17: 'YAMAHA',
    47: 'MTN690-U',
    70: 'JYARM331000012345',
    91: '50',
    93: '0',
    94: '  689',
    128: 'MURCIA',
    178: 'N',
    227: '  35.00',
    237: '99',
    414: '184',
    638: '1400',
    ...fields,
  };
  for (const [start, text] of Object.entries(all))
    line.splice(Number(start), text.length, ...text);
  return line.join('');
}

/** Un ZIP con una única entrada, como los de la DGT. */
export function zipOf(text: string): Buffer {
  const name = Buffer.from('export.txt');
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50);
  header.writeUInt16LE(name.length, 26);
  return Buffer.concat([
    header,
    name,
    deflateRawSync(Buffer.from(text, 'latin1')),
  ]);
}
