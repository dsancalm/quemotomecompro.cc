import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { testBikes } from './testBikes';
import { compare, like, matching, modelsFor, recommend } from './testSearch';

describe('buscar por nombre', () => {
  it.each([
    ['yamaha mt07', 'MT-07'],
    ['mt 7', 'MT-07'],
    ['gsxr1000', 'GSX-R 1000'],
    ['r125', 'YZF-R125'],
    ['vstrom', 'V-Strom 650'],
    ['africa twin', 'CRF1100L Africa Twin'],
    ['sh125', 'SH125AD'],
    ['ducati 916', '916'],
    ['916', '916'],
    ['gs 1250', 'R 1250 GS'],
    ['cb650ra', 'CB650R'],
  ])('«%s» encuentra la %s', (query, model) => {
    expect(matching(query)).toEqual([model]);
  });

  it.each([
    ['gs', 'R 1250 GS'],
    ['la gs', 'R 1250 GS'],
    ['scoopy', 'SH125AD'],
    ['honda scoopy 125', 'SH125AD'],
    ['husky', 'TE 300'],
    ['dl650', 'V-Strom 650'],
  ])('entiende el apodo «%s»', (query, model) => {
    expect(modelsFor(query, testBikes)).toEqual([model]);
  });

  it.each(['que moto te gusta', 'moto con mas cc', 'mido 170 cm'])(
    'en «%s» no hay ningún modelo',
    (query) => {
      const catalog = [
        like('Scorpa', '300 cc', { category: 'trial' }),
        like('Honda', 'CM125', { registrations: 9000 }),
        ...testBikes,
      ];
      const models = modelsFor(query, catalog);
      for (const model of ['300 cc', 'TE 300', 'CM125'])
        expect(models).not.toEqual([model]);
    },
  );

  it.each([
    'naked, no quiero la kawasaki z900',
    'naked, la kawasaki z900 no me convence',
    'naked, ni loco me compro la kawasaki z900',
    'no quiero la kawasaki z900 porque me salio mala, naked',
  ])(
    '«%s» rechaza esa moto, no la marca ni las que la llevan en el nombre',
    (query) => {
      const catalog = [
        like('Bajaj', 'Kawasaki Caliber', { category: 'naked' }),
        ...testBikes,
      ];
      expect(recommend(query, catalog).criteria).toEqual([
        'Tipo: naked',
        'Que no sea «z900»',
      ]);
    },
  );

  it('«ultra» y «carrera» no son la moto que se llama así', () => {
    const catalog = [
      like('Harley-Davidson', 'Ultra Limited', {}),
      like('Cyclone', 'Carrera 125', {}),
      ...testBikes,
    ];
    expect(modelsFor('ultra ligera', catalog)).toContain('CB500F');
    expect(modelsFor('moto de carrera', catalog)).toContain('YZF-R1');
  });

  it('el nombre de una moto no se lee como un tipo ni como un uso', () => {
    const catalog = [
      like('KTM', '790 Adventure', { category: 'adventure' }),
      like('Macbor', 'Montana XR5', { category: 'adventure' }),
      ...testBikes,
    ];
    expect(modelsFor('790 adventure', catalog)).toEqual(['790 Adventure']);
    expect(modelsFor('macbor montana', catalog)).toEqual(['Montana XR5']);
  });

  it('una marca que es también parte de un modelo ajeno no se busca aparte', () => {
    const catalog = [
      like('Mash', 'X-Ride 650', {}),
      like('Mash', 'Six Hundred', {}),
      like('Ride', 'Classic 125', {}),
    ];
    expect(modelsFor('mash x-ride 650', catalog)).toEqual(['X-Ride 650']);
  });

  it('el apellido histórico de una moto no es otra moto', () => {
    const catalog = [...testBikes, like('Triumph', 'Speed Four', {})];
    expect(modelsFor('cb 500 four', catalog)).toEqual(['CB500F']);
  });

  it('un destino no es un modelo', () => {
    expect(matching('trail para viajar por africa')).toContain('V-Strom 650');
  });

  it('no parte los números: z90 no es la z900', () => {
    expect(matching('z90')).toEqual([]);
  });

  it('pone el nombre exacto antes que sus variantes y muestra las generaciones', () => {
    expect(matching('z900')).toEqual(['Z900', 'Z900', 'Z900 RS']);
  });

  it('entre las que llevan el nombre, prefiere la básica más matriculada', () => {
    const [bike] = testBikes as [IndexedBike];
    const catalog = [
      { model: 'Ninja 650', registrations: 900 },
      { model: 'Ninja 400', registrations: 200 },
      { model: 'Ninja Performance', registrations: 5000 },
    ].map((data) => ({ ...bike, ...data, id: data.model }));
    expect(
      recommend('kawasaki ninja', catalog).candidates.map(
        ({ bike: { model } }) => model,
      ),
    ).toEqual(['Ninja 650', 'Ninja 400', 'Ninja Performance']);
  });

  it('un nombre a secas es el modelo que se vende, no una ficha suelta que se llame igual', () => {
    const catalog = [
      like('Ducati', 'Multistrada', { yearTo: 2018, registrations: 6 }),
      like('Ducati', 'Multistrada V4', { yearTo: 2026, registrations: 647 }),
      like('Honda', 'CB500', {
        yearFrom: 1993,
        yearTo: 1997,
        registrations: 833,
      }),
      like('Honda', 'CB500', {
        yearFrom: 2015,
        yearTo: 2015,
        registrations: 7,
      }),
    ];
    expect(modelsFor('multistrada', catalog)[0]).toBe('Multistrada V4');
    const { bikes, summary } = compare('multistrada vs cb500', catalog);
    expect(bikes.map(({ model, yearTo }) => [model, yearTo])).toEqual([
      ['Multistrada V4', 2026],
      ['CB500', 1997],
    ]);
    // Se ha elegido una moto entre varias, por lo que se debe indicar.
    expect(summary.join(' ')).toContain('Se usa la Ducati Multistrada V4.');
  });

  it('«r125» es la YZF-R125 y no la de otra marca que se vende menos', () => {
    const catalog = [
      ...testBikes,
      like('Voge', 'R125', { yearTo: 2026, registrations: 600 }),
    ];
    expect(modelsFor('r125 vs z900', catalog)[0]).toBe('YZF-R125');
  });

  it('encuentra las Vespa aunque la marca de la ficha sea Piaggio', () => {
    const catalog = [
      like('Vespa', 'PX 200', { yearTo: 2002, registrations: 122 }),
      like('Piaggio', 'Vespa GTS 300', { yearTo: 2026, registrations: 592 }),
      like('Piaggio', 'Liberty 125', { yearTo: 2026, registrations: 40000 }),
      like('Kawasaki', 'Z900', {}),
    ];
    expect(modelsFor('vespa', catalog)).toEqual(['Vespa GTS 300', 'PX 200']);
    expect(modelsFor('vespa gts 300 vs z900', catalog)[0]).toBe(
      'Vespa GTS 300',
    );
    expect(modelsFor('no quiero vespa', catalog)).not.toContain(
      'Vespa GTS 300',
    );
  });

  it('el nombre exacto con su marca no se lee como tipo, precio ni palabra suelta', () => {
    const catalog = [
      like('KTM', '790 Adventure', { registrations: 9000 }),
      like('KTM', '890 Adventure', { registrations: 100 }),
      like('Zontes', '368K', { registrations: 100 }),
      like('Zontes', '368G', { registrations: 9000 }),
      like('Zontes', '125 U', { registrations: 100 }),
      like('Zontes', '125X', { registrations: 9000 }),
      like('Zero', 'DS', { registrations: 9000 }),
      like('Zero', 'S', { registrations: 100 }),
      like('SYM', 'VS 125', { registrations: 100 }),
      like('Rieju', 'Nuuk', {}),
      like('Nuuk', 'Cityk', {}),
      ...testBikes,
    ];
    for (const name of [
      'KTM 890 Adventure',
      'Zontes 368K',
      'Zontes 125 U',
      'Zero S',
      'SYM VS 125',
    ]) {
      const [bike] = recommend(name, catalog).candidates;
      expect(`${bike?.bike.brand} ${bike?.bike.model}`).toBe(name);
      const [first] = compare(`${name} vs z900`, catalog).bikes;
      expect(`${first?.brand} ${first?.model}`).toBe(name);
    }
    expect(modelsFor('rieju nuuk vs z900', catalog)[0]).toBe('Nuuk');
    expect(recommend('naked vs trail', catalog).total).toBeGreaterThan(1);
  });

  it('un número redondo es una cilindrada aunque exista un modelo que se llame así', () => {
    const [bike] = testBikes as [IndexedBike];
    const catalog = [...testBikes, { ...bike, id: '@125', model: '@125' }];
    expect(recommend('scooter 125', catalog).criteria).toContain(
      'Cilindrada: de 113 a 138 cc',
    );
  });

  it('el carnet A2 no es un modelo aunque una versión se llame así', () => {
    const catalog = [...testBikes, like('Triumph', 'Street Triple S A2')];
    for (const query of ['tengo el a2 y quiero una naked', 'triumph para a2'])
      expect(recommend(query, catalog).criteria.join(), query).not.toContain(
        '«',
      );
    expect(modelsFor('street triple s a2', catalog)).toEqual([
      'Street Triple S A2',
    ]);
  });

  it('una palabra corriente no es el modelo que se llama igual', () => {
    const catalog = [
      ...testBikes,
      like('Fantic', 'Caballero 500'),
      like('Derbi', 'Senda 125'),
      like('Vertigo', 'Combat 300'),
    ];
    for (const query of [
      'moto para un caballero de 1,80',
      'una moto para la senda del monte',
      'me da vertigo una moto alta',
    ])
      expect(recommend(query, catalog).total, query).toBeGreaterThan(1);
    for (const [query, model] of [
      ['caballero', 'Caballero 500'],
      ['busco una caballero de segunda mano', 'Caballero 500'],
      ['fantic caballero para ciudad', 'Caballero 500'],
      ['derbi senda para el monte', 'Senda 125'],
      ['una vertigo', 'Combat 300'],
    ] as const)
      expect(modelsFor(query, catalog), query).toEqual([model]);
  });

  it('con la marca, un número redondo sigue siendo la cilindrada', () => {
    const catalog = [
      ...testBikes,
      like('Honda', '@125', { yearTo: 2002, registrations: 5 }),
    ];
    expect(recommend('honda 125', catalog).criteria).toEqual([
      'Marca: Honda',
      'Cilindrada: de 113 a 138 cc',
    ]);
  });

  it.each(['super', 'centro', 'aventura', 'cosa', 'pro', 'light', 'pa'])(
    '«%s» en una frase no es el nombre de un modelo',
    (word) => {
      const catalog = [...testBikes, like('Rieju', `${word} 50`, {})];
      expect(
        recommend(`moto ${word} para ciudad`, catalog).total,
      ).toBeGreaterThan(1);
    },
  );
});
