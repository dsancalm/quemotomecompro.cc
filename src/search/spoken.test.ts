import { describe, expect, it } from 'vitest';
import { answer } from './answer';
import { testBikes } from './testBikes';
import { compare, like, recommend } from './testSearch';

describe('frases de motero', () => {
  it('la que se puede limitar no pide a la vez los 35 kW del A2', () => {
    const { criteria, total } = recommend('naked limitable al a2');
    expect(criteria).toContain('Limitable a A2');
    expect(criteria).not.toContain('Carnet A2');
    expect(total).toBeGreaterThan(0);
  });

  it('«sin limitar» solo habla del carnet si se dice el A2', () => {
    expect(recommend('naked con el a2 sin limitar').criteria).toContain(
      'Potencia: hasta 35 kW',
    );
    expect(recommend('naked sin limitar').criteria).toEqual(['Tipo: naked']);
  });

  it.each(['trail con cardan a ser posible', 'trail, si puede ser con cardan'])(
    '«%s»: lo que es un deseo no descarta',
    (query) => {
      const { criteria, candidates } = recommend(query);
      expect(criteria).toContain('Transmisión por cardán, si puede ser');
      expect(candidates[0]?.bike.model).toBe('R 1250 GS');
      expect(candidates.map(({ bike }) => bike.model)).toContain('V-Strom 650');
    },
  );

  it('una marca «si puede ser» tampoco descarta las demás', () => {
    const { criteria, candidates } = recommend('naked, si puede ser honda');
    expect(criteria).toContain('Marca: Honda, si puede ser');
    expect(candidates.map(({ bike }) => bike.brand)).toContain('Yamaha');
  });

  it('la moto que se cita para descartarla no es la que se busca', () => {
    const { candidates, summary } = recommend(
      'me ofrecen una r1 pero no quiero deportivas',
    );
    expect(candidates.map(({ bike }) => bike.category)).not.toContain('sport');
    expect(summary).toContain(
      'La «r1» no es del tipo que pides, así que se muestran otras que sí lo son.',
    );
  });

  it('un tipo que forma parte del nombre no lo contradice', () => {
    const catalog = [
      like('Ducati', 'Multistrada 1200 Enduro', { category: 'adventure' }),
      like('Ducati', 'Multistrada 1200', { category: 'adventure' }),
      like('KTM', '350 EXC-F', { category: 'enduro' }),
    ];
    const { candidates } = recommend('multistrada enduro', catalog);
    expect(candidates.map(({ bike }) => bike.model)).toEqual([
      'Multistrada 1200 Enduro',
    ]);
  });

  it('un nombre que comparten varias descarta todas', () => {
    const catalog = [
      like('Honda', 'ST1100 Pan European', { category: 'touring' }),
      like('Honda', 'ST1300 Pan European', { category: 'touring' }),
      like('BMW', 'R 1250 RT', { category: 'touring' }),
    ];
    const { candidates } = recommend(
      'touring que no sea la pan european',
      catalog,
    );
    expect(candidates.map(({ bike }) => bike.model)).toEqual(['R 1250 RT']);
  });

  it('la moto que se pone de ejemplo también vale', () => {
    const { criteria, candidates } = recommend('naked tipo mt-07');
    expect(criteria.join(' ')).not.toContain('Que no sea');
    expect(candidates.map(({ bike }) => bike.model)).toContain('MT-07');
  });

  it('«2t o 4t» es el motor, no dos motos que comparar', () => {
    const catalog = [...testBikes, like('Beta', '2T'), like('Beta', '4T')];
    expect(answer('enduro, 2t o 4t me da igual', catalog).kind).toBe(
      'recommendation',
    );
  });

  it('«café racer o scrambler» son tipos, aunque un modelo se llame así', () => {
    const catalog = [
      like('Ducati', 'Scrambler', { category: 'classic' }),
      like('Triumph', 'Thruxton Cafe Racer', { category: 'classic' }),
    ];
    expect(answer('una cafe racer o scrambler', catalog).kind).toBe(
      'recommendation',
    );
    expect(answer('ducati scrambler o triumph thruxton', catalog).kind).toBe(
      'comparison',
    );
  });

  it('la cilindrada en medio del nombre no lo parte en dos motos', () => {
    const catalog = [
      like('Aprilia', 'RSV4', { registrations: 900 }),
      like('Aprilia', 'RSV4 Factory', { specs: { displacementCc: 1099 } }),
      like('Kawasaki', 'Z900'),
    ];
    const result = answer('rsv4 1100 factory vs z900', catalog);
    expect(
      result.kind === 'comparison' && result.bikes.map(({ model }) => model),
    ).toEqual(['RSV4 Factory', 'Z900']);
  });

  it.each([
    ['de los 2000 en adelante', 'Desde 2000'],
    ['naked de los años 2000 a 2008', 'Años: 2000–2008'],
    ['trail 125 alta', 'Cilindrada: de 113 a 138 cc'],
    ['me he cansado de las r', 'Que no sea deportiva'],
    ['una r de litro', 'Tipo: deportiva'],
  ])('«%s» se entiende como «%s»', (query, criterion) => {
    expect(recommend(query).criteria).toContain(criterion);
  });

  it('«y que no sea…» detrás de un deseo sigue siendo un rechazo', () => {
    const { criteria, candidates } = recommend(
      'naked a poder ser de menos de 200 kg y que no sea yamaha',
    );
    expect(criteria).toEqual(
      expect.arrayContaining([
        'Que no sea Yamaha',
        'Peso en orden de marcha: menos de 200 kg, si puede ser',
      ]),
    );
    expect(candidates.map(({ bike }) => bike.brand)).not.toContain('Yamaha');
  });

  it('dos nombres con una sola cifra la comparten', () => {
    const catalog = [
      like('Honda', 'NSR125R', { specs: { displacementCc: 125 } }),
      like('Honda', 'NSR250R', {
        registrations: 9000,
        specs: { displacementCc: 249 },
      }),
      like('Aprilia', 'RS 125', { specs: { displacementCc: 125 } }),
    ];
    expect(recommend('tipo nsr o rs 125', catalog).criteria.join()).toContain(
      'parecida a la de la Honda NSR125R',
    );
  });

  it('una V4 lo es también si solo lo dice su nombre', () => {
    const catalog = [
      like('Ducati', 'Panigale V4', { specs: { cylinders: 4 } }),
      like('Honda', 'CB650R', {
        specs: { cylinders: 4, engineLayout: 'inline' },
      }),
    ];
    expect(recommend('una v4', catalog).total).toBe(1);
  });

  it.each([
    [
      'sport turismo, pero tampoco me importa que sea trail',
      'Tipo: sport-turismo o trail',
    ],
    ['trail con buena autonomia, mas de 400 km', 'Autonomía: más de 400 km'],
    ['minimo 150 burros', 'Potencia: desde 150 CV'],
    ['de finales de los 90 o principios de los 2000', 'Años: 1996–2003'],
    ['que pase de 280 por hora', 'Velocidad máxima: más de 280 km/h'],
    ['menos de 4,5 a los 100', 'Consumo: menos de 4,5 l/100 km'],
    [
      'naked de 70 cv y que tampoco pase de 200 kg',
      'Peso en orden de marcha: hasta 200 kg',
    ],
    ['no tanto una deportiva como una sport turismo', 'Tipo: sport-turismo'],
    ['a2 que luego se pueda deslimitar', 'Limitable a A2'],
    ['con carnet de coche que corra lo maximo posible', 'La más rápida'],
    ['deportiva menos potente', 'La menos potente'],
    ['la moto con menos altura de asiento', 'La de asiento más bajo'],
    ['vusco moto para biajar', 'Viajes'],
    ['150 cv palante', 'Potencia: desde 150 CV'],
    ["de 2021 pa'ca", 'Desde 2021'],
    ['entre el 98 y el 2006', 'Años: 1998–2006'],
    ['que no baje del 2018', 'Desde 2018'],
    ['como la mt-07 pero sin carenado', 'Tipo: naked'],
    [
      'naked si puede ser con poco consumo y que no pase de 200 kg',
      'Peso en orden de marcha: hasta 200 kg',
    ],
    ['me gusta la vespa pero es cara, hay algo asi', 'Que no sea Vespa'],
    ['me saque el a hace nada', 'Carnet A: puedes llevar cualquiera'],
    ['quiero jubilar mi mt-07 por algo mas moderno', 'Tipo: naked'],
  ])('«%s»: «%s»', (query, criterion) => {
    expect(recommend(query).criteria).toContain(criterion);
  });

  it('un par redondeado en kgm incluye el que pone la ficha', () => {
    const catalog = [like('Honda', 'A', { specs: { torqueNm: 107.5 } })];
    expect(recommend('con 11 kgm de par', catalog).total).toBe(1);
  });

  it('una palabra corta no se corrige a un modelo que suena parecido', () => {
    const catalog = [...testBikes, like('Royal Enfield', 'Meteor 350')];
    expect(
      recommend('custom para meter en casa', catalog).summary.join(' '),
    ).not.toContain('Se ha leído');
    const wings = [like('Honda', 'GL1800 Gold Wing')];
    expect(recommend('goldwin', wings).summary.join(' ')).toContain(
      'Se ha leído «goldwin» como «goldwing»',
    );
  });
});

