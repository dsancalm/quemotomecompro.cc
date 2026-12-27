import { describe, expect, it } from 'vitest';
import { answer } from './answer';
import { testBikes } from './testBikes';
import { like, recommend } from './testSearch';

const YEAR = new Date().getFullYear();

const criteriaFor = (query: string) => recommend(query).criteria.toSorted();

/** Cada frase pide lo mismo que la primera de su fila. */
const same = (groups: [string, ...string[]][]) =>
  groups.flatMap(([simplest, ...others]) =>
    others.map((phrase): [string, string] => [phrase, simplest]),
  );

const expectSame = (phrase: string, simplest: string) => {
  const criteria = criteriaFor(simplest);
  expect(criteria).not.toEqual([]);
  expect(criteriaFor(phrase)).toEqual(criteria);
};

describe('lo que da igual o no hace falta no se pide', () => {
  it.each(
    same([
      [
        'naked',
        'no necesito una moto potente, naked',
        'no hace falta que sea una moto rapida, una naked',
        'no me importa que no sea nueva, una naked',
        'no me importa que tenga poca autonomia, una naked',
        'naked, me da igual nueva o usada',
        'me da igual que sea potente o no, una naked',
        'me da igual que haga 150 km de autonomia, naked',
        'me da igual que gaste 5 litros, quiero una naked',
        'no hace falta que llegue a 200 km/h, una naked',
        'mas de 200 kilos no me importa, naked',
      ],
      [
        'trail',
        'trail, me da igual que pese 230 kilos',
        'no me importa el asiento alto, una trail',
        'no me importa que pese mas de 200 kilos, una trail',
        'quiero una trail, el peso no me asusta',
        'no me asusta el peso, una trail',
        'las trail no me dan miedo',
      ],
      ['scooter', 'no necesito un scooter grande'],
      ['unos 70 cv', 'no necesito 100 cv, con 70 me vale'],
      ['como mucho 100 cv', 'no hace falta que tenga mas de 100 cv'],
      ['deportiva', 'no me da miedo una deportiva'],
      [
        'naked, hasta 250 kg',
        'naked, hasta 250 kilos no me molesta',
        'naked, si no pesa mas de 250 kg',
        'naked, si no supera los 250 kilos',
      ],
    ]),
  )('«%s»', expectSame);
});

describe('un «no» que no rechaza', () => {
  it.each(
    same([
      [
        'trail',
        'no encuentro una trail',
        'no hay ninguna trail?',
        'no estaria mal una trail',
        'por que no una trail',
        'sin dudarlo una trail',
        'echo de menos las trail',
        'nunca he tenido una trail y quiero probar',
      ],
      [
        'honda',
        'las honda no me han fallado nunca',
        'no quiero otra marca que no sea honda',
        'no quiero ninguna que no sea honda',
      ],
      ['naked o trail', 'busco una naked sin descartar una trail'],
      [
        'mucha autonomia',
        'que no tenga que echar gasolina a diario',
        'para no quedarme sin gasolina',
        'no quiero una moto con poca autonomia',
      ],
      ['al menos 300 km de autonomia', 'que haga 300 km sin echar gasolina'],
      ['naked', 'naked sin problemas de bateria'],
    ]),
  )('«%s»', expectSame);
});

describe('una queja o un descarte dicho de otra forma', () => {
  it.each(
    same([
      [
        'que no sea custom',
        'las custom me aburren',
        'las custom me quedan grandes',
        'las custom son horribles',
        'las custom no son para mi',
        'las custom son las unicas que no me gustan',
        'custom ni con un palo',
        'me quiero olvidar de las custom',
      ],
      [
        'naked que no sea yamaha',
        'las yamaha son caras, que naked me compro',
        'de yamaha no me fio, naked',
        'he tenido problemas con yamaha, naked',
      ],
      [
        'que no sea de cadena',
        'quiero olvidarme de la cadena',
        'quiero olvidarme de engrasar la cadena',
      ],
      [
        'naked que no sea la mt07',
        'he probado la mt07 y no me gusta, que otra naked',
      ],
      ['hasta 6000 euros', 'no paso de los 6000 euros'],
      ['desde 500 cc', 'menos de 500 no'],
      ['consumo bajo', 'no quiero alto consumo', 'una moto baja en consumo'],
    ]),
  )('«%s»', expectSame);

  it('«aparte de» suma una cualidad y descarta un modelo', () => {
    expect(criteriaFor('aparte de potente, que sea ligera')).toEqual(
      criteriaFor('potente y ligera'),
    );
    expect(criteriaFor('aparte de la mt07, que naked hay')).toEqual(
      criteriaFor('naked que no sea la mt07'),
    );
  });

  it('descartar una versión no descarta el modelo', () => {
    const bikes = [
      like('Ducati', 'Multistrada 950', {}),
      like('Ducati', 'Multistrada V4', {}),
    ];
    expect(
      recommend('multistrada, pero no la v4', bikes).candidates.map(
        ({ bike }) => bike.model,
      ),
    ).toEqual(['Multistrada 950']);
  });
});

describe('lo que se prefiere a otra cosa', () => {
  it.each(
    same([
      ['touring', 'que sea mas touring que deportiva'],
      ['trail', 'mas trail que naked'],
      ['clasica', 'prefiero una clasica a las de ahora'],
      ['por carretera', 'mas asfalto que campo'],
      ['para viajar', 'mas viajes que ciudad'],
      ['correa si puede ser', 'me gusta mas la correa que la cadena'],
      ['scooter electrica', 'scooter electrica, que gasolina no quiero'],
      ['scooter', 'mejor una scooter que una moto de marchas'],
    ]),
  )('«%s»', expectSame);
});

