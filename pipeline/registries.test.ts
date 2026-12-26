import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toTsv } from './observations.ts';
import { updateRegistries } from './registries.ts';
import { dgtLine, mockFetch, zipOf } from './testing.ts';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'registries-'));
  vi.spyOn(console, 'log').mockReturnValue();
  vi.stubGlobal('setTimeout', (retry: () => void) => queueMicrotask(retry));
  vi.spyOn(console, 'warn').mockReturnValue();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const row = {
  kenteken: 'AA01',
  merk: 'HONDA',
  handelsbenaming: 'CBR 600 F',
  datum_eerste_toelating: '19910409',
};
const network = {
  'matriculaciones-automoviles-mensual': () =>
    new Response('"https://x.es/export_mensual_mat_199106.zip"'),
  'm9d7-ebf2': () => Response.json([row]),
  '8ys7-d773': () => Response.json([]),
};

function closedYear(year: number) {
  mkdirSync(join(dir, 'rdw'), { recursive: true });
  writeFileSync(join(dir, `rdw/${year}.tsv`), 'intacto');
}

describe('updateRegistries', () => {
  it('no toca los años cerrados y renueva los dos últimos', async () => {
    for (const year of [1990, 1991, 1992]) closedYear(year);
    const fetch = mockFetch(network);
    await updateRegistries({ dir, currentYear: 1992 });

    const read = (year: number) =>
      readFileSync(join(dir, `rdw/${year}.tsv`), 'utf8');
    expect(read(1990)).toBe('intacto');
    expect(read(1991)).toContain('CBR 600 F');
    expect(read(1992)).toContain('CBR 600 F');
    const asked = fetch.mock.calls.map(([url]) => String(url));
    expect(asked.some((url) => url.includes('19900101'))).toBe(false);
  });

  it('un registro caído no deja sin guardar el otro, y el fallo se nota', async () => {
    mockFetch({
      ...network,
      'matriculaciones-automoviles-mensual': () =>
        new Response('', { status: 403 }),
    });
    await expect(updateRegistries({ dir, currentYear: 1991 })).rejects.toThrow(
      '403',
    );
    expect(existsSync(join(dir, 'rdw/1991.tsv'))).toBe(true);
  });

  it('completa un año cerrado que falta', async () => {
    mockFetch(network);
    await updateRegistries({ dir, currentYear: 1993 });
    expect(existsSync(join(dir, 'rdw/1990.tsv'))).toBe(true);
  });

  it('vuelve a pedir un año cerrado si se le indica', async () => {
    for (const year of [1990, 1991, 1992]) closedYear(year);
    mockFetch(network);
    await updateRegistries({ dir, currentYear: 1992, force: [1990] });
    expect(readFileSync(join(dir, 'rdw/1990.tsv'), 'utf8')).toContain(
      'CBR 600 F',
    );
  });

  it('sigue si la DGT enlaza un mes sin publicar y no deja un fichero vacío', async () => {
    mockFetch(network);
    await updateRegistries({ dir, currentYear: 1991 });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('199106.zip'),
    );
    expect(existsSync(join(dir, 'dgt/1991.tsv'))).toBe(false);
  });

  it('insiste con un mes de la DGT que a ratos responde 404', async () => {
    let failures = 2;
    const fetch = mockFetch({
      ...network,
      '199106.zip': () =>
        failures-- > 0
          ? new Response('', { status: 404 })
          : new Response(new Uint8Array(50), { status: 418 }),
    });
    await expect(updateRegistries({ dir, currentYear: 1991 })).rejects.toThrow(
      '418',
    );
    const asked = fetch.mock.calls.filter(([url]) =>
      String(url).endsWith('199106.zip'),
    );
    expect(asked).toHaveLength(3);
  });

  it('no cambia un año por una respuesta con menos motos', async () => {
    mkdirSync(join(dir, 'rdw'), { recursive: true });
    const saved = toTsv([
      { brand: 'HONDA', model: 'CBR 600 F', year: 1991, units: 500 },
    ]);
    writeFileSync(join(dir, 'rdw/1991.tsv'), saved);
    mockFetch(network);
    await updateRegistries({ dir, currentYear: 1991 });
    const read = () => readFileSync(join(dir, 'rdw/1991.tsv'), 'utf8');
    expect(read()).toBe(saved);
    // Al pedirlo a propósito sí: puede ser para quitar un dato personal.
    await updateRegistries({ dir, currentYear: 1991, force: [1991] });
    expect(read()).not.toBe(saved);
  });

  it('al volver a pedir un año no lo cambia por otro al que le falta un mes', async () => {
    mkdirSync(join(dir, 'dgt'), { recursive: true });
    const saved = toTsv([
      { brand: 'YAMAHA', model: 'MT-07', year: 1991, units: 2 },
    ]);
    const path = join(dir, 'dgt/1991.tsv');
    writeFileSync(path, saved);
    const month = (number: number) =>
      `"https://x.es/export_mensual_mat_19910${number}.zip"`;
    const zip = () => new Response(new Uint8Array(zipOf(dgtLine())));
    const half = {
      ...network,
      'matriculaciones-automoviles-mensual': () =>
        new Response(`${month(1)} ${month(2)}`),
      '199101.zip': zip,
    };
    const options = { dir, currentYear: 1991, force: [1991] };
    mockFetch(half);
    await updateRegistries(options);
    expect(readFileSync(path, 'utf8')).toBe(saved);

    mockFetch({ ...half, '199102.zip': zip });
    await updateRegistries(options);
    expect(readFileSync(path, 'utf8')).toContain('MTN690-U');
  });

  it('completa el último año guardado aunque pasen dos sin actualizar', async () => {
    for (const year of [1990, 1991]) closedYear(year);
    mockFetch(network);
    await updateRegistries({ dir, currentYear: 1993 });
    const read = (year: number) =>
      readFileSync(join(dir, `rdw/${year}.tsv`), 'utf8');
    expect(read(1991)).toContain('CBR 600 F');
    expect(read(1990)).toBe('intacto');
  });
});