describe('lo que se rechaza no se pide', () => {
  const chain = 'No: Transmisión por cadena';
  it.each([
    ['no quiero una moto con cadena', [chain]],
    ['no quiero una moto que lleve cadena', [chain]],
    [
      'no quiero una honda con cardan',
      ['Que no sea Honda', 'No: Transmisión por cardán'],
    ],
    ['no quiero una deportiva de 200 cv', ['Que no sea «deportiva de 200 cv»']],
    ['no quiero moto con mas de 100 cv', ['Potencia: hasta 100 CV']],
    [
      'no quiero motos con menos de 15 litros de deposito',
      ['Depósito: desde 15 l'],
    ],
  ])('«%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it('el uso que se rechaza no se convierte en deseo', () => {
    expect(recommend('no quiero una moto para viajar').criteria).not.toContain(
      'Viajes',
    );
  });

  it('una cifra rechazada tras otro rechazo no anula el primero', () => {
    const { criteria } = recommend('no quiero scooter y no quiero 100 cv');
    expect(criteria).toEqual(['Que no sea scooter']);
  });

  it('«no tan cara como» pide otra más barata del mismo tipo', () => {
    const { criteria } = recommend('busco una naked no tan cara como la z900');
    expect(criteria.join()).toContain('Más barata que la Kawasaki Z900');
    expect(criteria).toContain('Tipo: naked');
  });
});

