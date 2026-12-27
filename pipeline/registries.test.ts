import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readObservations, toTsv } from './observations.ts';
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
  '8ys7-d773': () => Response.json([{ kenteken: row.kenteken }]),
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

  it('un año roto de la RDW no deja sin guardar los siguientes', async () => {
    const answers = [Response.json([row]), new Response('', { status: 400 })];
    mockFetch({
      ...network,
      'm9d7-ebf2': () => answers.shift() ?? Response.json([row]),
    });
    await expect(updateRegistries({ dir, currentYear: 1992 })).rejects.toThrow(
      '1991: ',
    );
    expect(existsSync(join(dir, 'rdw/1991.tsv'))).toBe(false);
    expect(existsSync(join(dir, 'rdw/1992.tsv'))).toBe(true);
  });

  it('completa un año cerrado que falta', async () => {
    mockFetch(network);
    await updateRegistries({ dir, currentYear: 1993 });
    expect(existsSync(join(dir, 'rdw/1990.tsv'))).toBe(true);
  });

  it('sigue si la DGT enlaza un mes sin publicar y no deja un fichero vacío', async () => {
    mockFetch(network);
    await updateRegistries({ dir, currentYear: 1991 });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('199106.zip'),
    );
    expect(existsSync(join(dir, 'dgt/1991-06.tsv'))).toBe(false);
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
    // Un fichero borrado a propósito sí se vuelve a solicitar, porque puede haberse borrado para
    // eliminar un dato personal.
    unlinkSync(join(dir, 'rdw/1991.tsv'));
    await updateRegistries({ dir, currentYear: 1991 });
    expect(read()).not.toBe(saved);
  });

  // Cuando el año entero se guardaba en un fichero, el fallo de un solo mes impedía guardar los
  // demás.
  it('guarda cada mes de la DGT aunque falle otro, y el siguiente día solo pide ese', async () => {
    const zip = () => new Response(new Uint8Array(zipOf(dgtLine())));
    const link = (month: string) =>
      `"https://x.es/export_mensual_mat_${month}.zip"`;
    const half = {
      ...network,
      'matriculaciones-automoviles-mensual': () =>
        new Response(`${link('202612')} ${link('202701')}`),
      '202701.zip': zip,
    };
    mockFetch(half);
    await updateRegistries({ dir, currentYear: 1991 });
    expect(readdirSync(join(dir, 'dgt'))).toEqual(['2027-01.tsv']);

    const fetch = mockFetch({ ...half, '202612.zip': zip });
    await updateRegistries({ dir, currentYear: 1991 });
    expect(readdirSync(join(dir, 'dgt'))).toEqual([
      '2026-12.tsv',
      '2027-01.tsv',
    ]);
    const asked = fetch.mock.calls.map(([url]) => String(url));
    expect(asked.filter((url) => url.includes('202701'))).toEqual([]);
  });

  it('un mes de la DGT con el ZIP cortado no impide guardar los siguientes, y se nota', async () => {
    const zip = zipOf(dgtLine());
    mockFetch({
      ...network,
      'matriculaciones-automoviles-mensual': () =>
        new Response(
          '"https://x.es/export_mensual_mat_202612.zip" "https://x.es/export_mensual_mat_202701.zip"',
        ),
      '202612.zip': () => new Response(new Uint8Array(zip.subarray(0, -20))),
      '202701.zip': () => new Response(new Uint8Array(zip)),
    });
    await expect(updateRegistries({ dir, currentYear: 1991 })).rejects.toThrow(
      '2026-12',
    );
    expect(readdirSync(join(dir, 'dgt'))).toEqual(['2027-01.tsv']);
  });

  // Si se volviera a solicitar, sus motos se contarían dos veces.
  it('suma los meses que faltaban a un año sin repetir los que ya van en su fichero', async () => {
    mkdirSync(join(dir, 'dgt'), { recursive: true });
    const yearly = { brand: 'YAMAHA', model: 'MTN690-U', year: 2022, units: 5 };
    writeFileSync(join(dir, 'dgt/2022.tsv'), toTsv([yearly]));
    const zip = () => new Response(new Uint8Array(zipOf(dgtLine())));
    mockFetch({
      ...network,
      'matriculaciones-automoviles-mensual': () =>
        new Response(
          '"https://x.es/export_mensual_mat_202206.zip" "https://x.es/export_mensual_mat_202207.zip"',
        ),
      '202206.zip': zip,
      '202207.zip': zip,
    });
    await updateRegistries({ dir, currentYear: 1991 });
    // Faltaba julio de 2022, porque la DGT no lo ofrecía.
    expect(readdirSync(join(dir, 'dgt'))).toEqual(['2022-07.tsv', '2022.tsv']);
    const rows = readObservations('dgt', dir);
    expect(rows.map(({ year, units }) => [year, units])).toEqual([
      [2022, 1],
      [2022, 5],
    ]);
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