describe('lo que se cuenta de uno mismo o de otros no describe la moto', () => {
  it.each(
    same([
      [
        'custom',
        'tengo 52, quiero una custom',
        'cumplo 50 y me quiero regalar una custom',
        'jubilado de 65 busca custom',
        'tengo 40 y pico años y quiero una custom',
        'hombre mayor de 60 que quiere una custom',
        'llevo años con ganas de una custom',
        'algo nuevo para mi, una custom',
      ],
      [
        'naked',
        'vuelvo de nuevo a las motos, quiero una naked',
        'mi mujer prefiere scooter pero yo quiero naked',
        'llevaba una scooter y quiero una naked',
        'tras 5 años con una scooter quiero una naked',
        'jubilar la scooter vieja y comprar una naked',
        'mi moto tiene 17 años y quiero otra naked',
        'desde 2005 no cojo una moto, busco una naked',
        'para comprar en 2027 una naked',
        '200€ mensuales naked',
        'naked con neumatico trasero de 180',
        'naked con pinzas de 4 pistones',
        'gasolina del 95, naked',
        'siempre he llevado naked y quiero otra',
      ],
      [
        'trail',
        'todos mis amigos llevan yamaha, busco una trail',
        'mi mujer pesa 55 y yo 90, trail',
        'paso de los 90 kilos y quiero una trail',
        'doy 2000 de entrada, busco una trail',
        'trail con llanta del 21',
        'trail con 200 mm de recorrido de suspension',
      ],
      ['scooter', 'scooter con 30 litros bajo el asiento'],
      ['naked para el a2', 'en 2027 me saco el a2, naked'],
      ['naked para el a2', 'tengo la suerte de tener el a2, quiero una naked'],
      ['naked para el a2', 'naked para el a 2'],
      ['naked para el a2', 'una naked aunque tenga el a2'],
      ['naked de 600', 'mi anterior moto era una 125, quiero una naked de 600'],
    ]),
  )('«%s»', expectSame);

  it('el carnet de coche de hace años no es de novel', () => {
    for (const since of ['hace años', 'en 2010', 'hace mucho'])
      expect(criteriaFor(`tengo el carnet b sacado ${since}`)).toEqual([
        'Carnet de coche con más de 3 años',
      ]);
    expect(criteriaFor('tengo el carnet b recien sacado').join()).toContain(
      'menos de 3 años',
    );
  });

  it('manda la estatura de quien va a conducir', () => {
    expect(
      criteriaFor('mi mujer mide 1,60 y yo 1,80, la moto es para ella').join(),
    ).toContain('1,60 m, la suya');
    expect(criteriaFor('mido 1,78 y mi hija 1,30 va detras').join()).toContain(
      '1,78 m',
    );
  });
});

describe('lo que se pide no se pierde por contarlo con más palabras', () => {
  it.each(
    same([
      [
        'una moto de 125 que gaste poco',
        'queria una moto de 125 y me gustaria que gastara poco',
      ],
      ['deportiva desde 1990', 'deportiva desde los 90 hasta hoy'],
      ['la mas barata', 'quiero gastarme lo menos posible'],
      ['entre 5000 y 6000 euros', 'quiero gastarme entre 5 y 6'],
      ['mido 1,60', 'apenas mido 1,60', 'no llego a 1,60'],
      ['asiento bajo', 'no llego bien al suelo'],
      ['naked mas vendida', 'que naked se vende mas'],
      ['que llegue a 200 km/h', 'que ande 200', 'que corra 200'],
      ['2 cilindros', 'con 2 cilindros y 6 marchas'],
      ['trail para viajar', 'trial para viajar'],
      ['la naked de mas cilindrada', 'la naked mas grande'],
      ['3 cilindros', 'tricilindro'],
      ['automatica', 'sin cambio de marchas'],
      ['autovia', 'que mantenga 120 en autovia'],
    ]),
  )('«%s»', expectSame);

  it('la primera moto puede tener año y potencia', () => {
    expect(criteriaFor('mi primera moto de 2020, una scooter')).toContain(
      'Año 2020',
    );
    expect(
      criteriaFor('una naked para mi primera moto de 50 caballos').join(),
    ).toContain('45 a 55 CV');
  });
});

describe('se comparan las motos que se citan para compararlas', () => {
  it.each([
    'he probado la mt07 y la z900, cual me recomendais',
    'tengo una mt07 y quiero compararla con la z900',
    'tengo una mt07 y dudo si pasar a la z900',
    'cual vibra menos la mt07 o la z900',
    'estoy mirando la mt07 y la z900 pero prefiero la mas ligera',
  ])('«%s»', (query) => {
    const result = answer(query, testBikes);
    expect(
      result.kind === 'comparison' && result.bikes.map(({ model }) => model),
    ).toEqual(['MT-07', 'Z900']);
  });
});

