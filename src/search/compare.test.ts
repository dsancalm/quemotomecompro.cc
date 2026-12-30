import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { answer } from './answer';
import { THIS_YEAR } from './bikes';
import { testBikes } from './testBikes';
import { compare, like, modelsFor, recommend } from './testSearch';

describe('comparar', () => {
  const compared = (query: string) =>
    compare(query).bikes.map(({ model }) => model);

  it('el año tras una coma no es otra moto', () => {
    expect(recommend('z900, de 2019').criteria).toEqual([
      'Modelo: «z900»',
      'Año 2019',
    ]);
  });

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
    expect(compare(query).summary.join(' ')).not.toContain(
      'No se ha encontrado',
    );
    expect(compared(query)).toEqual(['Z900', 'CB650R']);
  });

  it.each([
    'naked o trail',
    'naked vs trail',
    'proteccion contra el viento para viajar',
    'comparto la moto con mi mujer, una vstrom',
    'suzuki trail 650 o 1000',
  ])('«%s» no es una comparativa de modelos', (query) => {
    expect(answer(query, testBikes).kind).toBe('recommendation');
  });

  it.each([
    ['peso 100 kg, mt07 o z900', ['MT-07', 'Z900']],
    ['tengo un dilema: mt07 o z900', ['MT-07', 'Z900']],
    ['mi mujer prefiere la mt07 y yo la z900', ['MT-07', 'Z900']],
    ['he probado la mt07 y la z900 y no me decido', ['MT-07', 'Z900']],
    ['mt07 vs z900, no me gusta nada honda', ['MT-07', 'Z900']],
    ['mt07 vs z900 no me gustan nada las honda', ['MT-07', 'Z900']],
    ['carnet a de 10 años, mt07 vs z900', ['MT-07', 'Z900']],
  ])('«%s» compara las dos', (query, models) => {
    expect(compared(query)).toEqual(models);
  });

  it.each([
    ['gsf 600 s vs z900', 'Bandit 600 S'],
    ['gsf600n vs z900', 'Bandit 600'],
    ['multi 950 vs z900', 'Multistrada 950'],
    ['zx-4rr vs z900', 'Ninja ZX-4R'],
    ['883 vs z900', 'Iron 883'],
    ['tuono factory v4 vs z900', 'Tuono V4 Factory'],
    ['sportster iron 883 vs z900', 'Iron 883'],
    ['fazer fz8 vs z900', 'FZ8'],
    ['fz6 s2 vs z900', 'FZ6'],
    ['primavera s 125 vs z900', 'Primavera 125'],
  ])('«%s» compara la %s', (query, model) => {
    const catalog = [
      like('Suzuki', 'Bandit 600'),
      like('Suzuki', 'Bandit 600 S'),
      like('Ducati', 'Multistrada 950'),
      like('Ducati', 'Multistrada V4', { registrations: 9000 }),
      like('Kawasaki', 'Ninja ZX-4R'),
      like('Harley-Davidson', 'Iron 883'),
      like('Harley-Davidson', 'Sportster 1200', { registrations: 9000 }),
      like('Aprilia', 'Tuono V4 Factory'),
      like('Aprilia', 'Tuono 125', { registrations: 9000 }),
      like('Yamaha', 'FZS600 Fazer', { registrations: 9000 }),
      like('Yamaha', 'FZ8'),
      like('Yamaha', 'FZ6'),
      like('Silence', 'S02'),
      like('Vespa', 'Primavera 125'),
      ...testBikes,
    ];
    expect(compare(query, catalog).bikes.map((bike) => bike.model)).toEqual([
      model,
      'Z900',
    ]);
  });

  it('nombres de tres letras, años y cilindrada común distinguen las motos', () => {
    const catalog = [
      like('Honda', 'PCX125', { category: 'scooter' }),
      like('Yamaha', 'NMAX 125', { category: 'scooter' }),
      like('Yamaha', 'XMAX 300', { category: 'scooter', registrations: 9000 }),
      like('Yamaha', 'XMAX 125', { category: 'scooter' }),
      like('BMW', 'F 800 GS', { yearFrom: 2008, yearTo: 2013 }),
      like('BMW', 'R 1250 GS', { yearFrom: 2018, yearTo: 2024 }),
      ...testBikes,
    ];
    const models = (query: string) =>
      compare(query, catalog).bikes.map(({ model }) => model);
    expect(models('la nmax gasta menos que la pcx?')).toEqual([
      'NMAX 125',
      'PCX125',
    ]);
    expect(models('gs 2010 vs gs 2020')).toEqual(['F 800 GS', 'R 1250 GS']);
    expect(models('busco scooter 125: nmax, pcx o xmax')).toEqual([
      'NMAX 125',
      'PCX125',
      'XMAX 125',
    ]);
  });

  it('sin decir el año compara las que se vendieron a la vez', () => {
    const catalog = [
      like('BMW', 'F 800 GS', { yearFrom: 2024, yearTo: 2026 }),
      like('BMW', 'F 800 GS', { yearFrom: 2008, yearTo: 2018 }),
      like('Triumph', 'Tiger 800', { yearFrom: 2010, yearTo: 2015 }),
      ...testBikes,
    ];
    const yearsFor = (query: string) =>
      compare(query, catalog).bikes.map(({ yearFrom }) => yearFrom);
    expect(yearsFor('f800gs vs tiger 800')).toEqual([2008, 2010]);
    expect(yearsFor('f800gs 2025 vs tiger 800')[0]).toBe(2024);
    expect(yearsFor('f800gs vs mt07')).toEqual([2024, 2014]);
  });

  it('una moto que falta se dice y su cifra no filtra', () => {
    const { bikes, summary } = compare('kymco downtown 350 o z900', [
      like('Kymco', 'Agility City 125', { category: 'scooter' }),
      ...testBikes,
    ]);
    expect(bikes.map(({ model }) => model)).toEqual(['Z900']);
    expect(summary.join(' ')).toContain('«kymco downtown 350»');
  });

  it('responde cuál se vende más aunque las dos se vendan mucho', () => {
    const { summary } = compare('cual se vende mas, la foo o la bar', [
      like('Yamaha', 'Foo', { registrations: 60_000 }),
      like('Honda', 'Bar', { registrations: 90_000 }),
    ]);
    expect(summary.join(' ')).toContain('Honda Bar');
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

  it.each([
    'en vez de la mt07 quiero la z900',
    'no quiero la mt07 sino la z900',
    'no la mt07, la z900',
    'mt07 no, z900 si',
    'z900 si, mt07 no',
    'no me gusta la mt07, la z900 si',
  ])('no compara la que se rechaza: «%s»', (query) => {
    const { candidates } = recommend(query);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.every(({ bike }) => /^Z900/.test(bike.model))).toBe(true);
  });

  it('la versión que sigue al nombre no es otra moto', () => {
    const catalog = [
      like('Yamaha', 'XT1200Z Super Ténéré', {}),
      like('Voge', 'DS800X Rally', {}),
      like('Yamaha', 'Ténéré 700', {}),
      ...testBikes,
    ];
    expect(modelsFor('yamaha tenere 700 rally', catalog)).toEqual([
      'Ténéré 700',
    ]);
    expect(modelsFor('kawasaki z900 xt', catalog)).not.toContain(
      'XT1200Z Super Ténéré',
    );
  });

  it('no parte por la mitad lo que se pide además de comparar', () => {
    for (const query of [
      'z900 vs mt-07 para ir con mi mujer',
      'z900 vs mt-07 para llevar a mi hijo y viajar',
    ])
      expect(compare(query).summary.join(' ')).toContain('«Llevar pasajero»');
  });

  it.each([
    ['mt07 o 09', ['MT-07', 'MT-09']],
    ['la mt-07 o la 09 para ciudad', ['MT-07', 'MT-09']],
    ['mt 07 vs 09', ['MT-07', 'MT-09']],
    ['cb500f o x', ['CB500F', 'CB500X']],
    ['duke 125 o 390', ['125 Duke', '390 Duke']],
  ])('en «%s» la segunda hereda el nombre de la primera', (query, models) => {
    const catalog = [
      like('Yamaha', 'MT-09', {}),
      like('Honda', 'CB500X', {}),
      like('KTM', '125 Duke', {}),
      like('KTM', '390 Duke', {}),
      ...testBikes,
    ];
    expect(modelsFor(query, catalog)).toEqual(models);
  });

  it.each(['z900se vs mt07', 'z900 vs mt07 cual corre mas'])(
    'la versión pegada o la pregunta no impiden comparar «%s»',
    (query) => {
      expect(modelsFor(query, testBikes)).toEqual(['Z900', 'MT-07']);
    },
  );

  it('avisa si otra marca vende más una que se llama igual', () => {
    const { summary } = compare('dominator vs z900', [
      like('Norton', 'Dominator', { registrations: 40 }),
      like('Honda', 'NX650 Dominator', { registrations: 300, yearTo: 2002 }),
      ...testBikes,
    ]);
    expect(summary.join(' ')).toContain('Hay varios modelos con ese nombre');
  });

  it('la que se rechaza antes de comparar no estropea la comparativa', () => {
    expect(modelsFor('no quiero la mt07, z900 vs cb650r', testBikes)).toEqual([
      'Z900',
      'CB650R',
    ]);
  });

  it('la GSA es la GS Adventure, no una GS con ABS', () => {
    const catalog = [
      like('BMW', 'R 1250 GS', { registrations: 9000 }),
      like('BMW', 'R 1250 GS Adventure', { registrations: 3000 }),
    ];
    expect(modelsFor('r1250gs vs r1250gsa', catalog)).toEqual([
      'R 1250 GS',
      'R 1250 GS Adventure',
    ]);
  });

  it('«monster 821 o 937» son dos motos, aunque la segunda no lleve el número en el nombre', () => {
    const catalog = [
      ...testBikes,
      like('Ducati', 'Monster', { specs: { displacementCc: 937 } }),
    ];
    expect(modelsFor('ducati monster 821 o 937', catalog)).toEqual([
      'Monster 821',
      'Monster',
    ]);
  });

  it('con una época, compara la generación de entonces', () => {
    const catalog = [
      like('Honda', 'CBR600F', { yearFrom: 1991, yearTo: 1998 }),
      like('Honda', 'CBR600F', { yearFrom: 2011, yearTo: 2013 }),
      like('Kawasaki', 'ZZ-R600', { yearFrom: 1990, yearTo: 2006 }),
    ];
    const { bikes } = compare('cbr600f vs zzr600 de los 90', catalog);
    expect(bikes.map(({ yearFrom }) => yearFrom)).toEqual([1991, 1990]);
  });

  it('responde primero a lo que se pregunta y a cuál elegir, y luego da las cifras', () => {
    const { summary, verdict } = compare('z900 vs cb650r cual es mas bajita');
    expect(verdict[0]).toContain('encaja mejor la Honda CB650R');
    expect(verdict[1]).toMatch(/^Elige /);
    expect(summary[0]).toBe(verdict[0]);
    expect(summary.findIndex((one) => one.startsWith('Elige '))).toBeLessThan(
      summary.findIndex((one) => one.includes('frente a')),
    );
  });

  it('de la que no es de A2 dice que se puede limitar', () => {
    expect(compare('mt07 o cb650r para el a2').summary.join(' ')).toContain(
      'La Yamaha MT-07 necesita el carnet A, aunque por potencia se podría limitar para el A2.',
    );
  });

  // No se puede decir a la vez que no cumple y que no se puede calcular.
  it('de una moto de tres ruedas no dice que no cumple el carnet', () => {
    const [z900] = testBikes as [IndexedBike];
    const trike = {
      ...z900,
      id: 'piaggio-mp3-500-2019',
      brand: 'Piaggio',
      model: 'MP3 500',
      category: 'scooter',
    } as const;
    const { summary } = compare('mp3 500 vs cb650r, con el a2', [
      ...testBikes,
      trike,
    ]);
    expect(summary.join(' ')).not.toMatch(/MP3 500 (?:no cumple|necesita)/);
    expect(summary.join(' ')).toContain(
      'Para «Carnet A2» no se puede elegir porque falta el dato de alguna.',
    );
  });

  it('a partir de cierta potencia, para la carretera no destaca la más potente', () => {
    const { summary } = compare('mt07 vs z900 para carretera');
    expect(summary[0]).toContain('«Potencia para carretera» no destaca');
  });

  // El carnet es el primer límite de quien empieza, y en la tabla solo es una fila más.
  it('dice cuáles se pueden llevar con el carnet más bajo', () => {
    const ride = (...models: string[]) =>
      compare(models.join(' vs ')).summary.find((one) =>
        one.startsWith('Con el '),
      );
    expect(ride('cb500f', 'mt07')).toBe(
      'Con el A2 solo puedes llevar la CB500F. La MT-07 se puede llevar si se limita.',
    );
    expect(ride('mt07', 'cb650r', 'z900')).toBe(
      'Con el A2 solo puedes llevar la MT-07 y la CB650R, si se limitan.',
    );
    expect(ride('yzf-r125', 'cb500f', 'mt07')).toBe(
      'Con el A1, o con el B desde hace tres años, solo puedes llevar la YZF-R125.',
    );
    expect(compare('yzf-r125 vs cb500f').rows[1]?.values).toEqual([
      'A1 o B',
      'A2',
    ]);
    expect(ride('mt07', 'cb650r')).toBeUndefined();
    const { rows } = compare('cb500f vs mt07');
    expect(rows[1]).toMatchObject({
      label: 'Carnet mínimo',
      values: ['A2', 'A o A2 limitada'],
    });
  });

  it('a las que les falta lo mismo las nombra juntas', () => {
    const catalog = ['A100', 'B200', 'C300'].map((model, i) =>
      like('Honda', model, {
        specs: i ? { powerKw: 50 } : { ...testBikes[0]?.specs },
      }),
    );
    const gaps = compare('a100 vs b200 vs c300', catalog).summary.filter(
      (text) => text.includes('consta'),
    );
    expect(gaps).toEqual([
      expect.stringMatching(/^De la B200 y la C300 no constan /),
    ]);
  });

  it('con cifra y año, busca la generación de ese año', () => {
    const hornet = (yearFrom: number, yearTo: number) =>
      like('Honda', 'CB600F Hornet', {
        yearFrom,
        yearTo,
        specs: { displacementCc: 599 },
      });
    const { bikes } = compare('hornet 600 2005 vs z900', [
      hornet(2000, 2006),
      hornet(2007, 2015),
      ...testBikes,
    ]);
    expect(bikes[0]?.yearTo).toBe(2006);
  });

  it('avisa si la que se llama así tiene versiones más recientes', () => {
    const { summary } = compare('thruxton vs z900', [
      like('Triumph', 'Thruxton', { yearTo: 2016, registrations: 900 }),
      like('Triumph', 'Thruxton RS', { yearTo: 2026, registrations: 100 }),
      ...testBikes,
    ]);
    expect(summary.join(' ')).toContain('hay versiones más recientes');
  });

  it('una que dejó de venderse hace mucho no tapa a las actuales', () => {
    const catalog = [
      like('Triumph', 'Tiger 900', { yearTo: 2000, registrations: 80 }),
      like('Triumph', 'Tiger 900 GT Pro', {
        yearTo: 2026,
        registrations: 1200,
      }),
      ...testBikes,
    ];
    expect(modelsFor('tiger 900 vs z900', catalog)[0]).toBe('Tiger 900 GT Pro');
  });

  it('encuentra por la cilindrada la que no la lleva en el nombre', () => {
    const catalog = [
      like('Triumph', 'Street Triple RS', {
        registrations: 1000,
        specs: { displacementCc: 765 },
      }),
      like('Triumph', 'Street Triple 765 Moto2', { registrations: 60 }),
      ...testBikes,
    ];
    for (const query of [
      'street triple 765 vs z900',
      'street triple 765 rs vs z900',
    ])
      expect(modelsFor(query, catalog)[0]).toBe('Street Triple RS');
  });

  it('el VS de una SYM no separa dos motos', () => {
    const catalog = [
      like('SYM', 'VS 125', {}),
      like('SYM', 'Jet 14 125', {}),
      ...testBikes,
    ];
    expect(modelsFor('sym vs 125 vs sym jet 14 125', catalog)).toEqual([
      'VS 125',
      'Jet 14 125',
    ]);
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
    expect(compared('z900 vs cb650r, la mt07 no')).toEqual(['Z900', 'CB650R']);
    expect(compared('la mt07 no me gusta, z900 o cb650r')).toEqual([
      'Z900',
      'CB650R',
    ]);
  });

  it('no cambia la que se rechaza por la de otra marca', () => {
    const catalog = [
      like('Honda', 'ADV125', {}),
      like('Mitt', 'ADV 125', {}),
      ...testBikes,
    ];
    expect(
      modelsFor(
        'z900 vs honda crf1100l africa twin pero no la mitt adv 125',
        catalog,
      ),
    ).toEqual(['Z900', 'CRF1100L Africa Twin']);
  });

  it('la marca con una cifra y un uso no son dos modelos', () => {
    const catalog = [
      like('Scomadi', 'Gran Turismo 125', {}),
      like('Hanway', 'Pista 125', {}),
      ...testBikes,
    ];
    for (const query of [
      'sport turismo honda de 650cc',
      'honda 650 para turismo',
      'honda 650 para pista',
    ])
      expect(answer(query, catalog).kind).toBe('recommendation');
  });

  it('dice qué moto no encuentra', () => {
    const { bikes, summary } = compare('z900 vs sv650');
    expect(bikes).toHaveLength(1);
    expect(summary.join(' ')).toContain(
      'No se ha encontrado «sv650» en el catálogo',
    );
    expect(compare('foo vs bar').bikes).toEqual([]);
  });

  it('elige por la cifra que acompaña al nombre', () => {
    expect(compared('duke 390 vs monster 821')).toEqual([
      '390 Duke',
      'Monster 821',
    ]);
    expect(compared('la 916 vs harley 883')).toEqual(['916', 'Sportster 883']);
  });

  it('con la cifra en medio no pierde el apellido del modelo', () => {
    const catalog = [
      like('KTM', '890 Duke', { registrations: 900 }),
      like('KTM', '890 Duke R', { registrations: 600 }),
      ...testBikes,
    ];
    expect(modelsFor('duke 890 r vs z900', catalog)[0]).toBe('890 Duke R');
  });

  it('reconoce el nombre comercial de las Voge', () => {
    const catalog = [
      like('Voge', 'DS525X', { specs: { displacementCc: 494 } }),
      like('Voge', '500DSX', { specs: { displacementCc: 471 } }),
      ...testBikes,
    ];
    expect(modelsFor('voge 525 dsx vs z900', catalog)).toEqual([
      'DS525X',
      'Z900',
    ]);
  });

  it('avisa si dos marcas tienen un modelo con el mismo nombre', () => {
    const catalog = [
      like('Voge', 'R125', { registrations: 9000 }),
      ...testBikes,
    ];
    const notice = 'Hay varios modelos con ese nombre. Se usa la Voge R125';
    expect(compare('r125 vs z900', catalog).summary.join(' ')).toContain(
      notice,
    );
    expect(
      compare('voge r125 vs z900', catalog).summary.join(' '),
    ).not.toContain(notice);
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
      'Hay varios modelos con ese nombre. Se usa la BMW R 1250 GS',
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
      'Hay varios modelos con ese nombre. Se usa la Triumph Street Triple RS.',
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

  it('sin la generación del año pedido usa la más cercana y lo dice', () => {
    const summary = compare('z900 2010 vs cb650r').summary.join(' ');
    expect(summary).toContain(
      'El catálogo no incluye la Kawasaki Z900 de 2010. En su lugar se usa la de',
    );
    expect(summary).not.toContain('se usa la de 2025-2026');
  });

  it('el código detrás del nombre es de la misma moto', () => {
    const catalog = [
      like('Honda', 'CB750 Hornet', { registrations: 9000 }),
      like('Honda', 'CB1000 Hornet'),
      like('Honda', 'CB1000R', { registrations: 5000 }),
      like('Honda', 'VT750C Shadow', { registrations: 9000 }),
      like('Honda', 'VT600C Shadow'),
      like('Yamaha', 'MT-09'),
      like('Aprilia', 'Tuono V4 Factory'),
    ];
    const models = (query: string) => {
      const result = answer(query, catalog);
      return result.kind === 'comparison'
        ? result.bikes.map(({ model }) => model)
        : [];
    };
    expect(models('honda hornet cb1000 vs yamaha mt-09')).toEqual([
      'CB1000 Hornet',
      'MT-09',
    ]);
    expect(models('honda shadow vt600 vs yamaha mt-09')).toEqual([
      'VT600C Shadow',
      'MT-09',
    ]);
    // Un apellido que no existe no debe seleccionar la moto de otra marca.
    expect(models('mt-09 factory vs hornet cb1000')).toEqual([
      'MT-09',
      'CB1000 Hornet',
    ]);
  });

  it.each(['cb500f/cb500x', 'compara cb500f cb500x'])(
    'en «%s» el mismo código con otra letra es otra moto',
    (query) => {
      const catalog = [like('Honda', 'CB500F'), like('Honda', 'CB500X')];
      expect(modelsFor(query, catalog)).toEqual(['CB500F', 'CB500X']);
    },
  );

  it('la cifra que empieza el nombre siguiente no es de la anterior', () => {
    const catalog = [
      like('Yamaha', 'Tracer 9'),
      like('KTM', '790 Duke'),
      like('KTM', '125 Duke', { registrations: 9000 }),
    ];
    expect(modelsFor('compara tracer 9 790 duke', catalog)).toEqual([
      'Tracer 9',
      '790 Duke',
    ]);
  });

  it('el nombre y su código juntos son una sola moto', () => {
    const catalog = [
      like('Honda', 'Super Cub 125'),
      like('Wottan', 'Civis-C 125'),
      like('Honda', 'Forza 125'),
      like('Honda', 'Forza 350'),
      like('Kawasaki', 'Vulcan S'),
      like('Kawasaki', 'VN900'),
      ...testBikes,
    ];
    expect(modelsFor('super cub c125 vs z900', catalog)).toEqual([
      'Super Cub 125',
      'Z900',
    ]);
    expect(modelsFor('forza nss350 vs z900', catalog)).toEqual([
      'Forza 350',
      'Z900',
    ]);
    expect(modelsFor('vulcan vn900 vs z900', catalog)).toEqual([
      'VN900',
      'Z900',
    ]);
  });

  it('la que se entrega a cambio solo se compara si no hay otras dos', () => {
    expect(compared('cambio mi mt07 por una z900 o una cb650r')).toEqual([
      'Z900',
      'CB650R',
    ]);
    expect(compared('cambio mi mt07 por una z900 o no')).toEqual([
      'MT-07',
      'Z900',
    ]);
  });

  it('un «no tengo» detrás no rechaza la moto', () => {
    expect(compare('z900 vs mt07 no tengo carnet').bikes).toHaveLength(2);
  });

  it('con una sola moto no dice que pesen lo mismo', () => {
    expect(
      compare('z900 vs ducati cual pesa mas').summary.join(' '),
    ).not.toContain('casi lo mismo');
  });

  it('responde cuál pesa más, aunque las cifras destaquen a la ligera', () => {
    expect(compare('z900 vs mt07 cual pesa mas').summary[0]).toMatch(
      /^La que más pesa es la Z900, con \d+ kg\.$/,
    );
    expect(
      compare('¿cuál es la más pesada, la z900 o la mt07?').summary[0],
    ).toMatch(/^La que más pesa es la Z900/);
  });

  it('si pesan casi lo mismo, lo dice con las cifras', () => {
    const catalog = [
      like('Yamaha', 'AAA', { specs: { weightKg: 183 } }),
      like('Kawasaki', 'BBB', { specs: { weightKg: 188 } }),
    ];
    expect(
      compare('yamaha aaa vs kawasaki bbb cual pesa mas', catalog).summary[0],
    ).toBe('Pesan casi lo mismo: 183 kg la AAA y 188 kg la BBB.');
  });

  it.each([
    ['mas de 100 cv', 'Potencia: más de 100 CV'],
    ['no mas de 100 cv', 'Potencia: hasta 100 CV'],
    ['100 cv o mas', 'Potencia: desde 100 CV'],
    ['deposito de mas de 17 litros', 'Depósito: más de 17 l'],
    ['consumo de menos de 5 l/100', 'Consumo: menos de 5 l/100 km'],
    ['mas de 300 km de autonomia', 'Autonomía: más de 300 km'],
    ['autonomia de mas de 300 km', 'Autonomía: más de 300 km'],
    ['asiento a 82 cm', 'Altura del asiento: hasta 82 cm'],
    ['entre 90 y 120 cv', 'Potencia: de 90 a 120 CV'],
    ['90-120 cv', 'Potencia: de 90 a 120 CV'],
    ['que pese 120 kg', 'Peso en orden de marcha: hasta 120 kg'],
    ['que haga 400 km sin repostar', 'Autonomía: desde 400 km'],
    ['al menos 90 cv pero no mas de 120', 'Potencia: de 90 a 120 CV'],
  ])('al comparar no pierde el límite de «%s»', (wish, criterion) => {
    const summary = compare(`z900 2018 vs cb650r con ${wish}`).summary;
    expect(summary.join(' ')).toContain(`«${criterion}»`);
    expect(summary.join(' ')).not.toContain('Cilindrada');
  });

  it('entiende la estatura escrita con apóstrofo', () => {
    expect(
      compare("z900 vs cb650r para persona de 1'65").summary.join(' '),
    ).toContain('Estatura de 1,65 m');
  });

  it('no aplica el A2 a quien dice que no lo tiene', () => {
    expect(
      compare('z900 vs cb650r, no tengo el a2').summary.join(' '),
    ).not.toContain('Carnet A2');
    // Una moto limitable no es de A2 de serie. Pedir las dos cosas la descartaría.
    expect(
      compare('z900 vs cb650r limitable a a2').summary.join(' '),
    ).not.toContain('Carnet A2');
  });

  it.each([
    ['Z900 vs CB650R 8000€', 'hasta 8000 €'],
    ['MT-07 vs Z900 hasta 2000€', 'hasta 2000 €'],
    ['Z900 vs CB650R 8000', 'hasta 8000 €'],
    ['Z900 vs MT-07 y 9 mil euros', 'hasta 9000 €'],
    ['Z900 vs MT-07 de 5000 a 9000 euros', 'de 5000 a 9000 €'],
  ])('en «%s» el precio no es parte del nombre', (query, price) => {
    const { bikes, summary } = compare(query);
    expect(bikes).toHaveLength(2);
    expect(summary.join(' ')).toContain(price);
    expect(summary.join(' ')).not.toMatch(
      /No se ha encontrado|El catálogo no incluye/,
    );
  });

  it('explica por qué no puede comparar', () => {
    expect(compare('z900 vs z900').summary.join(' ')).toContain(
      'Has escrito la misma moto más de una vez',
    );
    expect(compare('harley vs honda').summary.join(' ')).toContain(
      'solo se ha indicado la marca',
    );
  });

  it('compara cuatro como mucho y avisa', () => {
    const { bikes, summary } = compare(
      'z900 vs cb650r vs mt07 vs r1250gs vs vstrom',
    );
    expect(bikes).toHaveLength(4);
    expect(summary.join(' ')).toContain(
      'Se pueden comparar hasta 4 motos a la vez, así que queda fuera la Suzuki V-Strom 650.',
    );
    expect(summary.join(' ')).not.toMatch(/se usa la Suzuki V-Strom/i);
  });

  it('dice lo que se pide en la comparativa y no puede responder', () => {
    const { summary } = compare('z900 vs cb650r molona, cual es mas fiable');
    expect(summary).toContain(
      'El catálogo no permite valorar la fiabilidad, por lo que la respuesta no tiene en cuenta esa parte de la búsqueda.',
    );
    expect(summary).toContain('No se ha entendido «molona».');
    // El nombre que no se encuentra se indica en un solo aviso.
    expect(compare('z900 vs xk999').summary.join(' ')).not.toContain(
      'No se ha entendido',
    );
  });

  it('no niega que exista una marca del catálogo', () => {
    expect(compare('honda vs xk999').summary).toEqual([
      'De Honda solo se ha indicado la marca. Para comparar hace falta también el modelo.',
      'No se ha encontrado «xk999» en el catálogo. Revisa el nombre o escribe también la marca.',
    ]);
  });

  it('«vs» a secas no deja la página en blanco', () => {
    expect(recommend('vs').summary).toEqual([
      expect.stringContaining('No se ha entendido la búsqueda'),
    ]);
  });

  it('«¿la X pesa más que la Z?» las compara', () => {
    expect(compared('la z900 pesa mas que la cb650r?')).toEqual([
      'Z900',
      'CB650R',
    ]);
  });

  it('un dato suelto pregunta cuál gana en él', () => {
    const asked = (query: string) => compare(query).summary[0];
    expect(asked('z900 vs mt07, consumo')).toBe(
      asked('z900 vs mt07 cual gasta menos'),
    );
  });

  it('dice cuál encaja mejor con lo que además se pide', () => {
    const { summary } = compare('z900 vs cb500f para el a2');
    expect(summary.join(' ')).toContain('encaja mejor la Honda CB500F');
    expect(summary.join(' ')).toContain(
      'La Kawasaki Z900 necesita el carnet A.',
    );
    expect(
      compare('cb650r vs z900 la mas potente').summary.join(' '),
    ).toContain('encaja mejor la Kawasaki Z900');
  });

  it('lo que sigue a «que no gaste mucho y» se pide, no se rechaza', () => {
    const summary = compare(
      'z900 2018 vs cb650r que no gaste mucho y sea ligera',
    ).summary.join(' ');
    expect(summary).toContain('Para «Consumo bajo» y «Ligera» encaja mejor');
    expect(summary).not.toContain('No se pueden descartar');
  });

  it('no elige ninguna si falta el dato que decide', () => {
    const catalog = ['AAA300', 'BBB300'].map((model, i) =>
      like('Honda', model, { specs: { powerKw: 20 + i } }),
    );
    const summary = compare(
      'aaa300 vs bbb300, cual gasta menos',
      catalog,
    ).summary.join(' ');
    expect(summary).toContain('Para «La que menos gasta» no se puede elegir');
    expect(summary).not.toContain('encaja mejor');
  });

  it('no dice que gasta menos una de gasolina que una eléctrica', () => {
    const summary = compare('cb500f vs ce 04, cual gasta menos').summary;
    expect(summary.join(' ')).toContain(
      'Para «La que menos gasta» no se puede elegir porque falta el dato de alguna.',
    );
  });

  it.each([
    ['ligera', { weightKg: 380 }, { weightKg: 330 }],
    ['barata', { priceEur: 30000 }, { priceEur: 20000 }],
    ['que gaste poco', { consumptionL100Km: 9 }, { consumptionL100Km: 7.5 }],
  ])('entre dos que no son «%s» elige la que más se acerca', (wish, a, b) => {
    const catalog = [
      like('Honda', 'AAA300', { specs: a, yearTo: THIS_YEAR }),
      like('Honda', 'BBB300', { specs: b, yearTo: THIS_YEAR }),
    ];
    expect(
      compare(`aaa300 vs bbb300, ${wish}`, catalog).summary.join(' '),
    ).toContain('encaja mejor la Honda BBB300.');
  });

  // La tarifa de hace años no dice cuánto cuesta ahora la moto usada.
  describe('si una ya no se vende nueva', () => {
    const versus = (yearTo: number, wish = '') => {
      const { summary, rows } = compare(`aaa300 vs bbb300${wish}`, [
        like('Honda', 'AAA300', {
          specs: { priceEur: 3000, weightKg: 200 },
          yearFrom: 1996,
          yearTo,
        }),
        like('Honda', 'BBB300', {
          specs: { priceEur: 9000, weightKg: 180 },
          yearTo: THIS_YEAR,
        }),
      ]);
      return { text: summary.join(' '), rows };
    };

    it('no la recomienda por su tarifa, que se queda en la tabla', () => {
      expect(versus(THIS_YEAR - 1).text).toContain('tarifa más baja');
      const { text, rows } = versus(THIS_YEAR - 2);
      expect(text).not.toContain('tarifa más baja');
      expect(text).toContain('BBB300');
      expect(JSON.stringify(rows)).toContain('3000');
    });

    it('no elige la más barata', () => {
      expect(versus(THIS_YEAR - 1, ', la más barata').text).toContain(
        'encaja mejor la Honda AAA300',
      );
      expect(versus(THIS_YEAR - 2, ', la más barata').text).toContain(
        'no se puede elegir porque alguna ya no se vende nueva.',
      );
    });
  });

  // La web usa esta frase como titular, sin los requisitos incumplidos al lado.
  it('en conjunto, la que incumple algo se acerca más, no encaja mejor', () => {
    const overall = (wish: string) =>
      compare(`z900 vs cb650r, ${wish}`).summary.join(' ');
    expect(overall('de menos de 150 kg y mas de 200 cv')).toContain(
      'En conjunto, se acerca más la Kawasaki Z900.',
    );
    expect(overall('que pese poco y con mas de 100 cv')).toContain(
      'En conjunto, encaja mejor la Kawasaki Z900.',
    );
  });

  it('avisa de que gana por poco si la tabla lo da por empate', () => {
    const catalog = [200, 199].map((weightKg, i) =>
      like('Honda', `Prueba ${i + 1}`, { specs: { weightKg } }),
    );
    expect(
      compare('prueba 1 vs prueba 2, la mas ligera', catalog).summary.join(' '),
    ).toContain(
      'Para «La más ligera» encaja mejor, por poco, la Honda Prueba 2.',
    );
  });

  it('«¿cuál pesa menos?» nombra la de la cifra menor, y a las dos si es la misma', () => {
    const three = (weights: number[]) =>
      weights.map((weightKg, i) =>
        like('Honda', `Prueba ${i + 1}`, { specs: { weightKg } }),
      );
    const lightest = (weights: number[]) =>
      compare(
        'prueba 1, prueba 2 y prueba 3 ¿cuál pesa menos?',
        three(weights),
      ).summary.join(' ');
    expect(lightest([184, 187, 197])).toContain('por poco, la Honda Prueba 1.');
    expect(lightest([184, 184, 197])).toContain(
      'encajan mejor la Honda Prueba 1 y la Honda Prueba 2.',
    );
  });

  it('las que se están mirando se comparan aunque sean tres', () => {
    for (const lead of [
      'dudo entre',
      'estoy mirando',
      'me gustan',
      'me han ofrecido',
    ])
      expect(
        compare(`${lead} la mt-07, la z900 y la cb650r, quiero viajar`).bikes,
      ).toHaveLength(3);
    // Si se menciona un inconveniente, no se comparan: se busca otra moto.
    for (const query of [
      'estoy mirando la mt-07 pero me duele la espalda, busco una trail',
      'me han ofrecido la mt-07 y la z900 pero ninguna me convence, busco una trail',
      'me han ofrecido la mt-07 y la z900 pero son viejas, quiero una trail',
      'me gustan la mt-07 y la z900 pero son muy potentes, busco una trail',
      'me han ofrecido la mt-07 y la z900, pero quiero una trail',
    ])
      expect(recommend(query).criteria).toEqual(
        expect.arrayContaining([
          'Tipo: trail',
          expect.stringMatching(/^Que no sea «/),
        ]),
      );
  });

  it('dos años de la misma moto no son una comparativa', () => {
    expect(recommend('mt07, de 2018 o 2019').criteria).toEqual([
      'Modelo: «mt07»',
      'Años: 2018-2019',
    ]);
  });

  it('con dos superlativos dice cuál gana en cada uno', () => {
    expect(
      compare('z900 vs mt07, la mas potente y la mas ligera').summary.join(' '),
    ).toContain(
      'Para «La más potente» encaja mejor la Kawasaki Z900. Para «La más ligera» encaja mejor la Yamaha MT-07.',
    );
  });

  it('distingue por los años dos generaciones al elegir', () => {
    const catalog = [2010, 2020].map((year, i) =>
      like('Honda', 'AAA300', {
        yearFrom: year,
        yearTo: year,
        specs: { powerKw: 40 + i * 20 },
      }),
    );
    expect(
      compare(
        'aaa300 2010 vs aaa300 2020, la mas potente',
        catalog,
      ).summary.join(' '),
    ).toContain('encaja mejor la Honda AAA300 de 2020.');
  });

  it.each(['compara la z900 de 2018 con la de 2025', 'z900 2018 vs 2025'])(
    'en «%s» el segundo año es otra generación de la misma',
    (query) => {
      const { bikes, summary } = compare(query);
      expect(bikes.map(({ yearFrom }) => yearFrom)).toEqual([2017, 2025]);
      expect(summary.join(' ')).not.toContain('No se ha entendido');
    },
  );

  it.each([
    'z900 vs mt07 tengo una honda',
    'z900 vs mt07 vengo de una kawasaki',
    'z900 vs mt07 para uno que viene de honda',
    'z900 vs mt07 me gusta mas honda',
    'z900 vs mt07 no me gusta kawasaki',
  ])('en «%s», la marca del final no es la de la última moto', (query) => {
    expect(compared(query)).toEqual(['Z900', 'MT-07']);
  });

  it('avisa si compara una moto de la marca que no se quiere', () => {
    expect(compare('z900 vs mt07 que no sea yamaha').summary[0]).toBe(
      'Has escrito que no sea Yamaha, pero la comparativa incluye la Yamaha MT-07 porque aparece en tu búsqueda.',
    );
    expect(
      compare('z900 vs mt-07 vs yzf-r1 que no sea yamaha').summary[0],
    ).toMatch(/Yamaha MT-07 y la Yamaha YZF-R1 porque aparecen en tu búsqueda/);
  });

  it('cada una es de su año: el escrito, el de su edad o el actual', () => {
    const r1 = [
      like('Yamaha', 'YZF-R1', { yearFrom: 2004, yearTo: 2006 }),
      like('Yamaha', 'YZF-R1', { yearFrom: 2015, yearTo: 2026 }),
    ];
    const catalog = [
      ...testBikes.filter(({ model }) => model !== 'YZF-R1'),
      ...r1,
    ];
    const [old, current] = r1;
    expect(compare('r1 de 2004 vs r1 nueva', catalog).bikes).toEqual([
      old,
      current,
    ]);
    expect(compare('r1 de 21 años vs z900', catalog).bikes[0]).toBe(old);
    expect(compare('r1 vs z900', catalog).bikes[0]).toBe(current);
  });

  it.each([
    ['panigale 899 vs z900', '899 Panigale'],
    ['tiger 850 sport vs z900', 'Tiger 850 Sport'],
    ['street glide 2009 vs z900', 'Street Glide'],
  ])('«%s» encuentra la %s aunque otra se le parezca', (query, model) => {
    const catalog = [
      ...testBikes,
      like('Ducati', '899 Panigale', { specs: { displacementCc: 898 } }),
      like('Ducati', 'Panigale V2', {
        specs: { displacementCc: 890 },
        registrations: 9000,
      }),
      like('Triumph', 'Tiger 850 Sport'),
      like('Triumph', 'Tiger Sport'),
      like('Harley-Davidson', 'Street Glide', { yearFrom: 2009, yearTo: 2010 }),
      like('Harley-Davidson', 'CVO Street Glide', {
        yearFrom: 2023,
        yearTo: 2026,
        specs: { displacementCc: 1977 },
        registrations: 9000,
      }),
    ];
    expect(compare(query, catalog).bikes[0]?.model).toBe(model);
  });

  it('dos motos con el mismo nombre y los mismos años se distinguen por la cilindrada', () => {
    const catalog = [125, 278].map((displacementCc) => ({
      ...like('Wottan', 'GT2', {
        yearFrom: 2024,
        yearTo: 2026,
        specs: { displacementCc, weightKg: displacementCc },
      }),
      id: `gt2-${displacementCc}`,
    }));
    expect(
      compare('wottan gt2 125 vs wottan gt2 278', catalog).summary.join(' '),
    ).toContain('La Wottan GT2 de 125 cc es la más ligera');
  });

  // El comparador muestra el veredicto en grande, y «no destaca ninguna» no ayuda a elegir.
  it('destaca la respuesta y, si la pregunta no se puede contestar, cuál elegir', () => {
    const { verdict } = compare('z900 2018 vs cb650r cual pesa mas');
    expect(verdict[0]).toMatch(/^La que más pesa es /);
    expect(verdict[1]).toMatch(/^Elige /);
    const tied = compare('mt07 vs cb650r para el a2');
    expect(tied.verdict[0]).toMatch(/^Elige /);
    expect(tied.summary.join(' ')).toContain('no destaca ninguna');
    expect(compare('mt07 vs cb650r para el a2 y ligera').verdict[0]).toBe(
      'Para «Ligera» encaja mejor la Yamaha MT-07.',
    );
  });

  it('contesta a las dos preguntas', () => {
    expect(
      compare('mt07 vs z900 cual gasta menos y corre mas').summary.join(' '),
    ).toMatch(/La más rápida.*La que menos gasta/);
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
    expect(summary.join(' ')).toContain('De la Z900 no consta');
    expect(summary.join(' ')).not.toContain('es la que menos gasta');
    const consumption = rows.find(({ label }) => label === 'Consumo');
    expect(consumption).toEqual({
      label: 'Consumo',
      values: [undefined, '4,9 l/100 km'],
      best: [],
      shares: [undefined, 1],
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

  it('un centímetro y medio de asiento se nota; dos décimas de kW, no', () => {
    const { summary } = compare('forza 125 vs pcx 125', [
      like('Honda', 'PCX125', { specs: { powerKw: 9, seatHeightMm: 764 } }),
      like('Honda', 'Forza 125', {
        specs: { powerKw: 9.2, seatHeightMm: 780 },
      }),
    ]);
    expect(summary.join(' ')).toContain('En potencia están a la par');
    expect(summary.join(' ')).toContain('PCX125 es la de asiento más bajo');
  });

  it('con tres motos, dos pueden empatar por delante de la tercera', () => {
    const { rows } = compare('r1 vs gsxr1000 vs z900');
    expect(rows.find(({ label }) => label === 'Potencia')?.best).toEqual([
      0, 1,
    ]);
  });

  const verdictsOf = (specs: IndexedBike['specs'][], yearTo = 2026) =>
    compare(
      'prueba 1 vs prueba 2 vs prueba 3',
      specs.map((own, index) => ({
        ...(testBikes[0] as IndexedBike),
        id: `${index}`,
        model: `Prueba ${index + 1}`,
        yearTo,
        specs: own,
      })),
    ).verdict;

  // Si el veredicto no nombra alguna de las motos comparadas, parece un fallo.
  it('nombra también las motos que no son las mejores en nada', () => {
    const [light, strong, neither] = [
      { powerKw: 50, weightKg: 180 },
      { powerKw: 100, weightKg: 250 },
      { powerKw: 70, weightKg: 210 },
    ];
    expect(verdictsOf([light, strong, neither])[1]).toBe(
      'La Prueba 3 no es la mejor en ninguno de los datos que se conocen de todas.',
    );
    // El precio no se usa para elegir si alguna ya no se vende, pero la tabla marca la más barata.
    const prices = [9000, 9500, 5000];
    expect(
      verdictsOf(
        [light, strong, neither].map((specs, i) => ({
          ...specs,
          priceEur: prices[i],
        })),
        2010,
      )[1],
    ).toBe('La Prueba 3 solo es la mejor en el precio de tarifa.');
    // La tabla marca los empates. Si no se mencionan, el veredicto la contradice.
    const nearly = [light, strong, { ...neither, weightKg: 181 }];
    expect(
      verdictsOf(
        nearly.map((specs, i) => ({ ...specs, priceEur: prices[i] })),
        2010,
      )[1],
    ).toBe(
      'La Prueba 3 es la mejor en el precio de tarifa y se acerca a la mejor en el peso en orden de marcha.',
    );
  });

  // El resumen dice que 99 y 98 km/h están a la par, y la tabla no marca ninguna.
  it('no dice que una moto es la mejor en un dato en el que están a la par', () => {
    const verdict = verdictsOf([
      { powerKw: 9, weightKg: 131, topSpeedKmh: 99 },
      { powerKw: 9, weightKg: 110, topSpeedKmh: 98 },
    ]);
    expect(verdict.join(' ')).not.toContain('velocidad');
    expect(verdict[1]).toBe(
      'La Prueba 1 no es la mejor en ninguno de los datos que se conocen de todas.',
    );
  });

  // La NMAX pesa 131 kg y la PCX, 130, por lo que no se debe elegir la NMAX por el peso.
  it('no elige por un dato a la que tiene una cifra peor que otra', () => {
    const verdict = verdictsOf([
      { powerKw: 9, weightKg: 131 },
      { powerKw: 9, weightKg: 130 },
      { powerKw: 11, weightKg: 162 },
    ]);
    expect(verdict).toEqual([
      'Elige la Prueba 2 si buscas menos peso; la Prueba 3 si buscas más potencia.',
      'La Prueba 1 se acerca a la mejor en el peso en orden de marcha.',
    ]);
  });

  // Si solo contaran las ventajas exclusivas, no se diría que las dos primeras dan más potencia.
  it('si dos motos empatan en cabeza, se recomiendan ambas por esa ventaja', () => {
    const verdictOf = (...specs: IndexedBike['specs'][]) =>
      verdictsOf(specs)[0];
    const light = { powerKw: 70, weightKg: 210 };
    expect(
      verdictOf(
        { powerKw: 100, weightKg: 268 },
        { powerKw: 100, weightKg: 249 },
        light,
      ),
    ).toBe(
      'Elige la Prueba 1 o la Prueba 2 si buscas más potencia; la Prueba 3 si buscas menos peso.',
    );
    expect(
      verdictOf(
        { powerKw: 100, weightKg: 268 },
        { powerKw: 100, weightKg: 210 },
        light,
      ),
    ).toBe(
      'Elige la Prueba 1 si buscas más potencia; la Prueba 2 si buscas más potencia y menos peso; la Prueba 3 si buscas menos peso.',
    );
    // Si alguna gana sola en algo, repetir lo que comparte con otra no ayudaría a decidir.
    expect(
      verdictOf(
        { powerKw: 100, weightKg: 268, consumptionL100Km: 5 },
        { powerKw: 100, weightKg: 249, consumptionL100Km: 6 },
        { ...light, consumptionL100Km: 7 },
      ),
    ).toBe(
      'Elige la Prueba 1 si buscas gastar menos gasolina; la Prueba 2 si buscas más potencia; la Prueba 3 si buscas menos peso.',
    );
    // Lo que tienen las tres no ayuda a elegir.
    expect(verdictsOf([light, light, light])).toEqual([
      'Ninguna destaca en los datos que se conocen de todas.',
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
      'La autonomía de las motos de gasolina es una estimación que se obtiene al dividir el depósito entre el consumo.',
    );
    expect(rows.find(({ label }) => label === 'Autonomía')).toEqual({
      label: 'Autonomía',
      values: ['489 km', '326 km'],
      best: [0],
      // La barra de la segunda mide dos tercios de la primera, como su autonomía.
      shares: [1, expect.closeTo(2 / 3)],
    });
  });

  it('no echa en falta el consumo de gasolina de una eléctrica', () => {
    const { summary: sentences, bikes } = compare('z900 2018 vs ce 04');
    const summary = sentences.join(' ');
    expect(bikes.map(({ model }) => model)).toContain('CE 04');
    expect(summary).not.toMatch(/De la CE 04 no consta[^.]*consumo/);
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

  it('el año del final vale para todas las comparadas', () => {
    const { bikes, summary } = compare('z900 o mt07 de 2018');
    expect(bikes.map(({ yearFrom }) => yearFrom <= 2018)).toEqual([true, true]);
    expect(summary.join()).not.toContain('El catálogo no incluye');
  });

  it('«más potente que la X y más barata que la Y» no las compara', () => {
    expect(
      answer('más potente que la mt07 y más barata que la z900', testBikes)
        .kind,
    ).toBe('recommendation');
  });

  it('un rango de años no son dos motos', () => {
    expect(
      answer('honda de unos 650 cc entre 2020 y 2023', testBikes).kind,
    ).toBe('recommendation');
  });

  it('para el A2 no destaca la que pasa de su potencia', () => {
    expect(compare('cb500f o mt07 para el a2').summary.join(' ')).toMatch(
      /«Potencia propia del A2» encaja mejor la Honda CB500F/,
    );
  });

  it.each([
    'tenía una mt07 y ahora dudo entre la z900 y la cb650r',
    'tengo una mt07, dudo entre la z900 o la cb650r',
  ])('«%s» no compara la que ya se tenía', (query) => {
    expect(compared(query)).toEqual(['Z900', 'CB650R']);
  });

  it('la K6 de Suzuki es la de 2006', () => {
    const catalog = [
      like('Suzuki', 'GSX-R750', { yearFrom: 2006, yearTo: 2010 }),
      like('Suzuki', 'GSX-R750', { yearFrom: 2011, yearTo: 2017 }),
      like('Honda', 'CBR600RR', { yearFrom: 2003, yearTo: 2016 }),
    ];
    expect(compare('gsxr 750 k6 vs cbr600rr', catalog).bikes[0]?.yearFrom).toBe(
      2006,
    );
  });

  it('el número de un modelo desconocido no es una cilindrada que se pida', () => {
    const catalog = [
      like('Yamaha', 'XMAX 300', { specs: { displacementCc: 292 } }),
      like('Honda', 'Forza 350', { specs: { displacementCc: 330 } }),
    ];
    const { summary } = compare(
      'xmax 300 vs forza 350 vs kymco downtown 350',
      catalog,
    );
    expect(summary.join(' ')).toContain('kymco downtown 350');
    expect(summary.join(' ')).not.toContain('Cilindrada: de');
  });

  it('«y si no la X» también entra en la comparación', () => {
    expect(compared('z900 vs mt07, y si no la cb650r')).toEqual([
      'Z900',
      'MT-07',
      'CB650R',
    ]);
  });

  it('avisa de la versión SE que no está, vaya donde vaya', () => {
    const { summary } = compare('mt07 o z900 se o cb650r');
    expect(summary.join(' ')).toContain('El catálogo no incluye la versión SE');
  });

  it('dice que no tiene la versión citada aunque vaya separada', () => {
    const catalog = [
      like('Suzuki', 'V-Strom 800', {}),
      like('Honda', 'XL750 Transalp', {}),
    ];
    const { summary } = compare(
      'transalp 750 frente a v-strom 800 de',
      catalog,
    );
    expect(summary.join(' ')).toContain('El catálogo no incluye la versión DE');
  });

  it.each([
    'no me gustan la mt-07 y la z650 pero me encantan la z900 y la cb650r',
    'no me gustan la mt-07 y la z650 y quiero la z900 y la cb650r',
  ])('«%s»: compara las que gustan', (query) => {
    expect(compare(query).bikes.map(({ model }) => model)).toEqual([
      'Z900',
      'CB650R',
    ]);
  });

  it('el año tras la coma es de su moto, y de otra si ya tenía uno', () => {
    const r1 = (yearFrom: number, yearTo: number) =>
      like('Yamaha', 'YZF-R1', { yearFrom, yearTo });
    const catalog = [
      r1(1998, 2003),
      r1(2004, 2014),
      r1(2015, 2025),
      like('Honda', 'CBR600RR', { yearFrom: 2003, yearTo: 2006 }),
      like('Honda', 'CBR600RR', { yearFrom: 2007, yearTo: 2016 }),
    ];
    const years = (query: string) =>
      compare(query, catalog).bikes.map(({ yearFrom }) => yearFrom);
    expect(years('compara la r1 de 1998, de 2004 y de 2015')).toEqual([
      1998, 2004, 2015,
    ]);
    expect(years('r1, de 2016 vs cbr600rr, de 2004')).toEqual([2015, 2003]);
  });
});
