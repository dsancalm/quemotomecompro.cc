import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { answer } from './answer';
import { testBikes } from './testBikes';
import { compare, like, recommend } from './testSearch';

describe('erratas', () => {
  it.each([
    ['kawasaqui', 'Marca: Kawasaki', '«kawasaqui» como «kawasaki»'],
    ['naked yahama', 'Marca: Yamaha', '«yahama» como «yamaha»'],
    ['susuky trail', 'Marca: Suzuki', '«susuky» como «suzuki»'],
    ['kawaski', 'Marca: Kawasaki', '«kawaski» como «kawasaki»'],
    ['las yamahas', 'Marca: Yamaha', '«yamahas» como «yamaha»'],
    ['moto para la cuidad', 'Ciudad', '«cuidad» como «ciudad»'],
    [
      'naked de 70 cavallos',
      'Potencia: de 63 a 77 CV',
      '«cavallos» como «caballos»',
    ],
    // Si no se corrige, los 200 se toman por centímetros cúbicos.
    [
      'moto de menos de 200 quilos',
      'Peso en orden de marcha: menos de 200 kg',
      '«quilos» como «kilos»',
    ],
    ['trayl', 'Tipo: trail', '«trayl» como «trail»'],
    ['traill', 'Tipo: trail', '«traill» como «trail»'],
    ['consumo mui vajo', 'Consumo muy bajo', '«vajo» como «bajo»'],
  ])('entiende «%s» y dice cómo lo ha leído', (query, criterion, read) => {
    const { criteria, summary } = recommend(query);
    expect(criteria).toContain(criterion);
    expect(summary.at(-1)).toBe(`Se ha leído ${read}.`);
  });

  it('compara la moto mal escrita y no otra', () => {
    const { bikes, summary } = compare('vstron 650 vs kawasaky z900');
    expect(bikes.map(({ model }) => model)).toEqual(['V-Strom 650', 'Z900']);
    expect(summary.at(-1)).toBe(
      'Se ha leído «vstron» como «vstrom» y «kawasaky» como «kawasaki».',
    );
  });

  it.each([
    'moto para mi niña',
    'moto de ronda',
    'z905',
    'un vaso',
    'buenos faros',
    'que no sea más vieja que yo',
    'asiento trasero',
    'para bajar al pueblo',
    'para mi nuera',
    'nieva',
    // Se leían como «Yamaha», «Tracer», «trabajo» y «trail».
    'una moto llamada africa twin',
    'me llamaba la atencion la vespa',
    'moto para trazar curvas',
    'el trabaja de noche',
    'que traia maletas',
  ])('no toma «%s» por una errata', (query) => {
    expect(answer(query, testBikes).summary.join(' ')).not.toContain(
      'Se ha leído',
    );
  });

  it('no da por errata un nombre de varias palabras bien escrito', () => {
    const catalog = [
      like('KTM', '125 Enduro R', { category: 'enduro' }),
      like('Ducati', '1299 Panigale S', { registrations: 3000 }),
      ...testBikes,
    ];
    for (const query of [
      'ktm 125 enduro r vs bmw r 1250 gs',
      'ducati 1299 panigale s vs yamaha r1',
      'ducati monster 821 vs ducati 1299 panigale s vs yamaha r1',
    ])
      expect(compare(query, catalog).summary.join(' ')).not.toContain(
        'Se ha leído',
      );
  });

  it('no corrige un nombre poco conocido ni corrige hacia él', () => {
    const [bike] = testBikes as [IndexedBike];
    const catalog = [
      ...testBikes,
      { ...bike, id: 'a', brand: 'Cagiva', model: 'Hondo', registrations: 3 },
    ];
    expect(compare('z900 vs hondo', catalog).bikes[1]?.model).toBe('Hondo');
    expect(recommend('cagyva', catalog).total).toBe(0);
  });
});