describe('no confunde lo que se cuenta con lo que se pide', () => {
  it.each(
    same([
      [
        'naked',
        'una naked por que no me va lo demas',
        'naked, vuelvo a la moto despues de 15 años',
        'he tenido varias naked y quiero otra',
        'acabo de pasar la itv de mi vieja vespa, quiero una naked',
        'la actual se me queda corta, una naked',
        'naked, mi mujer pesa 60 kilos',
        'naked para un tio de 90 y pico kilos',
        'naked, no paso de los 60 kilos',
        'mayores de 60, naked',
        'tengo casi 50, naked',
        'en el curro tienen una honda, busco una naked',
        'no entiendo de motos, una naked',
        'mi novio tiene una naked y quiero una igual',
        'despues de una z900, que naked me compro',
        'vengo de tener una vespa, quiero una naked',
      ],
      ['trail', 'por que no una trail', 'no hay ninguna trail'],
      ['naked de 600', 'por que no hay naked de 600'],
      ['125 de gasolina', '125 de gasolina, que electrica no me fio'],
      ['hasta 5000 euros', 'la cilindrada me da igual, hasta 5000 euros'],
      ['custom hasta 9000 euros', 'custom, no me importa gastar 9000 euros'],
      ['mido 1,60', 'no llego al 1,60'],
      ['desde 300 cc', 'menos de 300 cc no me interesa'],
      ['trail, vacaciones', 'trail, vacaciones del 10 al 20 de agosto'],
      ['los 80 y los 90', 'desde los 80 hasta los 90'],
      ['vespa', 'me han robado la vespa y quiero otra'],
      ['consumo de 4 a 5 litros', 'que gaste entre 4 y 5 litros'],
      ['velocidad mas de 120 km/h', 'que corra mas de 120'],
      ['mas de 48 cv', 'tengo 48 cv y quiero mas'],
      [
        'que no sea deportiva',
        'las deportivas me matan la espalda',
        'las deportivas no me resultan comodas',
        'las deportivas no van conmigo',
      ],
      ['que no sea bmw, trail', 'me parece cara la bmw, una trail'],
      ['que no sea honda', 'vengo de honda, quiero otra marca'],
      ['honda o yamaha', 'aparte de honda tambien me gusta yamaha'],
      ['yamaha, consumo bajo', 'las yamaha gastan poco'],
      ['honda', 'nunca he tenido problemas con honda'],
      ['vespa px', 'scooter con marchas'],
    ]),
  )('«%s»', expectSame);

  it('una versión que no existe no descarta la moto entera', () => {
    expect(criteriaFor('honda, no la v4')).toEqual(['Marca: Honda']);
  });

  it('gastar dinero en gasolina no es lo que cuesta la moto', () => {
    expect(criteriaFor('gastar 50 euros de gasolina a la semana')).toEqual([]);
  });
});

describe('se mide con la moto que se cita', () => {
  it.each(
    same([
      ['como la mt07 pero mas ligera', 'una por debajo de la mt07 en peso'],
      // Quien no quiere que pese más admite que pese igual.
      [
        'con el mismo peso o menos que la mt07',
        'que no pese mas que la mt07',
        'que no sea mas pesada que la mt07',
      ],
      [
        'con el mismo precio o menos que la z900',
        'que no cueste mas que la z900',
      ],
      ['con el mismo peso que la mt07', 'tan ligera como la mt07'],
      ['mas potente que la mt07', 'por encima de la mt07 en potencia'],
      ['que pese lo mismo que la mt07', 'que pese como la mt07'],
      [
        'trail que cueste lo mismo que la mt07',
        'trail por lo que cuesta la mt07',
      ],
      [
        'tengo una mt07 y quiero algo mas potente',
        'mi amigo tiene una mt07 y quiero algo mas potente',
      ],
      [
        'alternativa a la mt07, que no sea la z900',
        'alternativas a la mt07 y la z900',
        'parecida a la mt07 pero que no sea la z900',
      ],
      [
        'naked como la cb650r | no quiero la crf1100l africa twin',
        'naked como la cb650r que no sea la crf1100l africa twin',
      ],
    ]),
  )('«%s»', expectSame);

  it('«algo entre» dos motos busca lo que hay en medio', () => {
    const { criteria } = recommend('algo entre la mt07 y la z900');
    expect(criteria.join(' · ')).toMatch(
      /Menos potente que la Kawasaki Z900.*Más potente que la Yamaha MT-07|Más potente que la Yamaha MT-07.*Menos potente que la Kawasaki Z900/,
    );
  });

  it('la que no se alcanza al suelo se descarta', () => {
    const criteria = criteriaFor('queria la mt07 pero no llego al suelo');
    expect(criteria).toContain('Asiento bajo');
    expect(criteria.join()).toContain('Que no sea «mt07»');
  });
});

