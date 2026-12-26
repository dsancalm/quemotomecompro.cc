import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { answer } from './answer';
import { testBikes } from './testBikes';
import { compare, like, modelsFor, recommend } from './testSearch';

describe('comparar', () => {
  const compared = (query: string) =>
    compare(query).bikes.map(({ model }) => model);

  it.each([
    'z900 vs cb650r',
    'Z900 vs. CB650R',
    'kawasaki z 900 contra honda cb 650 r',
    'compara la z900 con la cb650r',
    'diferencias entre z900 y cb650r',
    'z900 o cb650r',
    'z900, cb650r',
    'que es mejor, la z900 o la cb650r?',
    'hola, z900 o cb650r?',
    'z900 o cb650r, cual gasta menos',
    'compara z900 cb650r',
    'comparar la z900 a la cb650r',
    'z900 - cb650r',
  ])('reconoce «%s» sin confundirse con el resto de la frase', (query) => {
    expect(compare(query).summary.join(' ')).not.toContain('No encuentro');
    expect(compared(query)).toEqual(['Z900', 'CB650R']);
  });

  it.each([
    'naked o trail',
    'naked vs trail',
    'proteccion contra el viento para viajar',
    'comparto la moto con mi mujer, una vstrom',
  ])('«%s» no es una comparativa de modelos', (query) => {
    expect(answer(query, testBikes).kind).toBe('recommendation');
  });

  it('las cifras de una descripción no son modelos', () => {
    const catalog = [
      like('Kawasaki', 'ER-5', {}),
      like('Skyteam', '03', {}),
      like('BMW', 'C1 200', {}),
      like('Husqvarna', '701 Supermoto', { category: 'supermoto' }),
      ...testBikes,
    ];
    for (const query of [
      'que gaste menos de 3,5 litros kawasaki',
      'bmw supermoto que llegue a 200 km/h',
    ])
      expect(answer(query, catalog).kind).toBe('recommendation');
    expect(
      compare('z900 vs mt07 para 1,65', catalog).summary.join(' '),
    ).toContain('«Estatura de 1,65 m: asiento hasta 805 mm»');
  });

  it.each([
    ['tiger 900 vs z900', 'tiger 900'],
    ['gsxr 750 vs z900', 'gsxr 750'],
    ['z900r vs cb650r', 'z900r'],
    ['kawasaki z90 vs cb650r', 'kawasaki z90'],
    ['yamaha mt-09 vs z900', 'yamaha mt-09'],
    ['honda foo 125 vs z900', 'honda foo 125'],
  ])('en «%s» no cambia la moto que falta por otra parecida', (query, name) => {
    const { bikes, summary } = compare(query);
    expect(bikes).toHaveLength(1);
    expect(summary.join(' ')).toContain(`«${name}»`);
  });

  it('no cambia de marca sin avisar', () => {
    expect(compare('honda monster vs z900').summary.join(' ')).toContain(
      '«honda monster»',
    );
  });

  it('no compara las motos que se rechazan', () => {
    expect(recommend('no me gusta la mt07 ni la z900').criteria).toEqual([
      'Que no sea «mt07»',
      'Que no sea «z900»',
    ]);
    expect(compared('z900 vs cb650r pero no la mt07')).toEqual([
      'Z900',
      'CB650R',
    ]);
    expect(compared('r1 vs z900 vs cb650r y no la mt07')).toHaveLength(3);
    expect(compared('cual gasta menos la z900 o la mt07')).toHaveLength(2);
  });

  it('dice qué moto no encuentra', () => {
    const { bikes, summary } = compare('z900 vs sv650');
    expect(bikes).toHaveLength(1);
    expect(summary.join(' ')).toContain('No encuentro en el catálogo: «sv650»');
    expect(compare('foo vs bar').bikes).toEqual([]);
  });

  it('elige por la cifra que acompaña al nombre', () => {
    expect(compared('duke 390 vs monster 821')).toEqual([
      '390 Duke',
      'Monster 821',
    ]);
    expect(compared('la 916 vs harley 883')).toEqual(['916', 'Sportster 883']);
  });

  it('una XCA no es una XC con ABS', () => {
    const catalog = [
      like('Triumph', 'Tiger 800 XC', { yearTo: 2017, registrations: 748 }),
      like('Triumph', 'Tiger 800 XCA', { yearTo: 2021, registrations: 499 }),
      ...testBikes,
    ];
    expect(modelsFor('triumph tiger 800 xc vs z900', catalog)[0]).toBe(
      'Tiger 800 XC',
    );
  });

  it('avisa si el nombre vale para varios modelos', () => {
    expect(compare('r1250 vs z900').summary.join(' ')).toContain(
      'Hay varios modelos con ese nombre: uso la BMW R 1250 GS',
    );
  });

  it('avisa si por el año elige un modelo que no se llama justo así', () => {
    const catalog = [
      like('Triumph', 'Street Triple', {
        yearFrom: 2007,
        yearTo: 2017,
        registrations: 1871,
      }),
      like('Triumph', 'Street Triple RS', {
        yearFrom: 2018,
        yearTo: 2026,
        registrations: 1937,
      }),
      ...testBikes,
    ];
    expect(
      compare('street triple 2020 vs z900', catalog).summary.join(' '),
    ).toContain(
      'Hay varios modelos con ese nombre: uso la Triumph Street Triple RS.',
    );
  });

  it('usa la generación más reciente salvo que se cite el año', () => {
    expect(compare('z900 vs cb650r').bikes[0]?.yearFrom).toBe(2025);
    expect(compare('z900 2018 vs cb650r').bikes[0]?.yearFrom).toBe(2017);
    expect(compare('z900 del 2018 vs mt07').bikes[0]?.yearFrom).toBe(2017);
  });

  it('con el año, busca entre todas las que llevan el nombre', () => {
    const catalog = [
      like('Honda', 'CB750 Hornet', {
        yearFrom: 2023,
        yearTo: 2026,
        registrations: 5393,
      }),
      like('Honda', 'CB600F Hornet', {
        yearFrom: 2000,
        yearTo: 2010,
        registrations: 3286,
      }),
      ...testBikes,
    ];
    expect(modelsFor('hornet vs z900', catalog)[0]).toBe('CB750 Hornet');
    expect(modelsFor('hornet 2005 vs z900', catalog)[0]).toBe('CB600F Hornet');
  });

  it('un año no se confunde con la cilindrada de una Harley', () => {
    const [current, old] = [2025, 2007].map((yearFrom) =>
      like('Harley-Davidson', 'Fat Boy', {
        yearFrom,
        yearTo: yearFrom + 1,
        specs: { displacementCc: 1923 },
      }),
    ) as [IndexedBike, IndexedBike];
    const { bikes } = compare('fat boy 2007 vs z900', [
      current,
      old,
      ...testBikes,
    ]);
    expect(bikes[0]).toBe(old);
  });

  it('avisa si no tiene la generación del año pedido', () => {
    expect(compare('z900 2010 vs cb650r').summary.join(' ')).toContain(
      'No tengo la Kawasaki Z900 de 2010: uso la de 2025-2026.',
    );
  });

  it.each([
    ['mas de 100 cv', 'Potencia: desde 100 CV'],
    ['no mas de 100 cv', 'Potencia: hasta 100 CV'],
    ['100 cv o mas', 'Potencia: desde 100 CV'],
    ['deposito de mas de 17 litros', 'Depósito: desde 17 l'],
  ])('al comparar no pierde el límite de «%s»', (wish, criterion) => {
    expect(compare(`z900 vs cb650r con ${wish}`).summary.join(' ')).toContain(
      `Para «${criterion}»`,
    );
  });

  it.each([
    ['Z900 vs CB650R 8000€', 'hasta 8000 €'],
    ['MT-07 vs Z900 hasta 2000€', 'hasta 2000 €'],
  ])('en «%s» el precio no es parte del nombre', (query, price) => {
    const { bikes, summary } = compare(query);
    expect(bikes).toHaveLength(2);
    expect(summary.join(' ')).toContain(price);
    expect(summary.join(' ')).not.toMatch(/No encuentro|No tengo/);
  });

  it('explica por qué no puede comparar', () => {
    expect(compare('z900 vs z900').summary.join(' ')).toContain(
      'Has escrito la misma moto más de una vez',
    );
    expect(compare('harley vs honda').summary.join(' ')).toContain(
      'necesito el modelo, además de la marca',
    );
  });

  it('compara cuatro como mucho y avisa', () => {
    const { bikes, summary } = compare(
      'z900 vs cb650r vs mt07 vs r1250gs vs vstrom',
    );
    expect(bikes).toHaveLength(4);
    expect(summary.join(' ')).toContain(
      'Solo comparo 4 motos a la vez: dejo fuera la Suzuki V-Strom 650.',
    );
    expect(summary.join(' ')).not.toContain('uso la Suzuki V-Strom');
  });

  it('dice lo que se pide en la comparativa y no puede responder', () => {
    const { summary } = compare('z900 vs cb650r roja, cual es mas fiable');
    expect(summary).toContain(
      'No puedo tener en cuenta la fiabilidad: el catálogo no lo recoge.',
    );
    expect(summary).toContain('No he entendido «roja».');
    // El nombre que no se encuentra se avisa una sola vez.
    expect(compare('z900 vs xk999').summary.join(' ')).not.toContain(
      'No he entendido',
    );
  });

  it('no niega que exista una marca del catálogo', () => {
    expect(compare('honda vs xk999').summary).toEqual([
      'Para comparar necesito el modelo, además de la marca: Honda.',
      'No encuentro en el catálogo: «xk999». Revisa el nombre o escribe también la marca.',
    ]);
  });

  it('«vs» a secas no deja la página en blanco', () => {
    expect(recommend('vs').summary).toEqual([
      expect.stringContaining('No he entendido qué buscas'),
    ]);
  });

  it('dice cuál encaja mejor con lo que además se pide', () => {
    const { summary } = compare('z900 vs cb500f para el a2');
    expect(summary.join(' ')).toContain('encaja mejor la Honda CB500F');
    expect(summary.join(' ')).toContain('Kawasaki Z900: No cumple: Carnet A2');
    expect(
      compare('cb650r vs z900 la mas potente').summary.join(' '),
    ).toContain('encaja mejor la Kawasaki Z900');
  });

  it('no elige ninguna si falta el dato que decide', () => {
    const catalog = ['AAA300', 'BBB300'].map((model, i) =>
      like('Honda', model, { specs: { powerKw: 20 + i } }),
    );
    const summary = compare(
      'aaa300 vs bbb300, cual gasta menos',
      catalog,
    ).summary.join(' ');
    expect(summary).toContain('Para «Consumo bajo» no puedo elegir');
    expect(summary).not.toContain('encaja mejor');
  });

  it('«la de 2025» es otra generación de la moto ya citada', () => {
    expect(
      compare('compara la z900 de 2018 con la de 2025').bikes.map(
        ({ yearFrom }) => yearFrom,
      ),
    ).toEqual([2017, 2025]);
  });

  it('resume las diferencias con los datos del catálogo', () => {
    const summary = compare('z900 2018 vs cb650r').summary.join(' ');
    expect(summary).toContain(
      'La Z900 es la más potente, con 125 CV, frente a 95 CV de la CB650R.',
    );
    expect(summary).toContain('la CB650R si buscas menos peso');
  });

  it('con tres motos no repite en el resumen las cifras de la tabla', () => {
    const summary = compare('z900 2018 vs cb650r vs mt07').summary.join(' ');
    expect(summary).toContain('La Z900 es la más potente, con 125 CV.');
    expect(summary).not.toContain('frente a');
  });

  it('reconoce el que falta: ni lo compara ni lo da por perdedor', () => {
    const { summary, rows } = compare('z900 vs cb650r');
    expect(summary.join(' ')).toContain('Sin datos de la Z900:');
    expect(summary.join(' ')).not.toContain('es la que menos gasta');
    const consumption = rows.find(({ label }) => label === 'Consumo');
    expect(consumption).toEqual({
      label: 'Consumo',
      values: [undefined, '4,9 l/100 km'],
      best: [],
    });
  });

  it('no corona a ninguna si falta el dato de alguna', () => {
    const { rows, summary } = compare('z900 vs cb650r vs r1250gs');
    const speed = rows.find(({ label }) => label === 'Velocidad máxima');
    expect(speed?.best).toEqual([]);
    expect(summary.join(' ')).toContain(
      'De las que tienen el dato, la Z900 es la más rápida',
    );
    expect(summary.join(' ')).not.toContain('más velocidad punta');
  });

  it('con el dato de una sola no habla de empate', () => {
    const [bike] = testBikes as [IndexedBike];
    const { summary } = compare('aaa1 vs bbb2', [
      { ...bike, model: 'AAA1', specs: { powerKw: 60 } },
      { ...bike, model: 'BBB2', specs: {} },
    ]);
    expect(summary.join(' ')).not.toContain('a la par');
  });

  it('avisa de que un empate no cuenta con la moto sin el dato', () => {
    const bikes = [100, 100, undefined].map((powerKw, index) => ({
      ...(testBikes[0] as IndexedBike),
      id: `${index}`,
      model: `Prueba ${index + 1}`,
      specs: powerKw ? { powerKw } : {},
    }));
    expect(
      compare('prueba 1 vs prueba 2 vs prueba 3', bikes).summary.join(' '),
    ).toContain('De las que tienen el dato, en potencia están a la par');
  });

  it('no declara ganadora si las dos cifras se muestran iguales', () => {
    const [first, second] = [11, 10.7].map((powerKw, index) => ({
      ...(testBikes[0] as IndexedBike),
      id: `${index}`,
      model: `Prueba ${index + 1}`,
      specs: { powerKw },
    })) as [IndexedBike, IndexedBike];
    const { rows } = compare('prueba 1 vs prueba 2', [first, second]);
    expect(rows.find(({ label }) => label === 'Potencia')?.best).toEqual([]);
  });

  it('no declara ganadora por una diferencia mínima', () => {
    const { rows, summary } = compare('z900 2018 vs z900 2025');
    expect(rows.find(({ label }) => label === 'Potencia')?.best).toEqual([]);
    expect(summary.join(' ')).toContain('En potencia están a la par');
  });

  it('con tres motos, dos pueden empatar por delante de la tercera', () => {
    const { rows } = compare('r1 vs gsxr1000 vs z900');
    expect(rows.find(({ label }) => label === 'Potencia')?.best).toEqual([
      0, 1,
    ]);
  });

  it('no recomienda dos motos distintas por pesar menos', () => {
    const catalog = [
      { weightKg: 200, dryWeightKg: 190 },
      { weightKg: 210, dryWeightKg: 180 },
    ].map((specs, index) => ({
      ...(testBikes[0] as IndexedBike),
      id: `${index}`,
      model: `Prueba ${index + 1}`,
      specs,
    }));
    expect(compare('prueba 1 vs prueba 2', catalog).summary).toContain(
      'Elige la Prueba 1 si buscas menos peso.',
    );
  });

  it('compara la autonomía de una eléctrica con la estimada de una de gasolina', () => {
    const catalog = testBikes.map((bike) =>
      bike.model === 'CE 04'
        ? { ...bike, specs: { ...bike.specs, rangeKm: 130 } }
        : bike,
    );
    expect(compare('cb500f vs ce 04', catalog).summary.join(' ')).toContain(
      'La CB500F es la que más autonomía tiene, con 489 km, frente a 130 km de la CE 04.',
    );
  });

  it('calcula la autonomía con el depósito y el consumo', () => {
    const { rows, summary } = compare('cb500f vs mt07');
    expect(summary).toContain(
      'La autonomía de las de gasolina es una estimación: depósito entre consumo.',
    );
    expect(rows.find(({ label }) => label === 'Autonomía')).toEqual({
      label: 'Autonomía',
      values: ['489 km', '326 km'],
      best: [0],
    });
  });

  it('no echa en falta el consumo de gasolina de una eléctrica', () => {
    const summary = compare('z900 2018 vs ce 04').summary.join(' ');
    expect(summary).toContain('BMW CE 04 (scooter, eléctrica');
    expect(summary).not.toMatch(/Sin datos de la CE 04:[^.]*consumo/);
  });

  it('no da por perdidos los datos que una eléctrica no tiene', () => {
    const { rows } = compare('ce 04 vs cb500f');
    const row = (name: string) => rows.find(({ label }) => label === name);
    expect(row('Cilindros')?.values[0]).toBe('No aplica');
    expect(row('Consumo')?.values[0]).toBe('No aplica');
    const electrics = compare('prueba vs ce 04', [
      ...testBikes,
      {
        ...(testBikes.find(({ model }) => model === 'CE 04') as IndexedBike),
        id: 'prueba',
        model: 'Prueba',
      },
    ]);
    expect(electrics.bikes).toHaveLength(2);
    expect(electrics.rows.map(({ label }) => label)).not.toContain('Cilindros');
  });
});
