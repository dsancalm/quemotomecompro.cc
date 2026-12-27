import { describe, expect, it } from 'vitest';
import { answer } from './answer';
import { testBikes } from './testBikes';
import { like, modelsFor, recommend } from './testSearch';

/**
 * No se distingue entre "hasta" y "menos de", porque lo relevante es el lado en el que queda el
 * límite.
 */
const criteriaFor = (query: string) =>
  recommend(query)
    .criteria.map((criterion) =>
      criterion
        .replace(': hasta', ': menos de')
        .replace(': desde', ': más de')
        .replace('80 cm', '800 mm'),
    )
    .sort();

const across = <A, B>(as: A[], bs: B[]) =>
  as.flatMap((a) => bs.map((b): [A, B] => [a, b]));

describe('cada forma de descartar vale para tipos, marcas, datos y modelos', () => {
  const TARGETS = [
    { bare: 'custom', a: 'una custom', the: 'las custom' },
    { bare: 'yamaha', a: 'una yamaha', the: 'las yamaha' },
    { bare: 'electrica', a: 'una electrica', the: 'las electricas' },
    { bare: 'de cadena', a: 'una de cadena', the: 'las de cadena' },
    { bare: 'mt07', a: 'una mt07', the: 'la mt07' },
    { bare: 'z900', a: 'una z900', the: 'la z900' },
  ];
  type Target = (typeof TARGETS)[number];
  const REJECTIONS: ((target: Target) => string)[] = [
    ({ a }) => `que no sea ${a}`,
    ({ the }) => `no quiero ${the}`,
    ({ bare }) => `prefiero que no sea ${bare}`,
    ({ a }) => `sin que sea ${a}`,
    ({ a }) => `no puede ser ${a}`,
    ({ the }) => `no quiero ver ${the}`,
    ({ the }) => `no me interesan ${the}`,
    ({ the }) => `menos ${the}`,
    ({ the }) => `quitando ${the}`,
    ({ the }) => `${the} no`,
    ({ the }) => `${the} no quiero`,
    ({ the }) => `${the} mejor no`,
    ({ the }) => `${the} no me gustan`,
    ({ the }) => `${the} fuera`,
    ({ the }) => `${the} descartadas`,
    ({ the }) => `${the} ni en pintura`,
  ];

  it.each(
    across(TARGETS, REJECTIONS).map(([target, reject]) => [
      reject(target),
      `que no sea ${target.bare}`,
    ]),
  )('«%s»', (rejection, simplest) => {
    expect(criteriaFor(rejection)).toEqual(criteriaFor(simplest));
    expect(criteriaFor(`naked, ${rejection}`)).toEqual(
      criteriaFor(`naked, ${simplest}`),
    );
    expect(criteriaFor(`${rejection} y barata`)).toEqual(
      criteriaFor(`${simplest}, barata`),
    );
  });
});

describe('cada forma de poner un límite vale para cualquier dato', () => {
  const AMOUNTS = [
    ['6000 euros', 'precio'],
    ['200 kg', 'peso'],
    ['500 cc', 'cilindrada'],
    ['70 cv', 'potencia'],
    ['800 mm', 'altura de asiento'],
    ['80 cm', 'altura de asiento'],
    ['0,80 m', 'altura de asiento'],
    ['16 litros', 'deposito'],
    ['160 km/h', 'velocidad'],
  ];
  const LIMITS: [string, (amount: string) => string][] = [
    ...[
      (n: string) => `como mucho ${n}`,
      (n: string) => `${n} como maximo`,
      (n: string) => `no mas de ${n}`,
      (n: string) => `que no pase de ${n}`,
      (n: string) => `que baje de ${n}`,
      (n: string) => `sin pasar de ${n}`,
      (n: string) => `por debajo de ${n}`,
      (n: string) => `${n} o menos`,
      (n: string) => `tope ${n}`,
    ].map((say): [string, (amount: string) => string] => ['menos de', say]),
    ...[
      (n: string) => `como minimo ${n}`,
      (n: string) => `minimo ${n}`,
      (n: string) => `al menos ${n}`,
      (n: string) => `no menos de ${n}`,
      (n: string) => `que supere ${n}`,
      (n: string) => `que no baje de ${n}`,
      (n: string) => `a partir de ${n}`,
      (n: string) => `${n} para arriba`,
    ].map((say): [string, (amount: string) => string] => ['mas de', say]),
  ];

  it.each(
    across(AMOUNTS, LIMITS).map(([[amount = '', noun = ''], [side, say]]) => [
      `naked con ${noun} ${say(amount)}`,
      `naked con ${noun} de ${side} ${amount}`,
    ]),
  )('«%s»', (phrase, simplest) => {
    expect(criteriaFor(phrase)).toEqual(criteriaFor(simplest));
    expect(criteriaFor(phrase)).toHaveLength(2);
  });

  it('un límite de velocidad no pide además que sea potente', () => {
    for (const limit of ['como mucho', 'menos de', 'minimo'])
      expect(
        criteriaFor(`naked que corra ${limit} 160 km/h`).join(),
      ).not.toContain('Potente');
  });
});

describe('cada forma de comparar', () => {
  it.each([
    'mt07 vs z900',
    'mt07 o z900',
    'mt07 contra z900',
    'mt07, z900',
    'mt07 / z900',
    'compara la mt07 con la z900',
    'comparativa entre mt07 y z900',
    'que diferencia hay entre la mt07 y la z900',
    'dudo entre mt07 y z900',
    'no me decido entre la mt07 y la z900',
    'me compro la mt07 o la z900',
    'cual es mejor, mt07 o z900',
    'es mejor la mt07 que la z900?',
    'merece mas la pena la mt07 o la z900',
    'ayudame a elegir entre mt07 y z900',
  ])('«%s»', (query) => {
    const result = answer(query, testBikes);
    expect(result.kind).toBe('comparison');
    if (result.kind === 'comparison')
      expect(result.bikes.map(({ model }) => model).sort()).toEqual([
        'MT-07',
        'Z900',
      ]);
  });
});