describe('la moto que sale en lo que se cuenta no es la que se busca', () => {
  it.each(
    same([
      [
        'custom',
        'tengo en el trastero una mt07 que ya no arranca, busco una custom',
        'he llevado custom y quiero otra',
      ],
      [
        'naked que no sea custom',
        'solo encuentro custom, pero no me gustan, quiero una naked',
      ],
      [
        'deportiva que no sea ducati',
        'he tenido dos ducati y no quiero otra, busco una deportiva',
      ],
      [
        'carretera, tengo una z900',
        'tengo una z900 para el campo y quiero una para carretera',
      ],
      ['con marchas', 'quiere pasarse a marchas'],
      ['naked para dos', 'vamos casi 200 kilos los dos, una naked'],
      [
        'naked',
        'no paso de 110, quiero una naked',
        'hago 70 km de ida y 70 de vuelta, quiero una naked',
        'y bajo cada dia al pueblo, quiero una naked',
        'algo mio, una naked',
        'cumplo 50, una naked',
      ],
      ['trail para campo', 'trail para alguna pista facil'],
      ['autovia', 'que pille los 120 por autovia'],
      ['naked de 70 o 80 cv', 'naked de 70 u 80 caballos'],
      ['la naked mas vendida', 'una naked que lleve mucha gente'],
      ['honda o yamaha', 'honda, yamaha'],
      ['triumph, no ducati', 'antes una triumph que una ducati'],
      ['de 85 cc, cross', 'moto de cross 85'],
      ['custom', 'crucero'],
      ['naked honda o yamaha', 'naked, si puede ser yamaha, y sino honda'],
      ['como la mt07', 'del estilo de la mt07'],
      ['la mt07 se me queda corta', 'se me queda corta la mt07'],
      [
        'me gusta la z900 pero es muy potente',
        'la z900 es muy potente para mi',
      ],
      ['trail ligera', 'trail sin pasarse de peso'],
      ['no quiero naked, trail', 'me aburren las naked, trail'],
      ['no quiero bicilindrica, naked', 'las bicilindricas me vibran, naked'],
      ['para dos, touring', 'pesamos 100 y 80 kilos, touring'],
      ['naked, carnet b', 'naked, el carnet b desde 2010'],
      ['trail para carretera y campo', 'trail para carretera y pista'],
      ['touring para viajes', 'touring para viajes de 600 km'],
      ['naked de mas de 80 cv', 'dar el salto a mas de 80 cv, naked'],
      ['naked tranquila', 'naked sin locuras'],
      ['naked, hasta 4000 euros', 'naked, no llego a mas de 4000 euros'],
      ['trail para dos', 'trail, que mi chica vaya comoda detras'],
      ['trail, soy principiante', 'trail, nunca he conducido una'],
      ['naked, tengo el carnet a', 'naked, tengo a, y quiero disfrutar'],
    ]),
  )('«%s»', expectSame);

  it('la que gusta o por la que se pregunta sí cuenta', () => {
    expect(criteriaFor('he visto una mt07 barata, quiero una')).toContain(
      'Modelo: «mt07»',
    );
  });

  it('«una 125 o una eléctrica» admite cualquiera de las dos', () => {
    for (const query of [
      'scooter de 125 o una electrica',
      'una electrica o una 125, scooter',
    ])
      expect(recommend(query).criteria.join()).toMatch(/cc o eléctrica/);
    expect(criteriaFor('scooter electrica')).toEqual([
      'Eléctrica',
      'Tipo: scooter',
    ]);
  });

  it.each([
    [
      'naked de 90 cv',
      'probé la z900 y me pareció fea, busco una naked de 90 cv',
    ],
    [
      'custom de 80 cv',
      'la cbr600f es una burrada, no necesito tanto. quiero una custom de 80 cv',
    ],
    [
      'trail de 100 cv',
      'todos me dicen que me coja una mt07 pero no me fío. trail de 100 cv',
    ],
    ['naked yamaha', 'mi ex se quedó la honda, quiero una naked yamaha'],
    [
      'naked a2',
      'la z900 y la mt07 ya las he probado y no me dicen nada. que naked a2 hay?',
    ],
    [
      'custom',
      'hace años se me rompio una mt07 en plena autovia, quiero una custom',
    ],
    [
      'trail hasta 220 kilos',
      'se me cayo una z900 de 300 kilos en parado, ahora quiero una trail que no pase de 220',
    ],
    [
      'naked con el carnet a, 3 cilindros',
      'dos años de a2 y una cb500f, ahora paso al a y quiero una naked de 3 cilindros',
    ],
    ['custom a2', 'siempre scooter, una sh125, ahora quiero una custom a2'],
    ['trail a2', 'quiero una trail a2, la mt07 me aburre'],
    [
      'otra naked',
      'dudaba entre la z900 y la mt07 pero las dos me parecen sosas, dame otra naked',
    ],
    ['naked 90 cv', 'descarté la z900 por precio, qué naked de 90 cv hay'],
  ])('«%s»: la moto que se descarta contándolo no se busca', (wanted, told) => {
    const names = (query: string) =>
      recommend(query)
        .criteria.filter((label) => !label.startsWith('Que no sea'))
        .toSorted();
    expect(names(told)).toEqual(names(wanted));
  });

  it('lo que se pide «más» o «parecido» se mide con la moto que se cuenta', () => {
    const labels = recommend(
      'me prestaron la z900 pero pesa mucho, quiero una naked mas ligera',
    ).criteria;
    expect(labels.join()).toMatch(/Más ligera que la Kawasaki Z900/);
  });

  it.each(
    [
      'mi hermano tiene una mt07',
      'en la autoescuela me dejaron la mt07',
      'la mt07 me ha salido mala',
      'la mt07 me tiene harto',
      'la mt07 me la han tirado al suelo',
      'la mt07 no me vale para dos',
      'mi mt07 tiene 20 años',
      'voy en mt07 al curro',
      'he vendido la mt07',
      'me han robado la mt07 y no quiero otra igual',
      'fui feliz con mi mt07',
      'con la mt07 iba hecho un cuatro',
      'la mia es una mt07',
      'la ultima una mt07',
      'he llevado z900 y mt07',
    ].flatMap((told) => [
      `quiero una trail de menos de 200 kilos, ${told}`,
      `${told}, quiero una trail de menos de 200 kilos`,
    ]),
  )('«%s»: contar algo de una moto no es pedirla', (query) => {
    const labels = recommend(query).criteria;
    expect(labels).toContain('Tipo: trail');
    expect(labels.join()).not.toMatch(/Modelo/);
  });

  it.each(
    [
      'mi hermano lleva una honda',
      'en casa ya hay una honda',
      'siempre llevo honda',
      'mi honda ya no tira',
      'la honda me salio mala',
      'quiero jubilar mi honda',
      'me gustan las honda pero son caras',
      'me encanta como suena la honda pero no tengo tanto dinero',
      'con honda no repito',
      'quiero cambiar de honda a otra marca',
      'me tira para atras el precio de las honda',
    ].flatMap((told) => [
      `quiero una trail, ${told}`,
      `${told}, quiero una trail`,
    ]),
  )('«%s»: contar algo de una marca no es pedirla', (query) => {
    const labels = recommend(query).criteria;
    expect(labels).toContain('Tipo: trail');
    expect(labels.join()).not.toMatch(/Marca/);
  });

  it.each(['la honda me salio mala, naked', 'con honda no repito, naked'])(
    '«%s»: la marca de la que se habla mal se descarta',
    (query) => {
      expect(criteriaFor(query)).toEqual(criteriaFor('naked que no sea honda'));
    },
  );

  it.each(
    [
      'siempre he ido en scooter',
      'ahora llevo scooter',
      'comparto una scooter con mi hermano',
      'me canse de mi scooter',
      'la scooter la uso solo para el curro',
    ].flatMap((told) => [
      `quiero una trail, ${told}`,
      `${told}, quiero una trail`,
    ]),
  )('«%s»: el tipo de la que se tiene no se pide', (query) => {
    expect(recommend(query).criteria).toEqual(['Tipo: trail']);
  });

  it.each(
    Object.entries({
      'no quiero custom, naked': 'mi mujer odia las custom, naked',
      'no quiero honda, naked': 'le tengo mania a las honda, naked',
      'no quiero naked, 90 cv': '90 cv, las naked no son lo mio',
      'no quiero custom, clasica':
        'le gustan las clasicas y le horrorizan las custom',
      'no quiero cadena, naked': 'soy de los que odian la cadena, naked',
      'no quiero tetracilindrica, naked':
        'naked, me aburren las tetracilindricas',
      'naked de mas de 90 cv': 'naked, con 90 cv me quedaria corto',
      'naked de hasta 90 cv': 'naked, con 90 cv voy sobrado',
      'naked de menos de 200 cv': 'naked, que no sea una bestia de 200',
      'naked de 3 cilindros': 'naked, sin perder los 3 cilindros',
      'naked hasta 7000 euros, hasta 70 cv':
        'naked, no quiero pasarme de 7000 euros ni de 70 cv',
      'naked de 60 cv': 'naked de 60 cv, y que valga para a2 no hace falta',
      'touring que no sea la goldwing': 'touring sin ser una goldwing',
      'moto con marchas': 'quiero cambiar mi vespa por algo con marchas',
      'naked, refrigeracion liquida':
        'naked, la moto de aire me asa las piernas, quiero refrigeracion liquida',
      'trail, asiento bajo': 'todas las trail me quedan altas',
      'naked, velocidad punta de mas de 140 km/h':
        'naked, que corra mas de 140',
      'naked, tengo el carnet a': 'naked, el carnet a recien sacado',
      'naked a2': 'naked, tengo la limitacion del a2 dos años mas',
      'naked con la misma potencia que la z900':
        'naked de potencia parecida a la z900',
      'naked que no sea la z900': 'naked, paso de la z900',
      'naked que no sea la z900 ni la mt07':
        'naked, la z900 y la mt07 no me gustan',
      'naked entre 1990 y 2003': 'naked de los 90 o principios de los 2000',
      'naked de mas de 160 cv':
        'naked de mas de 160 cv para darme un capricho a los 50',
    }),
  )('«%s» y «%s» piden lo mismo', expectSame);

  it('quien pierde una y quiere otra igual busca esa', () => {
    expect(
      recommend('se me ha quemado la mt07, quiero otra igual').criteria,
    ).toEqual(['Modelo: «mt07»']);
  });

  it('quien tiene una y quiere otra marca no busca la misma', () => {
    expect(
      recommend('tengo una z900 y quiero cambiar de marca, naked').criteria,
    ).toContain('Que no sea Kawasaki');
    expect(
      recommend('tengo una z900 y no quiero cambiar de marca, naked').criteria,
    ).toContain('Marca: Kawasaki');
  });

  it('la que gusta, pero más barata, sigue siendo la clase de moto que se busca', () => {
    expect(
      recommend('me gusta la mt07 pero es cara, algo mas economico').criteria,
    ).toEqual(expect.arrayContaining(['Tipo: naked']));
  });

  it('«una moto con más par que otra» puede ser de cualquier tipo', () => {
    expect(
      recommend('una moto con mas par que la mt07').criteria.join(),
    ).not.toMatch(/Tipo|Cilindrada/);
  });

  it('la marca que se rechaza no se compara', () => {
    const answered = recommend('custom que no sea harley, de 900 para arriba');
    expect(answered.criteria).toContain('Que no sea Harley-Davidson');
  });

  it('preferir dos cilindros a cuatro descarta los de cuatro', () => {
    expect(recommend('mejor bicilindrica que tetra, naked').criteria).toContain(
      'No: Cuatro cilindros',
    );
  });

  it('para un niño no propone ninguna y dice por qué', () => {
    for (const query of [
      'cross para mi hijo de 12 años',
      'cross, chaval de 12 años',
      'moto para un niño',
      'quiero regalarle una moto a mi hija de 11 años',
      'qué moto puede llevar mi hijo de 14 años',
      'trail con asiento bajo para mi hijo de 14 años',
    ]) {
      const { candidates, summary } = recommend(query);
      expect(candidates).toEqual([]);
      expect(summary.join(' ')).toContain('con menos de 15 años no hay carnet');
    }
  });

  it('un niño del que solo se habla no impide proponer', () => {
    for (const query of [
      'tengo un hijo de 8 años y busco una scooter para mí',
      'llevo a mi hijo de 8 años de paquete, naked',
    ])
      expect(recommend(query).candidates).not.toEqual([]);
  });

  it('el niño que va detrás es un pasajero', () => {
    for (const query of [
      'scooter para recoger a mi hijo de 10 años del colegio',
      'trail con sitio para mi hijo de 10 años',
      'touring, mi hijo de 13 años viene conmigo',
      'mi hija de 11 años quiere venir conmigo, trail',
      'moto para mí y para mi hijo de 10 años',
    ])
      expect(recommend(query).criteria).toContain('Llevar pasajero');
  });

  it('si no se sabe si la conduce el niño, propone y avisa', () => {
    for (const query of [
      'tengo un crío de 10 años y busco moto naked',
      'mi hijo de 12 años, trail',
    ]) {
      const { candidates, summary } = recommend(query);
      expect(candidates).not.toEqual([]);
      expect(summary.join(' ')).toContain('la edad del niño');
    }
    expect(
      recommend('trail grande con maletas para los niños').candidates,
    ).not.toEqual([]);
  });

  it('«que tenga 10 años» es la edad de la moto si no se habla de nadie', () => {
    expect(criteriaFor('busco algo que tenga 10 años, naked')).toEqual(
      criteriaFor(`naked del ${YEAR - 10}`),
    );
    expect(criteriaFor('naked que no tenga 10 años')).toEqual(
      criteriaFor(`naked desde ${YEAR - 10}`),
    );
  });

  it('en las naked va encogido: no se le propone una', () => {
    const { criteria } = recommend('mido 1,95 y en las naked voy encogido');
    expect(criteria).toContain('Que no sea naked');
    expect(criteria).not.toContain('Tipo: naked');
  });

  it('con el A1 una moto puede parecer grande, pero no serlo', () => {
    const { criteria, summary } = recommend(
      'con el A1, que parezca una moto grande',
    );
    expect(criteria).toEqual(['Carnet A1']);
    expect(summary.join(' ')).toContain('No he entendido «grande»');
  });

  it('como se escribe en el móvil', () => {
    expectSame('kiero 1 nakd q gaste poko', 'quiero una naked que gaste poco');
    expectSame('naked asta 35 kw', 'naked hasta 35 kw');
    expectSame('que no chupe gasolina', 'que gaste poco');
  });
});