describe('ningún dato se pierde ni cambia por el camino', () => {
  it('«si puede ser» detrás de un requisito ablanda ese, no el siguiente', () => {
    const { criteria } = recommend(
      'trail con cardan si puede ser, menos de 200 kg',
    );
    expect(criteria).toContain('Transmisión por cardán, si puede ser');
    expect(criteria).toContain('Peso en orden de marcha: menos de 200 kg');
  });

  it('el punto de «1,60» no parte lo que se desea', () => {
    expect(
      recommend('naked, a ser posible para una persona de 1,60').criteria,
    ).toContain('Estatura de 1,60 m: asiento hasta 780 mm, si puede ser');
  });

  it('una cilindrada tras la de referencia no es otra moto que comparar', () => {
    expect(recommend('mas ligera que la z900 y de 500 cc').criteria).toContain(
      'Cilindrada: de 450 a 550 cc',
    );
  });

  it('un modelo «a ser posible» se busca', () => {
    expect(
      recommend('una moto, a ser posible la z900').candidates[0]?.bike.model,
    ).toBe('Z900');
  });

  it('el año de una RR no la cambia por otra', () => {
    const catalog = [
      like('BMW', 'S 1000 RR', { category: 'sport' }),
      like('BMW', 'S 1000 XR', { category: 'adventure' }),
      like('Yamaha', 'YZF-R1', { category: 'sport' }),
    ];
    expect(
      compare('bmw s 1000 rr de 2019 vs yamaha r1 de 2019', catalog).bikes.map(
        ({ model }) => model,
      ),
    ).toEqual(['S 1000 RR', 'YZF-R1']);
  });

  it.each([
    'moto de carretera 125',
    'moto ruta 125',
    'moto para mi hijo 125',
    'moto para mi mujer 125 cc',
  ])('«%s» conserva la cilindrada', (query) => {
    expect(recommend(query).criteria).toContain('Cilindrada: de 113 a 138 cc');
  });

  it('una carretera no es una cilindrada', () => {
    expect(
      recommend('naked para la carretera n-340').criteria.join(),
    ).not.toContain('Cilindrada');
  });

  it.each([
    ['mido 1,70 y 6 mil euros', 'hasta 6000 €'],
    ['naked para 2 y 5 mil euros', 'hasta 5000 €'],
    ['scooter de 50 y 2000 euros', 'hasta 2000 €'],
    ['entre 5 y 7 mil euros', 'de 5000 a 7000 €'],
  ])('«%s» solo une las cifras de un intervalo', (query, price) => {
    expect(recommend(query).criteria.join()).toContain(price);
  });

  it('«que pese menos de» tras una de referencia es un límite, no una rebaja', () => {
    expect(
      recommend('como la z900 pero que pese menos de 180 kg').criteria,
    ).toContain('Peso en orden de marcha: menos de 180 kg');
  });

  it('lo que sigue a «más grande que una 125» también cuenta', () => {
    const { criteria } = recommend(
      'una moto mas grande que una 125 para viajar y que gaste poco',
    );
    expect(criteria).toEqual(
      expect.arrayContaining([
        'Cilindrada: desde 126 cc',
        'Viajes',
        'Consumo bajo',
      ]),
    );
  });

  it('la edad de otra persona no se avisa como cifra sin usar', () => {
    expect(
      recommend('moto de 125 para mi hijo de 16').summary.join(' '),
    ).not.toContain('no he usado');
  });
});

