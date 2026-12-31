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
    ['de los 90', ['Años: 1990–1999']],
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

  // La estatura descarta motos por la altura del asiento, un límite que no se ha escrito.
  it.each([
    ['mido 1,58', '«Estatura de 1,58 m: asiento hasta 775 mm»'],
    ['moto de gran cilindrada', '«Gran cilindrada: desde 750 cc»'],
    ['naked de 70 caballos', '«Potencia: de 63 a 77 CV»'],
    ['naked para mi hijo de 16 años', '«Carnet A1, por la edad»'],
    ['naked limitada', '«Carnet A2»'],
    [
      'moto grande de 70 cv',
      '«Potencia: de 63 a 77 CV» y «Moto grande: desde 500 cc»',
    ],
  ])('«%s» enseña el límite que se ha puesto: %s', (query, limits) => {
    expect(recommend(query).summary.join(' ')).toMatch(
      new RegExp(`Se ha buscado con est(?:e|os) límites?: ${limits}\\.`),
    );
  });

  it.each([
    'asiento de menos de 800 mm',
    'naked a2',
    'naked, tengo el a-2',
    'naked de menos de 6k',
    'naked de los 90',
    'naked, no quiero una de los 90',
    'naked que consuma menos de 5 litros',
    'scooter de 125',
    'naked de 2015 a 2020',
    'naked de 2010 a 2015',
    'naked de los 2000',
    'naked, carnet a 2',
    'naked limitable',
    'moto con el carnet de coche',
    'naked que no sea de 600',
    'naked que gaste poco',
  ])('«%s» ya lo dice todo y no se repite', (query) => {
    expect(recommend(query).summary.join(' ')).not.toContain('Se ha buscado');
  });

  it('el aviso va delante de la recomendación', () => {
    expect(recommend('deposito de 18 o 20 litros').summary[0]).toContain(
      'No se ha tenido en cuenta',
    );
  });
});