describe('dice de qué años es la moto que usa de medida', () => {
  const query = 'mas ligera que la z900';
  const told = (text: string) => recommend(text).summary.join(' ');

  it('si hay varias generaciones y no se dice el año', () => {
    expect(told(query)).toContain('Mido con la Kawasaki Z900 de 20');
  });

  it('pero no si solo hay una', () => {
    expect(told('mas ligera que la cb650r')).not.toContain('Mido con');
  });
});

it('una versión del mismo tipo tampoco es una alternativa', () => {
  const catalog = [
    like('Yamaha', 'MT-09'),
    like('Yamaha', 'MT-09 SP'),
    ...testBikes,
  ];
  const { candidates } = recommend('alternativas a la mt09', catalog);
  expect(candidates.map(({ bike }) => bike.model)).not.toContain('MT-09 SP');
});

describe('de quien cuenta su caso', () => {
  const criteriaOf = (query: string) => recommend(query).criteria.join(' · ');

  it('no se busca la moto de la que se queja o que descarta', () => {
    for (const query of [
      'la z900 me esta matando la espalda, quiero una trail',
      'la z900 me la vendieron como ligera, quiero una trail',
      'yo con mi z900, ya vale, tengo el A2, quiero una trail',
      'tengo el A2 y la z900 me parece lenta, que me recomendais? una trail',
      'quiero bobber o custom baja, he mirado la z900 y es cara',
    ]) {
      expect(criteriaOf(query)).not.toMatch(/Modelo|Marca/);
      expect(criteriaOf(query)).toMatch(/Tipo: (?:trail|custom)/);
    }
  });

  it('ni la marca de la que se despide', () => {
    for (const query of [
      'somos de yamaha de toda la vida, pero ahora busco una trail de otra marca',
      'me gusta la estetica de las yamaha pero no me fio, busco una trail',
    ])
      expect(criteriaOf(query)).toBe('Que no sea Yamaha · Tipo: trail');
  });

  it('sus años y los de su carnet no son datos de la moto', () => {
    expect(criteriaOf('a los 50 quiero una clasica')).toBe('Tipo: clásica');
    expect(criteriaOf('tengo 15 años de moto, quiero una naked')).toBe(
      'Tipo: naked',
    );
    expect(
      criteriaOf('tengo moto de 50, quiero una trail de 125'),
    ).not.toContain('45');
    expect(
      criteriaOf('el A2 me caduca en junio y paso al A, quiero una naked'),
    ).toBe(criteriaOf('tengo el A, quiero una naked'));
  });

  it('viajar en pareja cuenta aunque se diga al hablar de otra moto', () => {
    expect(
      criteriaOf('voy con mi mujer en una z900, queremos una trail'),
    ).toContain('Llevar pasajero');
  });

  it('decir que no se quiere la cadena no es pedirla', () => {
    expect(
      criteriaOf(
        'una trail con cardan porque estoy hasta el gorro de la cadena',
      ),
    ).toMatch(/Transmisión por cardán.*No: Transmisión por cadena/);
  });
});