describe('un «no» acaba en lo que niega', () => {
  it.each([
    [
      'que no sea honda de 4 cilindros',
      ['Cuatro cilindros', 'Que no sea Honda'],
    ],
    [
      'menos de 100 cv no quiero deportivas',
      ['Potencia: menos de 100 CV', 'Que no sea deportiva'],
    ],
    [
      'odio las custom y unos 6000 euros',
      ['Precio de tarifa en Países Bajos: hasta 6000 €', 'Que no sea custom'],
    ],
    [
      'no quiero ktm que gaste menos de 5 litros',
      ['Consumo: menos de 5 l/100 km', 'Que no sea KTM'],
    ],
    [
      'que no gaste mucho y honda o yamaha',
      ['Consumo bajo', 'Marca: Honda o Yamaha'],
    ],
    [
      'que no sea vieja no muy pesada',
      ['Ligera', 'De los últimos 10 años: desde 2016'],
    ],
  ])('«%s»', (query, criteria) => {
    expect([...recommend(query).criteria].sort()).toEqual([...criteria].sort());
  });
});

describe('cada cifra va con lo suyo', () => {
  it.each([
    [
      'con mas de 15 litros de deposito y menos de 4 litros',
      'Depósito: más de 15 l',
    ],
    ['bajo consumo de 60 a 80 cv', 'Potencia: de 60 a 80 CV'],
    ['bajo consumo para alguien de 1,60', 'Consumo bajo'],
    ['con mucha autonomia y de 2018', 'Año 2018'],
    ['que no cueste mucho con menos de 10 años', 'Desde 2016'],
    [
      'de aire y de 1000 no mas de 4 litros a los 100',
      'Consumo: hasta 4 l/100 km',
    ],
    ['triumph entre 600 y 900', 'Cilindrada: de 600 a 900 cc'],
    ['como mucho de 2015', 'Hasta 2015'],
  ])('«%s»: «%s»', (query, criterion) => {
    expect(recommend(query).criteria).toContain(criterion);
  });
});

describe('la moto que ya se tiene', () => {
  it.each([
    ['tengo una cb500, de 2018', ['Año 2018']],
    ['tengo una z900, no muy pesada', ['Ligera']],
    ['tengo una z900, bajo consumo', ['Consumo bajo']],
    ['tuve una z900, y 125cc', ['Cilindrada: de 113 a 138 cc']],
  ])('«%s» ni se compara ni sirve de medida', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });
});

