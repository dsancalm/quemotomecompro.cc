import { deflateRawSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../testing.ts';
import { fetchMonth, listMonths, parseVehicle } from './dgt.ts';

/** Línea de 714 caracteres con cada campo en su posición. */
function dgtLine(fields: Record<number, string> = {}): string {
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

function zipOf(text: string): Buffer {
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

afterEach(() => void vi.unstubAllGlobals());

describe('parseVehicle', () => {
  it('lee la ficha y deja fuera bastidor y domicilio', () => {
    expect(parseVehicle(dgtLine(), 2023)).toEqual({
      brand: 'YAMAHA',
      model: 'MTN690-U',
      year: 2023,
      displacementCc: 689,
      powerKw: 35,
      weightKg: 184,
      wheelbaseMm: 1400,
      co2GKm: 99,
    });
  });

  it.each([
    ['los coches', { 91: '40' }],
    ['las usadas, cuyo año de matriculación no es el de venta', { 178: 'U' }],
    ['las que no dicen modelo', { 47: '        ' }],
  ])('descarta %s', (_, fields) => {
    expect(parseVehicle(dgtLine(fields), 2023)).toBeUndefined();
  });

  it('descarta la cabecera del fichero', () => {
    expect(
      parseVehicle('Vehículos matriculados. Letras: MJB', 2023),
    ).toBeUndefined();
  });

  it('reconoce una eléctrica y una potencia no declarada', () => {
    expect(
      parseVehicle(dgtLine({ 93: '2', 227: '*******', 457: '013300' }), 2023),
    ).toMatchObject({
      electric: true,
      powerKw: 0,
      rangeKm: 133,
    });
  });
});

describe('descarga', () => {
  it('lista cada mes una vez aunque la página lo enlace dos', async () => {
    const url = 'https://www.dgt.es/2023/6/export_mensual_mat_202306.zip';
    mockFetch({
      'matriculaciones-automoviles-mensual': () =>
        new Response(`<a href="${url}">${url}</a>`),
    });
    expect(await listMonths()).toEqual([{ year: 2023, url }]);
  });

  it('abre el ZIP y respeta los acentos de la codificación latina', async () => {
    const text = `Cabecera\r\n${dgtLine({ 47: 'ÑANDÚ   ' })}\r\n${dgtLine({ 91: '40' })}`;
    mockFetch({
      '202306.zip': () => new Response(new Uint8Array(zipOf(text))),
    });
    const month = { year: 2023, url: 'https://x.es/202306.zip' };
    expect((await fetchMonth(month)).map(({ model }) => model)).toEqual([
      'ÑANDÚ',
    ]);
  });
});