describe('la misma palabra no siempre dice lo mismo', () => {
  it('la X que cierra el nombre de una moto no la compara con lo que sigue', () => {
    const catalog = [...testBikes, like('Honda', 'NC750X', { yearTo: 2026 })];
    for (const [query, wanted] of [
      ['nc 750 x de 2024', 'Año 2024'],
      ['nc 750 x por 6000 euros', 'hasta 6000 €'],
      ['nc 750 x desde 2024', 'Desde 2024'],
      ['nc 750 x usada 2024', 'Año 2024'],
      ['nc 750 x entre 2020 y 2024', 'Años: 2020-2024'],
      ['nc 750 x con 58 cv', 'Potencia'],
      ['nc 750 x a2', 'Carnet A2'],
    ] as const) {
      const { criteria } = recommend(query, catalog);
      expect(criteria).toContain('Modelo: «nc 750 x»');
      expect(criteria.join()).toContain(wanted);
    }
    expect(answer('z900 x cb 650 r', catalog).kind).toBe('comparison');
  });

  it('la velocidad y el control de crucero no piden una custom', () => {
    for (const cruise of [
      'con control crucero',
      'con control de velocidad',
      'con crucero adaptativo',
      'a velocidad crucero',
      'a ritmo crucero',
    ])
      expect(criteriaFor(`una trail ${cruise}`)).toEqual(['Tipo: trail']);
    expect(criteriaFor('una crucero')).toEqual(['Tipo: custom']);
    for (const query of [
      'moto para ir a crucero de 120',
      'moto para mantener un crucero de 120 km/h',
      'moto que mantenga 120 de crucero',
    ])
      expect(criteriaFor(query)).toEqual(criteriaFor('moto para autovia'));
  });

  it('los años son de la moto si se nombran justo después', () => {
    for (const query of [
      'z900 que tenga 5 años',
      'yamaha pequeña que tenga 5 años',
      'z900 de 5 años',
      'z900 con 5 años',
      'vengo de una z650 de 9 años y quiero una z900 de 5 años',
      'cambio mi moto por una naked de 5 años',
      'cambio la z650 a una naked de 5 años',
      'no quiero gastar mucho en una naked de 5 años',
      'scooter de 300 que tenga 5 años',
    ])
      expect(criteriaFor(query)).toContain(`Año ${YEAR - 5}`);
    const ninja = [like('Kawasaki', 'Ninja 650', { yearTo: 2026 })];
    expect(recommend('ninja que tenga 5 años', ninja).criteria).toContain(
      `Año ${YEAR - 5}`,
    );
    expect(criteriaFor('z900 que tenga 20 años')).toContain(`Año ${YEAR - 20}`);
    for (const query of [
      'moto para un niño que tenga 8 años',
      'moto para cuando mi hija tenga 14 años',
      'moto para un adolescente que tenga 14 años',
      'moto para lucas que tiene 8 años',
      'moto para una niña de 30 kilos que tiene 8 años',
      'tengo una hija, tiene 12 años, busco moto para ella',
      'tengo una hija que tiene 14 años y quiere una moto',
      'moto de cross para mi hijo pequeño de 8 años',
      'mi primo de 11 años quiere una moto de cross',
      'soy un chico de 14 años y quiero una 50',
      'mi sobrino tiene 9 años y quiero regalarle una moto de cross',
      'mis hijos tienen 9 años y quieren una moto de cross',
    ])
      expect(recommend(query).summary.join()).toContain('menos de 15 años');
  });

  it('la edad de quien va detrás o de quien ya es mayor no cambia lo que se pide', () => {
    for (const query of [
      'mi hijo tiene 6 años y necesito una scooter para llevarle al cole',
      'soy una mujer de 45 años, busco una scooter',
      'una scooter para una chica de 25 años',
      'una scooter para una pareja de 50 años',
    ]) {
      const { criteria } = recommend(query);
      expect(criteria).toContain('Tipo: scooter');
      expect(criteria.join()).not.toContain('Año');
    }
    expect(criteriaFor('naked para mi mujer que tenga 18 años')).toContain(
      'Carnet A2, por la edad',
    );
  });

  it('«mi moto actual» no pide una moto actual', () => {
    expect(criteriaFor('mi moto actual gasta mucho, una naked')).toEqual(
      criteriaFor('mi moto gasta mucho, una naked'),
    );
  });

  it('«5 años o más» pide las de antes, y no las de después', () => {
    for (const query of [
      'z900 que tenga 5 años mínimo',
      'z900 de 5 años o más',
      'naked de 5 años o más',
      'naked con 5 años como mínimo',
    ])
      expect(criteriaFor(query)).toContain(`Hasta ${YEAR - 5}`);
    // Rechazarlas pide las de después, y no solo las que se rechazan.
    expect(criteriaFor('no quiero una moto de 5 años o más')).toEqual([
      `Desde ${YEAR - 5}`,
    ]);
  });

  it('rechazar una moto por su edad no pide las de ese año', () => {
    expect(criteriaFor('no quiero una yamaha que tenga 5 años')).toEqual([
      `Que no sea «yamaha de ${YEAR - 5}»`,
    ]);
    expect(criteriaFor('no quiero una z900 de 5 años')).toEqual([
      `Que no sea «z900 de ${YEAR - 5}»`,
    ]);
    expect(criteriaFor('no me gusta la z900 de 2017 a 2019')).toEqual([
      'Que no sea «z900 de 2017 a 2019»',
    ]);
    expect(criteriaFor('naked que no sea la z900 de 2021')).toEqual([
      'Que no sea «z900 de 2021»',
      'Tipo: naked',
    ]);
  });

  it('un límite de años no se toma por el año exacto', () => {
    const catalog = [like('Honda', 'Trail', { yearTo: 2026 }), ...testBikes];
    for (const query of [
      'trail de menos de 5 años',
      'z900 de 5 años como mucho',
      'z900 que tenga 5 años o menos',
    ])
      expect(recommend(query, catalog).criteria).toContain(`Desde ${YEAR - 5}`);
    expect(
      recommend('tengo una z900 y quiero una honda que tenga 5 años', catalog)
        .criteria,
    ).toContain(`Año ${YEAR - 5}`);
  });

  it('ni los de la moto que ya se tiene ni los de su dueño se buscan', () => {
    for (const [query, simplest] of [
      [
        'tengo una z900, tiene 9 años, quiero una trail',
        'tengo una z900, quiero una trail',
      ],
      ['tengo una moto que tiene 10 años, quiero una naked', 'una naked'],
      ['tengo una naked de 10 años, quiero una trail', 'quiero una trail'],
      ['vengo de una z900 de 10 años, quiero una trail', 'quiero una trail'],
      ['tengo z900 de 8 años, busco una trail', 'busco una trail'],
      ['moto hasta 3000 euros de 40 años', 'moto hasta 3000 euros'],
      ['moto para mujer de 50 cc de 40 años', 'moto para mujer de 50 cc'],
      ['z900 con 3 años de licencia', 'z900'],
      ['moto para mujer de 160 cm de 35 años', 'moto para mujer de 160 cm'],
    ] as const)
      expect(criteriaFor(query)).toEqual(criteriaFor(simplest));
    for (const query of [
      'moto para chico de 170 cm de 16 años',
      'tengo una z900, busco moto para mi pareja, tiene 16 años',
      'z900 con 16 años',
      'una 125 con 16 años',
      'moto para chica de 1,50 que tiene 16 años',
    ])
      expect(criteriaFor(query)).toContain('Carnet A1, por la edad');
  });

  it('1900 es una cilindrada, o un precio si es un scooter', () => {
    expect(criteriaFor('custom de 1900')).toEqual(
      criteriaFor('custom de 1900 cc'),
    );
    expect(criteriaFor('scooter hasta 1900')).toEqual(
      criteriaFor('scooter hasta 1900 euros'),
    );
    for (const query of ['scooter que no pase de 1900', 'scooter, tengo 1900'])
      expect(criteriaFor(query)).toEqual(
        criteriaFor('scooter hasta 1900 euros'),
      );
    expect(criteriaFor('scooter hasta 1900 de cilindrada')).toEqual(
      criteriaFor('scooter hasta 1900 cc'),
    );
    expect(criteriaFor('moto de 1990')).toEqual(['Año 1990']);
    expect(criteriaFor('moto fabricada en 1936')).toEqual(['Año 1936']);
  });
});