describe('como lo dice quien no sabe de motos', () => {
  it.each([
    ['custom para mi marido por su 50 cumpleaños', ['Tipo: custom']],
    [
      'que no sea ni muy alta ni muy pesada',
      ['Ligera', 'Asiento bajo', 'Peso contenido'],
    ],
    [
      'no quiero gastar mucho en gasolina ni que me cueste mas de 5000',
      ['Precio de tarifa en Países Bajos: hasta 5000 €', 'Consumo bajo'],
    ],
    ['que no cueste un dineral', ['Precio bajo']],
    ['me gustan las que parecen antiguas', ['Tipo: clásica']],
    ['con el a2 pero que no corra mucho', ['Carnet A2', 'Potencia tranquila']],
    [
      'honda 125 marchas',
      [
        'Marca: Honda',
        'Con marchas: que no sea scooter',
        'Cilindrada: de 113 a 138 cc',
      ],
    ],
  ])('«%s»', (query, criteria) => {
    expect([...recommend(query).criteria].sort()).toEqual([...criteria].sort());
  });

  it.each([
    [
      'moto a2 que no me deje sin un duro',
      ['Carnet A2', 'Potencia propia del A2', 'Precio bajo'],
    ],
    ['moto para mi madre, no quiere scooter', ['Que no sea scooter']],
    [
      'vengo de scooter y quiero una con marchas',
      ['Con marchas: que no sea scooter'],
    ],
    [
      'maxiscooter 1 cilindro',
      ['Tipo: scooter', 'Un cilindro', 'Cilindrada: desde 250 cc'],
    ],
    [
      'naked, que el asiento no este a mas de 800 mm',
      ['Altura del asiento: hasta 800 mm', 'Tipo: naked'],
    ],
    [
      'naked, si puede ser que no sea honda',
      ['Tipo: naked', 'Que no sea Honda, si puede ser'],
    ],
    ['naked, tengo 48 palos', ['Tipo: naked']],
    ['trail o turismo', ['Tipo: touring o trail']],
    [
      'moto con marchas, max 75 cv y 200 kg',
      [
        'Potencia: hasta 75 CV',
        'Peso en orden de marcha: hasta 200 kg',
        'Con marchas: que no sea scooter',
      ],
    ],
    ['naked de 2 cil', ['Tipo: naked', 'Dos cilindros']],
    [
      'maxiscooter de 75 cv',
      ['Potencia: de 68 a 83 CV', 'Tipo: scooter', 'Cilindrada: desde 250 cc'],
    ],
    [
      'naked, que no cueste 9 mil pavos',
      ['Precio de tarifa en Países Bajos: hasta 9000 €', 'Tipo: naked'],
    ],
    [
      'sin limite de presupuesto: la deportiva mas potente que haya',
      ['Tipo: deportiva', 'La más potente'],
    ],
    ['naked de las antiguas', ['Tipo: naked', 'Hasta 2004']],
    ['touring, el dinero no es problema', ['Tipo: touring']],
    ['trail, el cardan me da igual', ['Tipo: trail']],
    ['naked, por correa no me importa', ['Tipo: naked']],
    ['naked con mas de 18 litros', ['Depósito: más de 18 l', 'Tipo: naked']],
    [
      'trail que corra mas de 200 km/h',
      ['Velocidad máxima: más de 200 km/h', 'Tipo: trail'],
    ],
    [
      'naked, nada de honda ni z900',
      ['Que no sea Honda', 'Tipo: naked', 'Que no sea «z900»'],
    ],
  ])('«%s» se toma por lo que quiere decir', (query, criteria) => {
    expect([...recommend(query).criteria].sort()).toEqual([...criteria].sort());
  });

  it('«una Vespa o algo así» no descarta la Vespa', () => {
    expect(recommend('una vespa o algo asi').criteria).toEqual([
      'Tipo: scooter',
      'Marca: Vespa, si puede ser',
    ]);
  });

  it('la 125 que se deja atrás no es la que se busca', () => {
    expect(
      recommend('moto grande despues de años con una 125').criteria.join(),
    ).not.toContain('113');
  });

  it('dudar de la moto que gusta no la descarta', () => {
    expect(
      recommend('me gusta la mt07 pero no se si es mucha moto').candidates[0]
        ?.bike.model,
    ).toBe('MT-07');
  });

  it('la que se quiere quitar no se recomienda', () => {
    expect(
      recommend(
        'quiero quitarme la z900 y busco algo mas ligero',
      ).candidates.map(({ bike }) => bike.model),
    ).not.toContain('Z900');
  });

  it('si las dos cumplen lo que se pide, lo dice', () => {
    expect(
      compare('mt-07 vs z900 de menos de 230 kg').summary.join(' '),
    ).toContain('Las dos cumplen «Peso en orden de marcha: menos de 230 kg».');
  });
});
