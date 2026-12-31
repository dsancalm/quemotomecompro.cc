import { describe, expect, it } from 'vitest';
import { indexed } from '~/catalog';
import { fullName } from '~/catalog/names';
import { findByName, matchesIn, suggest } from './find';

const names = (text: string) => suggest(text, indexed).bikes.map(fullName);
const pages = (text: string) =>
  suggest(text, indexed).pages.map(({ name }) => name);

describe('motos por su nombre', () => {
  // Casi nadie escribe el guion ni el nombre completo.
  it.each([
    ['mt07', 'Yamaha MT-07'],
    ['mt 07', 'Yamaha MT-07'],
    ['mt7', 'Yamaha MT-07'],
    ['r1', 'Yamaha YZF-R1'],
    ['vstrom', 'Suzuki V-Strom 650'],
    ['yahama mt', 'Yamaha MT-07'],
    ['susuky vstrom', 'Suzuki V-Strom 650'],
    ['algo como la mt07 pero mas barato', 'Yamaha MT-07'],
  ])('«%s» encuentra la %s', (text, name) => {
    expect(names(text)).toContain(name);
  });

  // Lo que se está escribiendo es el principio de un nombre, no una letra suelta en medio de otro.
  it('con «yamaha r» salen la R1, la R6 y la R7, y no la Ténéré', () => {
    const shown = names('yamaha r');
    expect(shown).toEqual(
      expect.arrayContaining([
        'Yamaha YZF-R1',
        'Yamaha YZF-R6',
        'Yamaha YZF-R7',
      ]),
    );
    expect(names('honda c')[0]).toMatch(/^Honda C/);
    expect(names('kawasaki z')[0]).toMatch(/^Kawasaki Z\d/);
    expect(names('gs')[0]).toMatch(/^BMW/);
  });

  it('el año elige la generación que se vendía entonces', () => {
    const found = findByName('z900 2020', indexed);
    expect(found.length).toBeGreaterThan(0);
    for (const { yearFrom, yearTo } of found)
      expect(yearFrom <= 2020 && yearTo >= 2020).toBe(true);
  });

  // Seis generaciones de la misma scooter esconderían el resto de la marca.
  it('con muchas motos, enseña una de cada modelo', () => {
    const shown = names('honda');
    expect(new Set(shown).size).toBe(shown.length);
  });

  // Las frases las contesta el buscador. Una moto cualquiera aquí parecería la respuesta.
  it.each([
    'naked para el a2 que gaste poco',
    'mido 1,60 y quiero una custom',
    'quiero una moto para viajar',
  ])('«%s» no se toma por el nombre de una moto', (text) => {
    expect(names(text)).toEqual([]);
  });
});

describe('marcas, tipos y listas', () => {
  it.each([
    ['honda', 'Honda'],
    ['scooters', 'Scooter'],
    ['trail', 'Trail'],
    ['viaje', 'Para viajar lejos'],
    ['naked para el a2 que gaste poco', 'Naked'],
  ])('«%s» ofrece %s', (text, name) => {
    expect(pages(text)).toContain(name);
  });

  // «trail a2 baja» pide una trail de asiento bajo.
  it('una palabra de la descripción no se toma por el principio de una marca', () => {
    expect(pages('trail a2 baja')).toContain('Trail');
    expect(pages('trail a2 baja')).not.toContain('Bajaj');
    expect(names('honda naked')).toEqual([]);
    expect(pages('honda naked')).toEqual(
      expect.arrayContaining(['Honda', 'Naked']),
    );
  });

  it('la marca va antes que sus motos, pero no si ya se busca un modelo', () => {
    expect(suggest('honda', indexed).isPage).toBe(true);
    expect(pages('honda cb')).toEqual([]);
  });
});

describe('«a vs b»', () => {
  const duels = (text: string) =>
    suggest(text, indexed).duels.map((bikes) =>
      bikes.map(fullName).join(' + '),
    );

  it('ofrece comparar con cada moto que puede ser la última', () => {
    expect(duels('mt07 vs z650')[0]).toBe('Yamaha MT-07 + Kawasaki Z650');
    expect(duels('mt07 vs z6').length).toBeGreaterThan(1);
    expect(duels('z900 o mt09 o street triple')[0]?.split(' + ')).toHaveLength(
      3,
    );
  });

  // La comparativa de una moto consigo misma no dice nada.
  it('no ofrece nada si falta una de las dos o son la misma', () => {
    expect(duels('mt07 vs ')).toEqual([]);
    expect(duels('mt07 vs mt07')).toEqual([]);
    expect(names('mt07 vs ')).toContain('Yamaha MT-07');
  });
});

it('señala lo que coincide aunque se escriba sin guion ni tilde', () => {
  expect(matchesIn('Yamaha MT-07', 'mt07 yam')).toEqual([
    [0, 3],
    [7, 12],
  ]);
  expect(matchesIn('Yamaha XTZ660 Ténéré', 'tenere')).toEqual([[14, 20]]);
  expect(matchesIn('Honda PCX125', 'zzz')).toEqual([]);
  expect(matchesIn('Honda CB650R', '650')).toEqual([[8, 11]]);
  // «el» está dentro de «de los», pero no es lo que se ha escrito.
  expect(matchesIn('Las naked de los 2000', 'naked para el a2')).toEqual([
    [4, 9],
  ]);
});

// Es la duda más típica, y la web la contesta con el comparador.
it.each([
  'dudo entre MT-07 y Z650',
  'dudo entre la mt07 y la z650',
  'comparar mt07 con z650',
  'diferencias entre mt07 y z650',
])('«%s» ofrece compararlas', (text) => {
  expect(suggest(text, indexed).duels[0]?.map(fullName)).toEqual([
    'Yamaha MT-07',
    'Kawasaki Z650',
  ]);
});
it.each([
  'dudo entre trail y naked',
  'honda vs yamaha',
  'busco una moto entre 2015 y 2020',
  'entre 35 y 48 cv',
])('«%s» no compara dos motos cualesquiera', (text) => {
  expect(suggest(text, indexed).duels).toEqual([]);
});

describe('moto que se abre con Intro', () => {
  it.each([
    ['Yamaha R9', 'yamaha-yzf-r9-2025'],
    ['mt07', 'yamaha-mt-07-2014'],
    ['z900 2018', 'kawasaki-z900-2017'],
  ])('«%s» es la %s', (text, id) => {
    expect(suggest(text, indexed).exact?.id).toBe(id);
  });
  // Abrir una ficha taparía las demás motos que encajan con lo escrito.
  it.each([
    'z900', // Hay más de una generación.
    'mt-0', // Está a medio escribir.
    'honda',
    'custom',
    'a2',
    '125',
    'honda 125',
  ])('«%s» no abre ninguna', (text) => {
    expect(suggest(text, indexed).exact).toBeUndefined();
  });
});
