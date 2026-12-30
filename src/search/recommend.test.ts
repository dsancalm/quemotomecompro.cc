import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { THIS_YEAR } from './bikes';
import { testBikes } from './testBikes';
import { compare, like, matching, modelsFor, recommend } from './testSearch';

describe('recomendar', () => {
  it('ejemplo del encargo: 500cc, consumo muy bajo y ciudad', () => {
    const { criteria, candidates, total } = recommend(
      'moto de 500cc con consumo muy bajo para ciudad',
    );
    expect(criteria).toEqual(
      expect.arrayContaining([
        'Cilindrada: de 450 a 550 cc',
        'Consumo muy bajo',
        'Ciudad',
      ]),
    );
    expect(total).toBe(2);
    expect(candidates[0]).toMatchObject({
      bike: { model: 'CB500F' },
      misses: [],
    });
    expect(candidates[0]?.facts).toContain('3,5 l/100 km');
  });

  it('ejemplo del encargo: persona pequeña de 1.60m', () => {
    const models = matching('moto para persona pequeña de 1.60m');
    expect(models).toContain('CMX500 Rebel');
    expect(models).not.toContain('MT-07');
  });

  it('a una persona alta le pide un asiento alto, no bajo', () => {
    expect(matching('mido 1,90 y quiero una trail')).toEqual([
      'CRF1100L Africa Twin',
      'R 1250 GS',
      'V-Strom 650',
    ]);
    expect(recommend('soy muy alto').candidates[0]?.bike.model).toBe(
      '690 SMC R',
    );
  });

  it.each([
    ['permiso b', 'YZF-R125', 'YZF-R1'],
    ['carnet a1', 'SH125AD', 'CB500F'],
    ['ciclomotor', 'Primavera 50', 'SH125AD'],
    ['monocilindrica', '690 SMC R', 'MT-07'],
    ['bicilindrica', 'MT-07', '690 SMC R'],
    ['cuatro cilindros', 'YZF-R1', 'MT-07'],
    ['motor boxer', 'R 1250 GS', 'MT-07'],
    ['motor en v', 'Monster 821', 'MT-07'],
    ['cardan', 'R 1250 RT', 'Sportster 883'],
    ['correa', 'Sportster 883', 'R 1250 RT'],
    ['gran cilindrada', 'R 1250 GS', 'MT-07'],
    ['media cilindrada', 'MT-07', 'R 1250 GS'],
    ['poca cilindrada', 'YZF-R125', 'MT-07'],
  ])('«%s» incluye la %s y descarta la %s', (query, included, excluded) => {
    expect(matching(query)).toContain(included);
    expect(matching(query)).not.toContain(excluded);
  });

  it.each([
    ['ciudad', 'SH125AD'],
    ['viajar', 'R 1250 RT'],
    ['campo', 'V-Strom 650'],
    ['circuito', 'YZF-R1'],
    ['curvas', 'Z900'],
    ['ir con mi pareja', 'R 1250 RT'],
    ['ligera', 'Primavera 50'],
    ['potente', 'YZF-R1'],
    ['mi primera moto', 'SH125AD'],
    ['soy bajita', 'CMX500 Rebel'],
  ])('para «%s» pone primero la %s', (query, model) => {
    expect(recommend(query).candidates[0]?.bike.model).toBe(model);
  });

  // Solo una de cada siete fichas incluye el depósito. Si ese dato puntuara, la primera sería una
  // custom de 125.
  it('para viajar cuenta la potencia, no que la ficha diga el depósito', () => {
    const catalog = [
      like('QJMotor', 'SRV 125', {
        category: 'custom',
        specs: { powerKw: 11, tankL: 16 },
      }),
      like('Honda', 'CMX1100 Rebel', {
        category: 'custom',
        specs: { powerKw: 64 },
      }),
    ];
    expect(modelsFor('custom para viajar', catalog)[0]).toBe('CMX1100 Rebel');
  });

  it('para carretera, la más ligera no es una 125, pero para pasear sí vale', () => {
    const catalog = [
      like('Honda', 'MSX125 Grom', {
        category: 'naked',
        specs: { powerKw: 7, weightKg: 104 },
      }),
      like('Yamaha', 'MT-07', {
        category: 'naked',
        specs: { powerKw: 54, weightKg: 183 },
      }),
    ];
    expect(modelsFor('que pese poco y para carretera', catalog)[0]).toBe(
      'MT-07',
    );
    expect(modelsFor('que pese poco y para pasear', catalog)[0]).toBe(
      'MSX125 Grom',
    );
  });

  describe('con el A2', () => {
    const specs = { displacementCc: 500, powerKw: 35, weightKg: 200 };
    const catalog = [
      like('Yamaha', 'TMAX 560', {
        category: 'scooter',
        registrations: 9000,
        specs,
      }),
      like('Honda', 'CB500F', {
        category: 'naked',
        registrations: 8000,
        specs,
      }),
    ];

    it('un scooter no va el primero si no se pide', () => {
      expect(modelsFor('moto a2', catalog)[0]).toBe('CB500F');
    });

    it.each(['scooter a2', 'naked o scooter a2', 'automatica a2'])(
      '«%s» no lo retrasa',
      (query) => {
        expect(modelsFor(query, catalog)[0]).toBe('TMAX 560');
      },
    );
  });

  it('entiende la refrigeración', () => {
    const catalog = (['air', 'liquid'] as const).map((cooling) =>
      like('Honda', cooling, { specs: { cooling } }),
    );
    expect(modelsFor('refrigerada por aire', catalog)[0]).toBe('air');
    expect(modelsFor('refrigeracion liquida', catalog)[0]).toBe('liquid');
    expect(modelsFor('una liquida, no por aire', catalog)[0]).toBe('liquid');
  });

  it('«la más potente» ordena por la cifra, no por popularidad', () => {
    const { candidates } = recommend('cual es la naked mas potente');
    // Las demás generaciones de cada modelo van detrás.
    const models = new Set(candidates.map(({ bike }) => bike.model)).size;
    const first = candidates.slice(0, models).map(({ bike }) => bike.specs);
    const figures = first.flatMap(({ powerKw }) => powerKw ?? []);
    expect(figures).toEqual(figures.toSorted((a, b) => b - a));
    expect(recommend('la moto mas ligera').candidates[0]?.bike.model).toBe(
      'Primavera 50',
    );
    // La GSX-R 1000 tiene 1 kW más, pero la R1 tiene más matriculaciones.
    expect(recommend('la mas potente de todas').candidates[0]?.bike.model).toBe(
      'GSX-R 1000',
    );
    // La marca aparece entre "la" y "más". Si no se usa, se debe indicar.
    expect(recommend('la honda mas potente').candidates[0]?.bike.model).toBe(
      'CRF1100L Africa Twin',
    );
  });

  it('con el A1 descarta por cilindrada la que no dice su potencia', () => {
    const { total, candidates } = recommend('carnet a1', [
      like('Honda', 'CB500', { specs: { displacementCc: 499 } }),
    ]);
    expect(total).toBe(0);
    expect(candidates[0]?.misses).toEqual(['No cumple: Carnet A1']);
  });

  it('sin el dato de potencia, no da por potente un scooter eléctrico', () => {
    const catalog = [
      like('Silence', 'S01', {
        category: 'scooter',
        fuel: 'electric',
        specs: {},
        registrations: 9000,
      }),
      like('Honda', 'X-ADV 750', {
        category: 'scooter',
        registrations: 2000,
        specs: { displacementCc: 745 },
      }),
    ];
    const [first] = recommend('scooter potente', catalog).candidates;
    expect(first?.bike.model).toBe('X-ADV 750');
  });

  it('una 125 de 124 cc cuenta como «al menos 125», pero no como «más de 125»', () => {
    const catalog = [
      like('Vespa', 'Primavera', { specs: { displacementCc: 124 } }),
    ];
    expect(recommend('al menos 125cc', catalog).total).toBe(1);
    expect(recommend('mas de 125cc', catalog).total).toBe(0);
  });

  it('rechaza el modelo y las marcas que van delante o detrás del «no»', () => {
    const catalog = [
      ...testBikes,
      like('Royal Enfield', 'Royal', { category: 'classic' }),
      like('Triumph', 'Bonneville', { category: 'classic' }),
    ];
    expect(modelsFor('quiero una trail, la gs no', testBikes)).not.toContain(
      'R 1250 GS',
    );
    expect(modelsFor('bmw que no sea ni gs ni rt', catalog)).toEqual(['CE 04']);
    expect(modelsFor('clasica, ni triumph ni royal enfield', catalog)).toEqual([
      'Z900 RS',
    ]);
  });

  it('dice lo que no ha entendido aunque sea una letra', () => {
    expect(recommend('naked o una k').summary.join(' ')).toContain('«k»');
  });

  it('no dice que cumple todo si hay algo que no ha entendido', () => {
    expect(recommend('naked').summary[0]).toContain('todo lo que pides');
    expect(recommend('naked fiable').summary[0]).toContain(
      'los criterios que se han entendido',
    );
  });

  it('deja fuera la versión que se rechaza del modelo que se pide', () => {
    expect(matching('z900 pero no la z900 rs')).not.toContain('Z900 RS');
  });

  it.each([
    ['deportiva que no tenga carenado', '«no tenga carenado»'],
    [
      'naked, no me gusta ir en una moto molona',
      '«no me gusta ir en una moto molona»',
    ],
    ['naked sin electrónica', '«sin electronica»'],
  ])(
    'antes de responder a «%s» avisa de que no entiende %s',
    (query, doubt) => {
      expect(recommend(query).summary[0]).toContain(
        `No se ha entendido ${doubt}`,
      );
    },
  );

  it.each([
    'naked que no pase de 200 kg',
    'que no sea scooter ni custom',
    'naked que no gaste mucho',
    'z900 pero no la z900 rs',
    'naked, no quiero un tanque de 250 kilos',
  ])('en «%s» entiende el «no» y no avisa', (query) => {
    expect(recommend(query).summary.join(' ')).not.toContain('Comprueba');
  });

  it('avisa de que un niño no tiene carnet', () => {
    expect(
      recommend('moto de campo para mi hijo de 12 años').summary.join(' '),
    ).toContain('con menos de 15 años no hay carnet');
  });

  it('a quien solo puede llevar un ciclomotor no le ofrece nada más grande', () => {
    const catalog = [
      like('Silence', 'S02', {
        fuel: 'electric',
        specs: {},
        registrations: 9000,
      }),
      like('Aprilia', 'SR 50', {
        specs: { displacementCc: 49 },
        registrations: 100,
      }),
      like('Super Soco', 'CUX', {
        fuel: 'electric',
        specs: { topSpeedKmh: 45 },
        registrations: 50,
      }),
    ];
    const { candidates } = recommend('moto para mi hija de 15 años', catalog);
    // No se conoce la velocidad de la SR 50. Se ofrece, pero con un aviso.
    expect(candidates).toMatchObject([
      { bike: { model: 'CUX' }, misses: [] },
      {
        bike: { model: 'SR 50' },
        misses: ['Sin dato: Carnet AM, por la edad'],
      },
    ]);
  });

  it('con el carnet de coche se lleva cualquier scooter de 50, aunque falte su potencia', () => {
    const specs = { displacementCc: 49 };
    const { candidates } = recommend('moto de 50 con carnet de coche', [
      like('Aprilia', 'SR 50', { category: 'scooter', specs }),
      like('Derbi', 'Senda', { category: 'enduro', specs }),
    ]);
    expect(candidates).toMatchObject([
      { bike: { model: 'SR 50' }, misses: [] },
      { bike: { model: 'Senda' }, misses: [expect.stringMatching('Carnet')] },
    ]);
  });

  // «Carnet A1» a secas hace pensar a quien solo tiene el B que no puede llevarla.
  it('con el carnet de coche dice que también vale el B y desde cuándo', () => {
    const { candidates, summary } = recommend('scooter para carnet de coche');
    expect(candidates[0]?.facts).toContain('carnet A1 o B');
    expect(summary).toContain('Con el B hacen falta tres años de carnet.');
  });

  it('con el carnet de coche de hace un año dice que todavía no', () => {
    const { criteria, candidates, summary } = recommend(
      'scooter 125 para carnet de coche desde hace un año',
    );
    expect(criteria).toContain(
      'Carnet de coche con menos de 3 años: solo ciclomotores y triciclos',
    );
    expect(summary[0]).toBe(
      'Con el B desde hace menos de tres años todavía no puedes llevar una moto de 125, solo ciclomotores y vehículos homologados como triciclo. Hasta los 21 años, el triciclo no puede pasar de 15 kW.',
    );
    // A quien aún no puede usar el B no se le dice que le vale.
    expect(candidates.flatMap(({ facts }) => facts)).not.toContain(
      'carnet A1 o B',
    );
  });

  // El B permite llevar triciclos desde el primer día (artículo 4.2 del Reglamento General de
  // Conductores), pero el catálogo no guarda si la moto está homologada como tal.
  it('con el B de hace un año, una de tres ruedas ni se descarta ni se da por buena', () => {
    const trike = like('Piaggio', 'MP3 300', {
      id: 'piaggio-mp3-300-2019',
      category: 'scooter',
    });
    const big = like('Honda', 'SH300', { category: 'scooter' });
    const { total, candidates } = recommend(
      'scooter, saque el carnet de coche hace un año',
      [big, trike],
    );
    expect(total).toBe(0);
    expect(candidates[0]?.bike.model).toBe('MP3 300');
    expect(candidates[0]?.misses[0]).toMatch(/^Sin dato: Carnet de coche/);
  });

  it('entre barata y potente, una ficha sin el dato no gana a una que cumple a medias', () => {
    const catalog = [
      like('NIU', 'Sin par', { specs: { priceEur: 2000 } }),
      like('Kawasaki', 'Z800', { specs: { priceEur: 7000, torqueNm: 83 } }),
    ];
    const [first] = recommend(
      'moto con mucho par y barata',
      catalog,
    ).candidates;
    expect(first?.bike.model).toBe('Z800');
  });

  it('si se pide potente y que gaste poco, busca el equilibrio y no solo lo segundo', () => {
    expect(
      recommend('moto potente que gaste poco').candidates[0]?.bike.specs
        .powerKw,
    ).toBeGreaterThan(30);
  });

  it('no propone una de trial a quien solo dice que es alto, pero sí a quien va al monte', () => {
    const catalog = [
      like('KTM', '300 EXC', {
        category: 'enduro',
        specs: { seatHeightMm: 960 },
      }),
      like('Yamaha', 'Ténéré 700', {
        category: 'adventure',
        specs: { seatHeightMm: 875 },
      }),
    ];
    const first = (query: string) =>
      recommend(query, catalog).candidates[0]?.bike.model;
    expect(first('moto para alguien muy alto')).toBe('Ténéré 700');
    expect(first('moto para el monte')).toBe('300 EXC');
    // Indicar lo que no se quiere no equivale a pedir una moto de monte.
    for (const rejected of ['que no sea scooter', 'con marchas', 'no custom'])
      expect(first(`moto para alguien muy alto, ${rejected}`), rejected).toBe(
        'Ténéré 700',
      );
    expect(first('enduro para alguien muy alto')).toBe('300 EXC');
  });

  it('a la eléctrica «de 125» no le exige cilindrada, pero avisa', () => {
    const catalog = [
      like('Silence', 'S01', {
        category: 'scooter',
        fuel: 'electric',
        specs: {},
      }),
    ];
    const { total, summary } = recommend('scooter electrico 125', catalog);
    expect(total).toBe(1);
    expect(summary.join(' ')).toContain('a qué cilindrada equivale');
  });

  it('para la autovía no pone delante una 125, aunque sea ágil', () => {
    expect(
      recommend('moto para ir al trabajo por autovía').candidates[0]?.bike.specs
        .powerKw,
    ).toBeGreaterThan(30);
  });

  it('del modelo por el que se pregunta da lo básico', () => {
    expect(recommend('qué tal es la mt-07').summary.join(' ')).toMatch(
      /MT-07 \(.*\): 689 cc/,
    );
  });

  it('con el A2 pone delante las que lo aprovechan, no las de 125', () => {
    expect(recommend('moto para el a2').candidates[0]?.bike.model).toBe(
      'CB500F',
    );
  });

  it('«limitable» son las que se pueden limitar, no las que ya son de A2', () => {
    expect(matching('naked limitable a a2')).toEqual(['MT-07', 'CB650R']);
  });

  it('con el A2 ofrece como alternativa las que se pueden limitar', () => {
    const { candidates } = recommend('naked a2');
    const mt07 = candidates.find(({ bike }) => bike.model === 'MT-07');
    expect(mt07?.misses).toEqual(['No cumple: Carnet A2']);
    expect(mt07?.facts.join()).toContain('se podría limitar a A2');
  });

  it('para circuito no pone una 125 por delante de una deportiva de verdad', () => {
    const catalog = [
      like('Yamaha', 'YZF-R125', {
        category: 'sport',
        registrations: 9000,
        specs: { powerKw: 11 },
      }),
      like('Yamaha', 'YZF-R1', {
        category: 'sport',
        registrations: 1362,
        specs: { powerKw: 147 },
      }),
    ];
    expect(modelsFor('moto para tandas', catalog)[0]).toBe('YZF-R1');
  });

  it('una de 600 o más incluye las de 599, pero una de más de 600 no', () => {
    const [bike] = testBikes as [IndexedBike];
    const models = (query: string) =>
      recommend(
        query,
        [125, 599].map((displacementCc) => ({
          ...bike,
          model: `CC${displacementCc}`,
          specs: { displacementCc },
        })),
      )
        .candidates.filter(({ misses }) => !misses.length)
        .map(({ bike: { model } }) => model);
    expect(models('600 cc o mas')).toEqual(['CC599']);
    expect(models('mas de 600 cc')).toEqual([]);
    expect(models('mas de 125 cc')).toEqual(['CC599']);
  });

  it.each(['al menos 48 cv', 'hasta 48 cv'])(
    'una moto que se muestra con 48 CV cumple «%s»',
    (query) => {
      expect(matching(`cb500f ${query}`)).toEqual(['CB500F']);
    },
  );

  it('no ofrece el modelo que se rechaza', () => {
    const models = matching('naked que no sea la z900');
    expect(models).toContain('MT-07');
    expect(models).not.toContain('Z900');
    expect(matching('no quiero una yamaha mt-07')).toContain('CB500F');
  });

  it('el 0 a 100 no es una cilindrada', () => {
    for (const query of ['el 0-100 en 4 segundos', 'de 0 a 100 en 3 s']) {
      const { criteria, summary } = recommend(query);
      expect(criteria).toEqual([]);
      expect(summary.join(' ')).toContain('la aceleración');
    }
  });

  it.each([
    'naked pero la mt-07 no',
    'la mt 07 no me gusta, busco naked',
    'naked, la mt-07 no me convence',
    'no quiero la yamaha mt-07, busco naked',
  ])('«%s» no recomienda la MT-07 ni toma el 07 por cilindrada', (query) => {
    const models = matching(query);
    expect(models).toContain('Z900');
    expect(models).not.toContain('MT-07');
  });

  it('el rechazo de una moto no alcanza a la que va tras la coma', () => {
    expect(matching('z900 no, mt-07')).toEqual(['MT-07']);
    expect(matching('mt-07, la z900 no')).toEqual(['MT-07']);
  });

  it('el nombre de la moto que se rechaza no se lee como un tipo', () => {
    const catalog = [
      like('BMW', 'R 1250 GS Adventure', { category: 'adventure' }),
      like('Suzuki', 'V-Strom 650', { category: 'adventure' }),
      ...testBikes,
    ];
    const { candidates } = recommend(
      'la r 1250 gs adventure no me convence, busco una trail',
      catalog,
    );
    const models = candidates.map(({ bike }) => bike.model);
    expect(models).toContain('V-Strom 650');
    expect(models).not.toContain('R 1250 GS Adventure');
  });

  it('rechazar una clase concreta de moto no la pide ni descarta las demás', () => {
    const notElectric = matching('no quiero scooters electricos');
    expect(notElectric).toContain('SH125AD');
    expect(notElectric).not.toContain('CE 04');
    const notBig = matching('no quiero una naked de 650');
    expect(notBig).toContain('Z900');
    expect(notBig).not.toContain('CB650R');
    const notHonda = matching('la honda 650 no me gusta, busco naked');
    expect(notHonda).toContain('CB500F');
    expect(notHonda).not.toContain('CB650R');
    // En este caso, los 900 corresponden a la naked que se busca.
    expect(matching('naked que no sea honda de 900')).toContain('Z900');
    // Si no hay una cifra que lo acote, no se pide lo que se rechaza.
    expect(recommend('no quiero una naked potente').criteria).toEqual([
      'No: Tipo: naked',
    ]);
  });

  it('respeta los tipos excluidos', () => {
    const models = matching('para el carnet a2 que no sea custom ni scooter');
    expect(models).toContain('CB500F');
    expect(models).not.toContain('CMX500 Rebel');
    expect(models).not.toContain('SH125AD');
  });

  it('distingue las eléctricas y no las ofrece a quien las rechaza', () => {
    expect(matching('scooter electrica')).toEqual(['CE 04']);
    const models = recommend('scooter no electrica').candidates.map(
      ({ bike }) => bike.model,
    );
    expect(models).not.toContain('CE 04');
  });

  it('busca en varias marcas a la vez', () => {
    const brands = recommend('honda o yamaha').candidates.map(
      ({ bike }) => bike.brand,
    );
    expect(new Set(brands)).toEqual(new Set(['Honda', 'Yamaha']));
  });

  it('acota a la marca, también si solo se escribe parte del nombre', () => {
    expect(recommend('harley para viajar').candidates).toHaveLength(1);
    expect(matching('honda 500')).toEqual(['CB500F', 'CMX500 Rebel']);
  });

  it('no ofrece otro tipo de moto en lugar del pedido', () => {
    expect(recommend('moto de trial')).toMatchObject({
      candidates: [],
      summary: ['Ninguna moto del catálogo cumple «Tipo: trial».'],
    });
  });

  it('si el modelo existe pero no es de ese tipo, lo dice en vez de negar que exista', () => {
    const { candidates } = recommend('honda cb650r enduro');
    expect(candidates).toMatchObject([
      { bike: { model: 'CB650R' }, misses: ['No cumple: Tipo (enduro)'] },
    ]);
  });

  it('cuando nada cumple, lo dice y ordena por cercanía', () => {
    const { total, candidates, summary } = recommend(
      'trail de menos de 210 kg',
    );
    expect(total).toBe(0);
    expect(summary[0]).toContain('ninguna moto cumple todo');
    expect(candidates[0]?.bike.model).toBe('V-Strom 650');
  });

  it('si nada cumple, va antes la que casi llega, luego la que carece del dato y al final la que queda lejos', () => {
    const [bike] = testBikes as [IndexedBike];
    const { candidates } = recommend('naked de 100 cv', [
      { ...bike, model: 'Lejos', specs: { powerKw: 15 } },
      { ...bike, model: 'Sin dato', registrations: 1, specs: {} },
      { ...bike, model: 'Casi', registrations: 1, specs: { powerKw: 64 } },
    ]);
    expect(candidates.map(({ bike }) => bike.model)).toEqual([
      'Casi',
      'Sin dato',
      'Lejos',
    ]);
  });

  it('avisa de los datos que faltan en vez de inventarlos', () => {
    const { candidates } = recommend('naked de menos de 5000 euros');
    const mt07 = candidates.find(({ bike }) => bike.model === 'MT-07');
    expect(mt07?.misses).toEqual([
      'Sin dato: Precio de tarifa en Países Bajos (menos de 5000 €)',
    ]);
    expect(recommend('moto barata').summary.join(' ')).toContain(
      'Faltan datos para valorar «Precio bajo»',
    );
  });

  // Una Skyteam de 2007 costaba 896 €, pero esa tarifa no indica cuánto cuesta ahora.
  it('la más barata es una que sigue a la venta', () => {
    const old = like('Skyteam', 'Skymini', {
      specs: { priceEur: 896 },
      yearFrom: 2007,
      yearTo: THIS_YEAR - 2,
    });
    const current = like('Honda', 'Vision 110', {
      specs: { priceEur: 2499 },
      yearTo: THIS_YEAR,
    });
    const found = recommend('la moto más barata', [old, current]);
    expect(found.candidates[0]?.bike.model).toBe('Vision 110');
    expect(found.summary.join(' ')).toContain('siguen a la venta');
    expect(recommend('la moto más barata', [old]).summary.join(' ')).toContain(
      'no se puede decidir',
    );
  });

  it('no repite el mismo dato que falta', () => {
    const [candidate] = recommend('para principiante de 1,60', [
      like('Bajaj', 'Pulsar N250', {
        specs: { powerKw: 18, seatHeightMm: 780 },
      }),
      like('Bajaj', 'Dominar 400', { specs: { weightKg: 300 } }),
    ]).candidates;
    expect(candidate?.misses).toEqual(['Sin dato: Peso contenido']);
  });

  it.each([
    ['consumo muy bajo', 'Primavera 50', 'la potencia o la cilindrada'],
    ['para una persona bajita', 'CMX500 Rebel', 'el tipo de moto'],
  ])(
    'sin el dato para «%s», ordena por indicios y lo avisa',
    (query, model, basis) => {
      const catalog = testBikes
        .filter(({ model: name }) => ['Z900', 'MT-07', model].includes(name))
        .map(({ specs, ...bike }) => {
          const { consumptionL100Km, seatHeightMm, ...known } = specs;
          return { ...bike, specs: known };
        });
      const { candidates, summary } = recommend(query, catalog);
      expect(candidates[0]?.bike.model).toBe(model);
      expect(summary.join(' ')).toContain(
        `en 4 de 4 (se estima por ${basis}). En esos casos, el orden es orientativo`,
      );
      expect(candidates[0]?.facts.join(' ')).not.toMatch(/asiento|l\/100/);
    },
  );

  it('sin saber a qué moto se parece, lo dice', () => {
    expect(
      recommend('una naked como la de mi hermano').summary.join(' '),
    ).toContain('el parecido con otra moto');
  });

  it('dice lo que el catálogo no puede responder', () => {
    expect(recommend('naked fiable').summary.join(' ')).toContain(
      'El catálogo no permite valorar la fiabilidad, por lo que la respuesta no tiene en cuenta esa parte de la búsqueda.',
    );
    expect(recommend('naked con abs').summary.join(' ')).toContain(
      'El catálogo no permite valorar el ABS, por lo que la respuesta no tiene en cuenta esa parte de la búsqueda.',
    );
    const charging = recommend('naked que cargue muy rápido');
    expect(charging.summary.join(' ')).toContain('valorar el tiempo de carga');
    expect(charging.criteria).not.toContain('Potente');
    // La frase debe ser correcta también con un dato en plural o en femenino.
    expect(recommend('custom que no vibre').summary.join(' ')).toContain(
      'El catálogo no permite valorar las vibraciones, por lo que la respuesta no tiene en cuenta esa parte de la búsqueda.',
    );
    expect(recommend('una moto cómoda')).toMatchObject({
      candidates: [],
      summary: [expect.stringContaining('la comodidad')],
    });
  });

  it.each(['naked comoda y confortable', 'naked de 100 nm de par'])(
    'en «%s» no dice que no entiende lo que ya ha leído',
    (query) => {
      expect(recommend(query).summary.join(' ')).not.toContain(
        'No se ha entendido',
      );
    },
  );

  it.each(['hola que tal', '¿?', ''])(
    'no inventa resultados para «%s»',
    (query) => {
      expect(recommend(query)).toMatchObject({ total: 0, candidates: [] });
    },
  );

  it('no falla con un catálogo vacío', () => {
    expect(recommend('naked', []).summary).toEqual([
      'Ninguna moto del catálogo cumple «Tipo: naked».',
    ]);
  });

  // Sin las demás generaciones, el buscador escondería motos que los filtros sí encuentran.
  it('primero va una generación de cada modelo, y detrás las demás que cumplen', () => {
    const { candidates, summary } = recommend('naked');
    const models = candidates.map(({ bike }) => bike.model);
    const isRepeated = models.map(
      (model, index) => models.indexOf(model) < index,
    );
    expect(models.filter((model) => model === 'Z900')).toHaveLength(2);
    expect(isRepeated.lastIndexOf(false)).toBeLessThan(
      isRepeated.indexOf(true),
    );
    expect(summary.join(' ').match(/Z900/g)?.length ?? 0).toBeLessThan(2);
  });

  it('una moto difícil de encontrar no va por delante aunque encaje algo mejor', () => {
    const seat = (seatHeightMm: number) => ({
      specs: { seatHeightMm, weightKg: 110 },
    });
    const catalog = [
      like('Honda', 'CT110', { yearTo: 1993, registrations: 8, ...seat(737) }),
      like('Honda', 'Vision', {
        yearTo: 2026,
        registrations: 23610,
        ...seat(760),
      }),
    ];
    expect(modelsFor('moto para mujer bajita', catalog)[0]).toBe('Vision');
  });

  it('con dos superlativos cuentan los dos', () => {
    const catalog = [
      like('Honda', 'AAA1', { specs: { powerKw: 150, weightKg: 300 } }),
      like('Honda', 'BBB2', { specs: { powerKw: 140, weightKg: 170 } }),
      like('Honda', 'CCC3', { specs: { powerKw: 80, weightKg: 200 } }),
      like('Honda', 'DDD4', { specs: { powerKw: 5, weightKg: 60 } }),
      like('Honda', 'EEE5', { specs: { weightKg: 180 } }),
    ];
    const models = modelsFor('la moto mas potente y mas ligera', catalog);
    expect(models[0]).toBe('BBB2');
    // Una moto a la que le falta un dato no debe ganar por el otro.
    expect(models.at(-1)).toBe('EEE5');
  });

  it('tener el A2 y un presupuesto en miles no se mezclan', () => {
    expect(recommend('tengo el a2 y 5 mil euros').criteria).toEqual(
      expect.arrayContaining([
        'Carnet A2',
        'Precio de tarifa en Países Bajos: hasta 5000 €',
      ]),
    );
  });

  it('a igualdad de encaje, la actual va antes que la muy vendida en los 90', () => {
    const catalog = [
      like('Honda', 'CBR600F', {
        yearFrom: 1991,
        yearTo: 1998,
        registrations: 3933,
      }),
      like('Honda', 'CBR500R', { yearTo: 2026, registrations: 3580 }),
      like('Honda', 'VFR800F', {
        yearFrom: 1999,
        yearTo: 2018,
        registrations: 3000,
      }),
    ];
    expect(modelsFor('honda', catalog)[0]).toBe('CBR500R');
    // Quien pide una época no espera que la moto se penalice por antigua.
    expect(modelsFor('honda de los 90', catalog)[0]).toBe('CBR600F');
  });

  it('una preferencia ordena, pero no se cuenta como cumplida', () => {
    const { summary } = recommend('naked que no pese mucho');
    expect(summary[0]).toMatch(/cumplen los requisitos\.$/);
    expect(summary).toContain(
      '«Ligera» no descarta ninguna moto y solo influye en el orden.',
    );
  });

  it('dice de cuántas falta el dato para saber si cumplen', () => {
    expect(recommend('menos de 210 kg').summary.join(' ')).toMatch(
      /En \d+ más no se puede comprobar porque falta algún dato/,
    );
  });

  // Si solo falta la potencia, la moto podría cumplir el requisito.
  it('si a las que podrían cumplir les falta un dato, no dice que ninguna cumple', () => {
    const volta = like('Volta', 'BCN', { fuel: 'electric', specs: {} });
    const said = (query: string, catalog?: IndexedBike[]) =>
      recommend(query, catalog).summary.join(' ');
    expect(said('electrica a2', [volta])).toContain(
      'No se puede saber si alguna moto cumple todo lo que pides. En 1 falta algún dato. Estas son las que más se acercan.',
    );
    expect(said('naked de mas de 900 cv')).toContain(
      'Con los datos disponibles, ninguna moto cumple todo lo que pides.',
    );
  });

  // El total cuenta las generaciones. Si estos avisos contaran modelos, las cifras no cuadrarían ni entre
  // ellas ni con las de los filtros.
  it('las que no tienen el dato se cuentan igual que las que cumplen', () => {
    const [z900] = testBikes as [IndexedBike];
    const without = { displacementCc: 948 };
    const catalog = [
      z900,
      { ...z900, id: 'z900-b', yearFrom: 2012 },
      { ...z900, id: 'z1-a', model: 'Z1', specs: without },
      { ...z900, id: 'z1-b', model: 'Z1', yearFrom: 2012, specs: without },
    ];
    expect(recommend('menos de 230 kg', catalog).summary.join(' ')).toContain(
      'En 2 más no se puede comprobar porque falta algún dato.',
    );
    expect(recommend('la de más par', catalog).summary.join(' ')).toContain(
      'que falta en 2 de 4.',
    );
  });

  it('un superlativo avisa de las que no tienen el dato', () => {
    const [z900] = testBikes as [IndexedBike];
    const { summary } = recommend('la de más par', [
      z900,
      { ...z900, id: 'sin-par', model: 'Z1', specs: {} },
    ]);
    expect(summary.join(' ')).toContain(
      '«La de más par» se decide entre las motos que tienen el dato, que falta en 1 de 2.',
    );
  });

  // De otra forma saldrían antes las caras que se siguen vendiendo.
  it('la más barata de una época puede haberse dejado de vender', () => {
    const years = { yearFrom: 2009, category: 'naked' } as const;
    const catalog = [
      like('Honda', 'Cara', {
        ...years,
        yearTo: 2026,
        specs: { priceEur: 14_000 },
      }),
      like('Honda', 'Barata', {
        ...years,
        yearTo: 2012,
        specs: { priceEur: 900 },
      }),
    ];
    expect(modelsFor('la mas barata de 2010', catalog)[0]).toBe('Barata');
    expect(modelsFor('la mas barata', catalog)[0]).toBe('Cara');
  });

  it('cuenta los datos que faltan en las motos que se ven, con todas sus generaciones', () => {
    const touring = { category: 'touring' } as const;
    const catalog = [
      like('Honda', 'Uno', { ...touring, specs: { consumptionL100Km: 5 } }),
      like('Honda', 'Uno', {
        ...touring,
        yearFrom: 2001,
        yearTo: 2005,
        specs: {},
      }),
      like('Honda', 'Dos', {
        ...touring,
        yearFrom: 2001,
        yearTo: 2005,
        specs: {},
      }),
    ];
    const { candidates, summary } = recommend(
      'touring que gaste poco',
      catalog,
    );
    expect(candidates).toHaveLength(3);
    expect(summary.join(' ')).toMatch(/«Consumo bajo» en 2 de 3\b/);
    // La otra generación de la primera no se cita como si fuera otra moto.
    expect(summary.join(' ')).toContain('Después, la Honda Dos.');
  });

  it('la más vendida cuenta todas las generaciones, como en la portada', () => {
    const catalog = [
      like('Yamaha', 'NMAX 125', { yearTo: 2026, registrations: 30_000 }),
      like('Honda', 'PCX125', { yearTo: 2020, registrations: 16_000 }),
      like('Honda', 'PCX125', { yearTo: 2026, registrations: 24_000 }),
    ];
    expect(modelsFor('la moto mas vendida', catalog)[0]).toBe('PCX125');
    const { summary } = compare(
      'cual es mas vendida la nmax o la pcx',
      catalog,
    );
    expect(summary[0]).toMatch(/encaja mejor la Honda PCX125/);
  });

  it('de un modelo, la generación más vendida', () => {
    const catalog = [
      like('Yamaha', 'MT-09', { yearFrom: 2013, registrations: 839 }),
      like('Yamaha', 'MT-09', { yearFrom: 2021, registrations: 5971 }),
    ];
    expect(
      recommend('la mt-09 más vendida', catalog).candidates[0]?.bike,
    ).toMatchObject({ yearFrom: 2021, registrations: 5971 });
  });

  it('entre dos generaciones, la más vendida es la suya y no la del modelo', () => {
    const catalog = [
      like('Yamaha', 'YZF-R1', {
        yearFrom: 1998,
        yearTo: 2003,
        registrations: 300,
      }),
      like('Yamaha', 'YZF-R1', {
        yearFrom: 2015,
        yearTo: 2025,
        registrations: 9000,
      }),
    ];
    expect(
      compare('yamaha r1 1998 vs yamaha r1 2015 cual es mas vendida', catalog)
        .summary[0],
    ).toMatch(/encaja mejor la Yamaha YZF-R1 de 2015/);
  });

  it('no da por automática una que no es scooter', () => {
    for (const query of ['automática que no sea scooter', 'naked automática']) {
      const { criteria, summary } = recommend(query);
      expect(criteria.join()).not.toContain('Automática');
      expect(summary.join(' ')).toContain('valorar el cambio automático');
    }
    expect(recommend('scooter automático').criteria.join()).toContain(
      'Automática',
    );
  });

  it('la marca que solo sirve de ejemplo no es la que se busca', () => {
    for (const query of [
      'clásica tipo Kawasaki pero más barata',
      'clásica estilo Kawasaki pero de otra marca',
    ])
      expect(recommend(query).criteria).toContain('Que no sea Kawasaki');
  });

  it('dice que no sabe cuál se rompe menos', () => {
    expect(recommend('una moto que no se rompa nunca').summary[0]).toContain(
      'la fiabilidad',
    );
  });

  it.each([
    ['naked con garantía de 3 años mínimo', 'naked'],
    ['naked con garantía oficial de 3 años o más', 'naked'],
    ['tengo el a2 con 2 años o más, busco trail', 'trail a2'],
  ])('«%s»: esos años no son los de la moto', (query, same) => {
    expect(recommend(query).criteria.toSorted()).toEqual(
      recommend(same).criteria.toSorted(),
    );
  });

  it('los años de la moto para un adulto no son los de quien la conduce', () => {
    expect(
      recommend('una honda para mi mujer que tenga 10 años').criteria,
    ).toEqual(['Marca: Honda', 'Año 2016']);
  });

  it('un «no» sobre otra cosa no rechaza la moto, aunque falte la coma', () => {
    expect(
      recommend('no quiero gastar mucho quiero una naked de 5 años').criteria,
    ).toEqual(expect.arrayContaining(['Tipo: naked', 'Año 2021']));
  });

  // Son dudas de quien compra su primera moto. Si no hay dato, se dice en vez de «no se ha
  // entendido».
  it.each([
    ['scooter con hueco para el casco', 'el hueco para el casco'],
    ['scooter que quepa el casco', 'el hueco para el casco'],
    ['scooter de rueda alta', 'el tamaño de las ruedas'],
    ['scooter, la guardo en la calle', 'dónde la guardas'],
    ['scooter que duerme en la calle', 'dónde la guardas'],
    ['scooter 125 calidad precio', 'la relación calidad-precio'],
    ['scooter chula', 'la estética'],
    ['scooter con etiqueta eco', 'la etiqueta ambiental'],
    ['moto segura para novato', 'la seguridad'],
    ['scooter que haga poco ruido', 'el sonido'],
    ['naked que sirva para todo', 'si una moto sirve para todo'],
    ['naked polivalente', 'si una moto sirve para todo'],
    ['naked que valga pa to', 'si una moto sirve para todo'],
  ])('en «%s» avisa de que no tiene el dato', (query, name) => {
    const { summary } = recommend(query);
    expect(summary.join(' ')).toContain(
      `El catálogo no permite valorar ${name},`,
    );
    expect(summary.join(' ')).not.toContain('No se ha entendido');
  });

  it('entiende las abreviaturas de WhatsApp', () => {
    const { criteria, summary } = recommend(
      'ns q moto pillar, bsco una de 4000 euros',
      [like('Bajaj', 'Pulsar NS200', { specs: { priceEur: 3500 } })],
    );
    // «ns» es «no sé» y no la Pulsar NS.
    expect(criteria.join()).not.toContain('Modelo');
    expect(summary.join(' ')).not.toContain('No se ha entendido');
  });

  it.each([
    'no entiendo de motos, busco una scooter',
    'scooter que coja autovia sin ir ahogada',
  ])('en «%s» el «no» no descarta nada y no avisa', (query) => {
    expect(recommend(query).summary.join(' ')).not.toContain('incluye un «no»');
  });

  it.each([
    ['naked, tengo 10 años montando en moto', 'naked'],
    ['tengo 12 años conduciendo coche y quiero una naked', 'naked'],
  ])('«%s»: son años de experiencia, no la edad', (query, same) => {
    expect(recommend(query).criteria).toEqual(recommend(same).criteria);
  });

  it('quien solo descarta las scooters de 125 puede querer una automática', () => {
    expect(
      recommend(
        'moto automática, no quiero una scooter de 125',
      ).criteria.join(),
    ).toContain('Automática');
  });
});