it('pide lo mismo dicho de otra forma', () => {
  const same: [string, string][] = [
    ['trail que no sea mas cara de 10000', 'trail de 10000 euros como mucho'],
    ['trail con bastante par', 'trail con mucho par'],
    ['naked de 125 sin carnet nuevo', 'naked de 125'],
    ['tengo carnet nuevo y quiero una naked', 'quiero una naked'],
    ['naked con 5 años de antigüedad máximo', 'naked de 5 años máximo'],
    ['fiable y que no me deje tirado para viajar', 'fiable para viajar'],
    ['para hacer 500 km del tiron', 'para viajar'],
    ['naked, baja y barata', 'naked baja y barata'],
    ['naked de precio minimo 5000 euros', 'naked de mas de 5000 euros'],
    [
      'tengo una z650 y quiero dar un salto, con mas potencia',
      'tengo una z650 y quiero mas potencia',
    ],
    ['algo parecido a una vespa', 'un scooter'],
    ['una naked, puede ser scooter o no', 'una naked'],
    ['clasica, aire', 'clasica refrigerada por aire'],
    [
      'hermana pequeña de la z900',
      'algo como la z900 pero con menos cilindrada',
    ],
    [
      'trail con autonomia, 400 km por lo menos',
      'trail con autonomia de mas de 400 km',
    ],
  ];
  for (const [query, plain] of same)
    expect(recommend(query).criteria, query).toEqual(recommend(plain).criteria);
});

it('no toma «evitar atascos» por un rechazo', () => {
  expect(
    recommend('scooter para evitar atascos').summary.join(' '),
  ).not.toMatch(/«no»|«Ciudad»: compruébalo/);
});

it('dice que «divertida» no se puede medir', () => {
  expect(recommend('naked divertida').summary.join(' ')).toContain('divertida');
});
