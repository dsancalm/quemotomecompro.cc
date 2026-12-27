import { describe, expect, it } from 'vitest';
import { answer } from './answer';
import { testBikes } from './testBikes';
import { like, matching, recommend } from './testSearch';

const criteriaFor = (query: string) => recommend(query).criteria;

describe('con otra moto como medida', () => {
  it('«como la X» busca el mismo tipo y una cilindrada cercana, sin la X', () => {
    expect(criteriaFor('algo como la mt07')).toEqual([
      'Que no sea «mt07»',
      'Tipo: naked',
      'Cilindrada parecida a la de la Yamaha MT-07: de 450 a 930 cc',
    ]);
    expect(matching('algo como la mt07')).toEqual(
      expect.arrayContaining(['CB500F', 'CB650R']),
    );
    expect(matching('algo como la mt07')).not.toContain('MT-07');
  });

  it.each([
    ['como la mt07 pero más potente', 'Más potente que la Yamaha MT-07'],
    ['quiero cambiar mi mt07 por algo con más potencia', 'Más potente que'],
    ['tengo una mt07 y se me queda corta', 'Más potente que'],
    ['más potente que la mt07', 'Más potente que'],
    ['la z900 me parece un muerto, algo más ligero', 'Más ligera que'],
    ['me gusta la z900 pero es muy cara', 'Más barata que'],
    ['z900 pero con el asiento más bajo', 'De asiento más bajo que'],
    ['vengo de una z900 y quiero algo más nuevo', 'Más nueva que'],
  ])('«%s» compara con el dato de la que se cita', (query, label) => {
    const { criteria } = recommend(query);
    expect(criteria).toContainEqual(expect.stringContaining(label));
    expect(criteria).toContainEqual(expect.stringMatching(/^Que no sea «/));
  });

  it.each([
    [
      'más ligera que la z900 y el mismo par o más',
      'Par motor como la Kawasaki Z900: desde',
    ],
    [
      'una trail con el mismo peso que la mt07',
      'Peso en orden de marcha como la Yamaha MT-07: unos',
    ],
    [
      'como la z900 con la misma potencia o menos',
      'Potencia como la Kawasaki Z900: hasta',
    ],
  ])('«%s» conserva el dato de la que se cita', (query, label) => {
    expect(criteriaFor(query)).toContainEqual(expect.stringContaining(label));
  });

  it.each([
    'rollo z900 pero con menos de 190 kg',
    'algo parecido a la z900 de 2018 en adelante',
  ])('en «%s» la cifra no es una cilindrada', (query) => {
    expect(criteriaFor(query)).toContainEqual(
      expect.stringContaining('Cilindrada parecida a la de la Kawasaki Z900'),
    );
  });

  it('dar el salto desde la que se tiene pide más potencia', () => {
    expect(
      criteriaFor('vengo de una mt07 y quiero dar el salto, hasta 120 cv'),
    ).toContainEqual(
      expect.stringContaining('Más potente que la Yamaha MT-07'),
    );
  });

  it('«dar el salto desde una X» dice cuál se tiene, y no cuál se busca', () => {
    for (const query of [
      'dar el salto desde una mt07',
      'dar el salto desde una 390 duke',
    ])
      expect(criteriaFor(query)).toEqual([
        expect.stringMatching(
          /^Más potente que la (?:Yamaha MT-07|KTM 390 Duke)/,
        ),
        expect.stringMatching(/^Que no sea «/),
      ]);
    expect(answer('dar el salto de la mt07 a la z900', testBikes).kind).toBe(
      'comparison',
    );
  });

  it('la scooter de 125 de la que se viene no fija la cilindrada', () => {
    expect(
      criteriaFor('vengo de scooter de 125 y quiero una naked para el a2'),
    ).toEqual(criteriaFor('naked para el a2'));
  });

  it('con el A2 se mantiene el tamaño de la que se cita', () => {
    expect(criteriaFor('naked con el a2, tipo mt07')).toContainEqual(
      expect.stringContaining('Cilindrada parecida a la de la Yamaha MT-07'),
    );
  });

  it('la medida es la generación del año que se dice', () => {
    const old = like('Kawasaki', 'Z900', {
      yearFrom: 1972,
      yearTo: 1976,
      specs: { weightKg: 250 },
    });
    const recent = like('Kawasaki', 'Z900', {
      yearFrom: 2017,
      yearTo: 2026,
      specs: { weightKg: 212 },
    });
    expect(
      answer('más ligera que la z900 de 1975', [recent, old]),
    ).toMatchObject({
      criteria: expect.arrayContaining([
        'Más ligera que la Kawasaki Z900: menos de 250 kg',
      ]),
    });
  });

  it.each([
    'z900 o algo así',
    'z900 o alguna italiana parecida',
    'algo tipo z900',
  ])('en «%s» la citada también vale, y va la primera', (query) => {
    const [first, ...others] = recommend(query).candidates;
    expect(first?.bike.model).toBe('Z900');
    expect(others.length).toBeGreaterThan(0);
  });

  it('la que se deja no se recomienda aunque se busque otra igual', () => {
    const { criteria, candidates } = recommend('ex de z900, quiero otra naked');
    expect(candidates.map(({ bike }) => bike.model)).not.toContain('Z900');
    expect(criteria).toContain('Tipo: naked');
  });

  it('«más moderna» que una que ya no se vende es posterior a ella', () => {
    const old = like('Suzuki', 'Bandit 1200', { yearFrom: 1996, yearTo: 2003 });
    expect(
      answer('como la bandit 1200 pero más moderna', [old, ...testBikes]),
    ).toMatchObject({
      criteria: expect.arrayContaining([
        'Más nueva que la Suzuki Bandit 1200: desde 2004',
      ]),
    });
  });

  it('la cilindrada distingue la generación que se cita', () => {
    const [older, newer] = [
      like('Honda', 'XL700V Transalp', {
        specs: { displacementCc: 680, powerKw: 44 },
      }),
      like('Honda', 'XL750 Transalp', {
        specs: { displacementCc: 755, powerKw: 67.5 },
      }),
    ];
    expect(
      answer('sustituta para la transalp 700 con más potencia', [newer, older]),
    ).toMatchObject({
      criteria: expect.arrayContaining([
        expect.stringContaining('Más potente que la Honda XL700V Transalp'),
      ]),
    });
  });

  it('una con la misma cilindrada no es de más cilindrada', () => {
    const [mine, same, bigger] = [
      like('Yamaha', 'XMAX 300', { specs: { displacementCc: 292 } }),
      like('Yamaha', 'Tricity 300', { specs: { displacementCc: 292 } }),
      like('Honda', 'Forza 350', { specs: { displacementCc: 330 } }),
    ];
    expect(
      answer('de más cilindrada que la xmax 300', [mine, same, bigger]),
    ).toMatchObject({ total: 1 });
  });

  it('«no muy cara» junto a «o algo parecido» no se mide con ella', () => {
    expect(criteriaFor('z900 o algo parecido, no muy cara')).toEqual([
      'Tipo: naked',
      'Cilindrada parecida a la de la Kawasaki Z900: de 620 a 1280 cc',
      'Modelo: «z900», si puede ser',
      'Precio bajo',
    ]);
  });

  it('pedir más que otra de un tipo que se dice no pone techo a la cilindrada', () => {
    expect(criteriaFor('naked con más par que la mt07')).toContain(
      'Cilindrada parecida o mayor que la de la Yamaha MT-07: desde 450 cc',
    );
  });

  it('el año que se dice manda sobre «más moderna»', () => {
    const criteria = criteriaFor('como la z900 pero más moderna, desde 2015');
    expect(criteria).toContain('Desde 2015');
    expect(criteria.join()).not.toContain('Más nueva');
  });

  it('«no pese mucho más» admite un peso parecido', () => {
    expect(
      criteriaFor('tengo una mt07, algo más potente que no pese mucho más'),
    ).toContainEqual(
      expect.stringContaining('como la Yamaha MT-07: hasta poco más de'),
    );
  });

  it('todas las que se ponen de ejemplo valen', () => {
    expect(criteriaFor('algo tipo z900 o mt07')).toContain(
      'Modelo: «z900» o «mt07», si puede ser',
    );
  });

  it('la que se quiere sustituir no se recomienda', () => {
    expect(matching('sustituta para mi mt07')).not.toContain('MT-07');
  });

  it('un kilo menos que la de referencia ya es más ligera', () => {
    const reference = like('Kawasaki', 'Z900', {
      specs: { weightKg: 212 },
    });
    const lighter = like('Honda', 'Hornet', {
      specs: { weightKg: 211 },
    });
    expect(
      answer('naked más ligera que la z900', [reference, lighter]),
    ).toMatchObject({
      candidates: [{ bike: { model: 'Hornet' }, misses: [] }],
    });
  });

  it.each([
    'más potente que la mt07 y más barata que la z900',
    'más barata que la z900 y más potente que la mt07',
  ])('«%s» mide con cada una lo suyo', (query) => {
    const { criteria } = recommend(query);
    expect(criteria).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Más potente que la Yamaha MT-07'),
        expect.stringContaining('Más barata que la Kawasaki Z900'),
      ]),
    );
  });

  it('«nada de motos tipo X» rechaza la X y las de su tipo', () => {
    expect(criteriaFor('no quiero motos tipo z900')).toEqual([
      'Que no sea «z900»',
      'Que no sea naked',
    ]);
  });

  it('«de otra marca» descarta la suya', () => {
    expect(matching('parecida a la z900 pero de otra marca')).toContain(
      'MT-07',
    );
    expect(criteriaFor('parecida a la z900 pero de otra marca')).toContain(
      'Que no sea Kawasaki',
    );
  });

  it('«que no sea más alta» admite la misma altura', () => {
    expect(
      criteriaFor('más potente que la mt07 pero que no sea más alta'),
    ).toContain('No de asiento más alto que la Yamaha MT-07: hasta 805 mm');
  });

  it('todas las que propone mejoran a la de referencia', () => {
    expect(matching('como la z900 pero más ligera')).toEqual(
      expect.arrayContaining(['MT-07', 'CB650R']),
    );
    expect(matching('como la z900 pero más ligera')).not.toContain('Z900 RS');
  });

  it('de la moto que se deja no hereda ni el tipo ni la cilindrada', () => {
    expect(criteriaFor('quiero cambiar mi mt07 por una trail')).toEqual([
      'Que no sea «mt07»',
      'Tipo: trail',
    ]);
  });

  it('si de la referencia falta el dato, lo dice', () => {
    expect(recommend('más barata que la z900 rs').summary.join(' ')).toContain(
      '«Precio de tarifa en Países Bajos» de la Kawasaki Z900 RS',
    );
  });

  it('con «o similar» también vale la que se cita', () => {
    expect(matching('mt07 o similar')).toContain('MT-07');
  });

  it.each([
    ['una z900 más barata que 9000 euros', 'Z900'],
    ['la mt07 más barata', 'MT-07'],
    ['¿la mt07 es muy pesada?', 'MT-07'],
  ])('«%s» pide esa moto, no otra', (query, model) => {
    expect(recommend(query).candidates.map(({ bike }) => bike.model)).toContain(
      model,
    );
  });

  it('la que gusta «pero» no es la que se busca', () => {
    expect(criteriaFor('la z900 me gusta pero la quiero con cardán')).toEqual([
      'Que no sea «z900»',
      'Tipo: naked',
      'Cilindrada parecida a la de la Kawasaki Z900: de 620 a 1280 cc',
      'Transmisión por cardán',
    ]);
    expect(matching('me gusta la z900 pero no la z900 rs')).toContain('Z900');
  });

  it.each(['la mt07 no, algo parecido', 'no quiero la mt07, algo parecido'])(
    '«%s» no la propone',
    (query) => {
      expect(matching(query)).toContain('CB650R');
      expect(matching(query)).not.toContain('MT-07');
    },
  );

  it('la que se vendió por pesada sirve de medida', () => {
    const query =
      'vendí la z900 porque pesaba un montón y ahora quiero una trail más ligera';
    expect(criteriaFor(query)).toEqual(
      expect.arrayContaining([
        'Más ligera que la Kawasaki Z900: menos de 212 kg',
        'Que no sea «z900»',
        'Tipo: trail',
      ]),
    );
  });

  it.each([
    ['20 cv mas que la mt07', '20 CV más que la Yamaha MT-07: unos 95 CV'],
    ['como la z900 con 20 kilos menos', '20 kilos menos que la Kawasaki Z900'],
    [
      'la z900 pero 2000 euros mas barata',
      '2000 euros menos que la Kawasaki Z900',
    ],
  ])('«%s» suma o resta a su dato', (query, label) => {
    expect(criteriaFor(query)).toContainEqual(expect.stringContaining(label));
  });

  it('las que cumplen un cambio pequeño no van en sentido contrario', () => {
    const base = { displacementCc: 689, seatHeightMm: 805 };
    const catalog = [
      like('Yamaha', 'MT-07', {
        category: 'naked',
        specs: { ...base, weightKg: 183, powerKw: 54, priceEur: 7599 },
      }),
      like('Kawasaki', 'Z650', {
        category: 'naked',
        specs: { ...base, weightKg: 188, powerKw: 50, priceEur: 7799 },
      }),
      like('Honda', 'Hornet 600', {
        category: 'naked',
        specs: { ...base, weightKg: 172, powerKw: 57.5, priceEur: 7000 },
      }),
    ];
    for (const query of [
      'como la mt07 con 10 kilos menos',
      'como la mt07 pero 500 euros mas barata',
      'como la mt07 con 5 cv mas',
      'como la mt07 con la misma potencia o algo mas',
    ]) {
      const { total, candidates } = recommend(query, catalog);
      expect(total, query).toBe(1);
      expect(candidates[0]?.bike.model, query).toBe('Hornet 600');
    }
  });

  it.each([
    ['como la mt07 con 10 kilos menos de peso', '10 kilos menos', 'unos 1'],
    ['la mt07 con un 20% menos de peso', '20 % menos', 'unos 1'],
    ['al menos 20 cv mas que la mt07', '20 CV más', 'desde '],
    ['como mucho 10 kilos mas que la mt07', '10 kilos más', 'hasta 19'],
    ['como la mt07 con 3 cm menos de asiento', '3 cm menos', 'unos 775 mm'],
    ['como la mt07 que gaste medio litro menos', 'medio litro menos', 'unos 3'],
    ['como la mt07 con 300 cc mas', '300 cc más', 'unos 989 cc'],
    ['el doble de potencia que la mt07', 'El doble de potencia', 'unos 1'],
    ['algo que pese la mitad que la r1250gs', 'La mitad de peso', 'unos 12'],
  ])('«%s» se mide con ella', (query, change, figure) => {
    expect(criteriaFor(query)[0]).toMatch(
      new RegExp(`^${change} que la .*: ${figure}`),
    );
    expect(criteriaFor(query).join()).not.toContain('Modelo');
  });

  it('avisa si lo que se resta es más de lo que pesa', () => {
    const { total, criteria } = recommend('como la mt07 con 200 kilos menos');
    expect(total).toBe(0);
    expect(criteria[0]).toMatch(/200 kilos menos .*no hay ninguna/);
  });

  it('los caballos de la que se tiene no son los que se piden', () => {
    expect(
      criteriaFor('tengo una z900 de 125 cv y quiero 30 cv mas').join(),
    ).not.toContain('Potencia: ');
  });

  it('«una X pero en otro tipo» se parece a la X', () => {
    expect(criteriaFor('una mt07 pero en trail')).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Cilindrada parecida a la de la Yamaha MT-07'),
        'Tipo: trail',
      ]),
    );
  });

  it('«menos que A y más que B» busca entre las dos, no las compara', () => {
    expect(
      criteriaFor('naked con menos cv que la z900 pero mas que la mt07'),
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Menos potente que la Kawasaki Z900'),
        expect.stringContaining('Más potente que la Yamaha MT-07'),
      ]),
    );
  });

  it('«tipo X o Y» busca parecidas y las dos valen', () => {
    const models = matching('naked tipo mt07 o cb650r');
    expect(models).toEqual(expect.arrayContaining(['MT-07', 'CB650R']));
  });

  it('la que ya se vendía antes que la suya no es más nueva', () => {
    const models = [
      like('Suzuki', 'SV650', { yearFrom: 2016, yearTo: 2026 }),
      like('Suzuki', 'Gladius', { yearFrom: 2009, yearTo: 2017 }),
      like('Suzuki', 'SV-7GX', { yearFrom: 2020, yearTo: 2026 }),
    ];
    expect(
      recommend('tuve una sv650, quiero algo mas moderno', models)
        .candidates.filter(({ misses }) => !misses.length)
        .map(({ bike }) => bike.model),
    ).toEqual(['SV-7GX']);
  });

  it('«de la misma marca» es la marca de la que se tiene', () => {
    expect(
      criteriaFor(
        'me aburre la mt07, quiero algo mas picante de la misma marca',
      ),
    ).toEqual([
      'Más potente que la Yamaha MT-07: más de 75 CV (55 kW)',
      'Marca: Yamaha',
      'Que no sea «mt07»',
    ]);
  });

  it('quien tiene una y dice el tipo que busca no fija la cilindrada', () => {
    expect(
      criteriaFor(
        'tuve una z900 y pesaba demasiado, busco una trail mas ligera',
      ),
    ).toEqual([
      'Más ligera que la Kawasaki Z900: menos de 212 kg',
      'Que no sea «z900»',
      'Tipo: trail',
    ]);
  });

  it('lo rechazado con sus años solo se descarta en esos años', () => {
    const honda = (yearFrom: number, yearTo: number) =>
      like('Honda', `De ${yearFrom}`, { yearFrom, yearTo });
    const catalog = [honda(2005, 2008), honda(2011, 2013), honda(2019, 2026)];
    const kept = (query: string) =>
      recommend(query, catalog).candidates.map(({ bike }) => bike.yearFrom);
    expect(kept('no quiero una honda de 2010 a 2015').toSorted()).toEqual([
      2005, 2019,
    ]);
    expect(kept('no quiero una honda de 2015 en adelante').toSorted()).toEqual([
      2005, 2011,
    ]);
  });

  it('«no quiero nada de 2015 en adelante» pide las de antes', () => {
    expect(criteriaFor('naked que no sea de 2015 en adelante')).toEqual(
      criteriaFor('naked hasta 2014'),
    );
    expect(criteriaFor('no quiero nada anterior a 2015')).toEqual(
      criteriaFor('desde 2015'),
    );
    for (const limit of ['más', 'menos'])
      expect(criteriaFor(`no quiero una bmw de 5 años o ${limit}`)).toEqual(
        criteriaFor(`no quiero una bmw de ${limit} de 5 años`),
      );
  });

  it('una lista de motos rechazadas las rechaza todas', () => {
    for (const query of [
      'naked que no sea la mt07, la z900 ni la cb650r',
      'no me gustan la mt07, la z900 y la cb650r, naked',
    ])
      expect(criteriaFor(query).toSorted()).toEqual([
        'Que no sea «cb650r»',
        'Que no sea «mt07»',
        'Que no sea «z900»',
        'Tipo: naked',
      ]);
    expect(
      criteriaFor('no me gustan la mt07 y la z900, la cb650r sí'),
    ).toContain('Modelo: «cb650r»');
  });
});