describe('cada forma de pedir más o menos que la moto que se tiene', () => {
  it.each([
    ['mas potente', 'con mas chicha'],
    ['mas potente', 'que tire mas'],
    ['mas potente', 'que empuje mas'],
    ['mas potente', 'con mas prestaciones'],
    ['mas ligera', 'que pese menos'],
    ['mas ligera', 'con menos kilos'],
    ['mas barata', 'que cueste menos'],
    ['mas barata', 'con menos precio'],
    ['mas barata', 'por menos dinero'],
    ['que gaste menos', 'con menor consumo'],
    ['que gaste menos', 'mas eficiente'],
    ['mas nueva', 'menos vieja'],
    ['con mas autonomia', 'que haga mas kilometros'],
    ['con mas deposito', 'con mayor deposito'],
    ['con mas cilindrada', 'de mayor cilindrada'],
  ])('«%s» y «%s»', (simplest, wish) => {
    const from = (what: string) =>
      criteriaFor(`tengo una mt07 y quiero una ${what}`);
    expect(from(wish)).toEqual(from(simplest));
    expect(from(wish)).toContain('Que no sea «mt07»');
    // Aunque no haya una moto de referencia, se muestra un aviso.
    expect(criteriaFor(`naked ${wish}`)).toHaveLength(2);
  });
});

describe('los números en letras valen lo mismo que en cifras', () => {
  it.each([
    ['naked hasta trece mil euros', 'naked hasta 13000 euros'],
    ['naked hasta dieciocho mil euros', 'naked hasta 18000 euros'],
    ['naked hasta veintidós mil euros', 'naked hasta 22000 euros'],
    ['naked hasta veintiún mil euros', 'naked hasta 21000 euros'],
    [
      'naked entre treinta y treinta y dos mil euros',
      'naked entre 30000 y 32000 euros',
    ],
    ['naked del dos mil catorce en adelante', 'naked desde 2014'],
    ['naked a partir del dos mil', 'naked desde 2000'],
    ['naked del mil novecientos noventa y ocho', 'naked del 1998'],
    ['naked de mil cien', 'naked de 1100 cc'],
    ['una naked de quinientas', 'una naked de 500'],
    ['mido un metro sesenta y cinco centimetros', 'mido 1,65'],
  ])('«%s»', (inWords, inFigures) => {
    expect(criteriaFor(inWords)).toEqual(criteriaFor(inFigures));
  });
});

describe('«que sea bajo» se dice de lo que va delante', () => {
  it.each([
    ['que el consumo sea bajo', 'consumo bajo'],
    ['que el consumo no sea alto', 'consumo bajo'],
    ['que sea bajo de consumo', 'consumo bajo'],
    ['que el consumo sea lo mas bajo posible', 'menor consumo'],
    ['que el precio sea bajo', 'barata'],
    ['que el precio no sea alto', 'barata'],
    ['que el peso sea bajo', 'ligera'],
    ['que la potencia sea alta', 'potente'],
    ['que la autonomia sea alta', 'mucha autonomia'],
    ['que el asiento sea bajo', 'asiento bajo'],
  ])('«%s»', (phrase, simplest) => {
    expect(criteriaFor(`naked ${phrase}`)).toEqual(
      criteriaFor(`naked, ${simplest}`),
    );
  });

  it('un seguro barato no pide una moto barata', () => {
    for (const query of [
      'naked que el seguro sea bajo',
      'naked con seguro barato',
      'naked barata de mantener',
    ])
      expect(criteriaFor(query)).toEqual(['Tipo: naked']);
  });
});

describe('los años dicen de cuándo es la moto, no el carnet ni la persona', () => {
  it.each([
    'me saque el carnet en 1988, busco una naked',
    'tengo carnet desde 2000 y busco una naked',
    'naci en 1985 y busco una naked',
    'mi primera moto fue en 1995, busco una naked',
    'vuelvo a la moto despues de 20 años, busco una naked',
  ])('«%s»', (query) => {
    expect(criteriaFor(query)).toEqual(['Tipo: naked']);
  });

  it('«de 10 años» es de hace 10 años', () => {
    expect(criteriaFor('busco una naked de 10 años')).toEqual(
      criteriaFor('busco una naked de hace 10 años'),
    );
    expect(criteriaFor('busco una naked de 10 años')).toHaveLength(2);
  });

  it('un año anterior al catálogo no es una cilindrada', () => {
    expect(criteriaFor('custom que no sea de 1985')).toContain('No: Año 1985');
  });
});

describe('los nombres de modelo no se leen como otra cosa', () => {
  const bikes = [
    like('Vespa', 'Primavera 125', { category: 'scooter' }),
    like('Honda', 'SH125i', { category: 'scooter' }),
    like('Ducati', 'Hypermotard V2', { yearFrom: 2026, yearTo: 2026 }),
    like('Ducati', 'Hypermotard', { yearFrom: 2013, yearTo: 2016 }),
    like('Kawasaki', 'Z900', {}),
  ];
  it.each([
    ['Vespa Primavera 2018 vs Honda SH125', ['Primavera 125', 'SH125i']],
    ['Hypermotard V2 o Z900', ['Hypermotard V2', 'Z900']],
  ])('«%s»', (query, models) => {
    expect(modelsFor(query, bikes)).toEqual(models);
  });
});
