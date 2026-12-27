import { afterEach, describe, expect, it, vi } from 'vitest';
import { dgtLine, mockFetch, zipOf } from '../testing.ts';
import { fetchMonth, listMonths, parseVehicle } from './dgt.ts';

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

  it('no se fía del CO₂ hasta 2016, del que saldría un consumo falso', () => {
    expect(parseVehicle(dgtLine(), 2016)).not.toHaveProperty('co2GKm');
    expect(parseVehicle(dgtLine(), 2017)).toHaveProperty('co2GKm', 99);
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
    expect(await listMonths()).toEqual([{ name: '2023-06', year: 2023, url }]);
  });

  it('abre el ZIP y respeta los acentos de la codificación latina', async () => {
    const text = `Cabecera\r\n${dgtLine({ 47: 'ÑANDÚ   ' })}\r\n${dgtLine({ 91: '40' })}`;
    mockFetch({
      '202306.zip': () => new Response(new Uint8Array(zipOf(text))),
    });
    const month = {
      name: '2023-06',
      year: 2023,
      url: 'https://x.es/202306.zip',
    };
    expect((await fetchMonth(month)).map(({ model }) => model)).toEqual([
      'ÑANDÚ',
    ]);
  });
});
