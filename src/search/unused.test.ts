import { describe, expect, it } from 'vitest';
import type { Request } from './interpret';
import { testBikes } from './testBikes';
import { recommend } from './testSearch';
import { findUnused } from './unused';

const NOTHING: Request = {
  criteria: [],
  brands: [],
  excludedBrands: [],
  named: undefined,
  unsupported: [],
  refused: [],
  ignored: [],
  doubts: [],
};
const unused = (text: string, labels: string[]) =>
  findUnused(text, NOTHING, labels, testBikes).join(' ');

describe('lo que se pierde por el camino', () => {
  it.each([
    ['naked de 600', ['Tipo: naked'], '«600»'],
    ['naked que no sea honda', ['Tipo: naked'], '«Honda»'],
    ['naked o trail de 600', ['Tipo: naked', 'De 540 a 660 cc'], '«trail»'],
    ['naked que no corra', ['Tipo: naked'], 'Tu frase incluye un «no»'],
  ])('«%s» leído como %j avisa de %s', (text, labels, notice) => {
    expect(unused(text, labels)).toContain(notice);
  });

  it.each([
    ['naked de 600', ['Tipo: naked', 'Cilindrada: de 540 a 660 cc']],
    ['antes de 2000', ['Hasta 1999']],
    ['de los 90', ['Años: 1990-1999']],
    ["mido 1'60 y peso 80", ['Estatura de 1,60 m: asiento hasta 780 mm']],
    ['que no pese mucho', ['Ligera']],
    ['no se que comprar, una naked', ['Tipo: naked']],
    ['tenia una honda 125 y ahora quiero una naked', ['Tipo: naked']],
    ['que no sea la yamaha mt-07', ['Que no sea «mt07»']],
    ['naked retro', ['Tipo: clásica']],
    [
      'naked de 95 cv limitada a 48',
      ['Tipo: naked', '95 CV', 'Limitable a A2'],
    ],
  ])('«%s» leído como %j no avisa de nada', (text, labels) => {
    expect(unused(text, labels)).toBe('');
  });

  it('enseña cómo ha leído un «no» que puede querer decir lo contrario', () => {
    expect(
      unused('naked, no me molestaria que fuera una trail o me da igual', [
        'Tipo: naked',
        'Que no sea trail',
      ]),
    ).toContain('Lo que no quieres se ha entendido así: «Que no sea trail».');
  });

  it('el aviso va delante de la recomendación', () => {
    expect(recommend('deposito de 18 o 20 litros').summary[0]).toContain(
      'No se ha tenido en cuenta',
    );
  });
});
