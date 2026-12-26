import { describe, expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { answer } from './answer';
import type { Comparison } from './compare';
import type { Recommendation } from './recommend';
import { testBikes } from './testBikes';

function recommend(query: string, catalog = testBikes): Recommendation {
  const result = answer(query, catalog);
  if (result.kind !== 'recommendation')
    throw new Error(`«${query}» se ha entendido como comparativa`);
  return result;
}

function compare(query: string, catalog = testBikes): Comparison {
  const result = answer(query, catalog);
  if (result.kind !== 'comparison')
    throw new Error(`«${query}» no se ha entendido como comparativa`);
  return result;
}

const matching = (query: string) =>
  recommend(query)
    .candidates.filter(({ misses }) => !misses.length)
    .map(({ bike }) => bike.model);

describe('buscar por descripción', () => {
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

  it.each([
    'mido 1,60',
    'mido 160 cm',
    'mido 1m60',
    'mido 1 metro 60',
    'mido metro sesenta',
    'estatura 160',
  ])('entiende la estatura escrita como «%s»', (query) => {
    expect(recommend(query).criteria).toContain(
      'Estatura de 1,60 m: asiento hasta 780 mm',
    );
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
    ['entre 600 y 700 cc', 'Cilindrada: de 600 a 700 cc'],
    ['de 700 a 600cc', 'Cilindrada: de 600 a 700 cc'],
    ['menos de 125 cc', 'Cilindrada: hasta 125 cc'],
    ['125 cc o menos', 'Cilindrada: hasta 125 cc'],
    ['al menos 1.000 c.c.', 'Cilindrada: desde 1000 cc'],
    ['una moto de 600', 'Cilindrada: de 540 a 660 cc'],
    ['mas de 100 caballos', 'Potencia: desde 100 CV'],
    ['maximo 35 kW', 'Potencia: hasta 35 kW'],
    ['menos de 200 kilos', 'Peso en orden de marcha: hasta 200 kg'],
    ['que no pese mas de 180 kg', 'Peso en orden de marcha: hasta 180 kg'],
    ['que no gaste mas de 4', 'Consumo: hasta 4 l/100 km'],
    [
      'que no me cueste mas de 5000 euros',
      'Precio de tarifa en Países Bajos: hasta 5000 €',
    ],
    [
      'menos de 2,5 mil euros',
      'Precio de tarifa en Países Bajos: hasta 2500 €',
    ],
    ['que gaste menos de 4', 'Consumo: hasta 4 l/100 km'],
    ['consumo de 3,5 litros a los 100', 'Consumo: hasta 3,5 l/100 km'],
    ['deposito de 20 litros', 'Depósito: desde 20 l'],
    ['asiento a 80 cm', 'Altura del asiento: hasta 80 cm'],
    ['presupuesto de 6000', 'Precio de tarifa en Países Bajos: hasta 6000 €'],
    ['moto por 7000', 'Precio de tarifa en Países Bajos: hasta 7000 €'],
    ['que no gaste mas de 5 litros', 'Consumo: hasta 5 l/100 km'],
    ['no menos de 600cc', 'Cilindrada: desde 600 cc'],
    ['1000 o mas', 'Cilindrada: desde 1000 cc'],
    ['650cc o superior', 'Cilindrada: desde 650 cc'],
    [
      'no quiero gastarme mas de 6000',
      'Precio de tarifa en Países Bajos: hasta 6000 €',
    ],
    ['por 2,5k', 'Precio de tarifa en Países Bajos: hasta 2500 €'],
    ['mas de 600 cc y menos de 900 cc', 'Cilindrada: de 600 a 900 cc'],
    ['minimo 100 cv y maximo 150 cv', 'Potencia: de 100 a 150 CV'],
    [
      'peso 80 kg y que sea de menos de 200 kg',
      'Peso en orden de marcha: hasta 200 kg',
    ],
    [
      'de 5 a 7 mil euros',
      'Precio de tarifa en Países Bajos: de 5000 a 7000 €',
    ],
    ['por menos de 200 kg', 'Peso en orden de marcha: hasta 200 kg'],
    ['mas de 20 litros de deposito', 'Depósito: desde 20 l'],
    ['no supere los 80 cm de asiento', 'Altura del asiento: hasta 80 cm'],
    ['mas de 300 km de autonomia', 'Autonomía estimada: desde 300 km'],
    ['autonomia de 400 km', 'Autonomía estimada: desde 400 km'],
    ['potencia maxima 48 cv', 'Potencia: hasta 48 CV'],
    ['125 o 250', 'Cilindrada: de 113 a 275 cc'],
    ['que pese menos de 200', 'Peso en orden de marcha: hasta 200 kg'],
    ['altura de asiento 780', 'Altura del asiento: hasta 780 mm'],
    ['que llegue a 120', 'Velocidad máxima: desde 120 km/h'],
    ['moto del 98', 'Año 1998'],
    ['moto de 2008 en adelante', 'Desde 2008'],
    ['de 2010 a 2015', 'Años: 2010-2015'],
    ['antes de 2000', 'Hasta 1999'],
    ['posterior a 2015', 'Desde 2016'],
    ['hasta 2010', 'Hasta 2010'],
    ['a partir de 2020', 'Desde 2020'],
    ['del año 2015', 'Año 2015'],
    ['de los años 90', 'Años: 1990-1999'],
    ['de los años 2000', 'Años: 2000-2009'],
    ['de 2015 o 2016', 'Años: 2015-2016'],
    ['posterior a 2010 y anterior a 2015', 'Años: 2011-2014'],
    ['de 1000 a 3000', 'Precio de tarifa en Países Bajos: de 1000 a 3000 €'],
    ['que haga 400 km sin repostar', 'Autonomía estimada: desde 400 km'],
    ['busco moto, por favor de 125', 'Cilindrada: de 113 a 138 cc'],
    ['mas de 125 caballos', 'Potencia: desde 125 CV'],
    ['que ande a 140', 'Velocidad máxima: desde 140 km/h'],
  ])('«%s» se entiende como «%s»', (query, criterion) => {
    expect(recommend(query).criteria).toEqual([criterion]);
  });

  it.each([
    ['permiso b', 'YZF-R125', 'YZF-R1'],
    ['carnet a1', 'SH125AD', 'CB500F'],
    ['ciclomotor', 'Primavera 50', 'SH125AD'],
    ['con abs', 'CB650R', 'V-Strom 650'],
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
    ['ciudad', 'Primavera 50'],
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

  it.each([
    [
      'minimo 100cv maximo 200 kg',
      ['Potencia: desde 100 CV', 'Peso en orden de marcha: hasta 200 kg'],
    ],
    [
      'una 125 y 15 cv',
      ['Potencia: de 14 a 17 CV', 'Cilindrada: de 113 a 138 cc'],
    ],
    [
      'a2, 2020 y 5000 euros',
      [
        'Precio de tarifa en Países Bajos: hasta 5000 €',
        'Carnet A2',
        'Potencia propia del A2',
        'Año 2020',
      ],
    ],
    [
      'que gaste poco y sea de 125',
      ['Consumo bajo', 'Cilindrada: de 113 a 138 cc'],
    ],
    ['soy de 1,70 y 75kg', ['Estatura de 1,70 m: asiento hasta 830 mm']],
    [
      'asiento bajo porque mido 165 cm',
      ['Estatura de 1,65 m: asiento hasta 805 mm', 'Peso contenido'],
    ],
    ['que no pese mucho de 500', ['Ligera', 'Cilindrada: de 450 a 550 cc']],
    ['que gaste poco scooter', ['Tipo: scooter', 'Consumo bajo']],
    [
      'que gaste poco y mido 1,60',
      [
        'Consumo bajo',
        'Estatura de 1,60 m: asiento hasta 780 mm',
        'Peso contenido',
      ],
    ],
    [
      'presupuesto para una scooter 3000',
      ['Precio de tarifa en Países Bajos: hasta 3000 €', 'Tipo: scooter'],
    ],
    [
      'asiento bajo naked 125',
      [
        'Tipo: naked',
        'Asiento bajo',
        'Peso contenido',
        'Cilindrada: de 113 a 138 cc',
      ],
    ],
    [
      'moto de 2018 hasta 5000 euros',
      ['Precio de tarifa en Países Bajos: hasta 5000 €', 'Año 2018'],
    ],
    [
      'con mucha autonomia que llegue a 220 km/h',
      ['Velocidad máxima: desde 220 km/h', 'Mucha autonomía'],
    ],
    [
      'no quiero scooter por menos de 3000 euros',
      ['Precio de tarifa en Países Bajos: hasta 3000 €', 'Que no sea scooter'],
    ],
    [
      'moto con la que llegue al suelo de 500',
      ['Asiento bajo', 'Peso contenido', 'Cilindrada: de 450 a 550 cc'],
    ],
    ...['125 de menos de 3000', 'moto de 125 y 3 mil euros'].map(
      (query): [string, string[]] => [
        query,
        [
          'Precio de tarifa en Países Bajos: hasta 3000 €',
          'Cilindrada: de 113 a 138 cc',
        ],
      ],
    ),
  ])('no mezcla los datos de «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it.each([
    ['no quiero cardan', 'No: Transmisión por cardán'],
    ['que no sea de 4 cilindros', 'No: Cuatro cilindros'],
    ['no electrica', 'No: Eléctrica'],
    ['odio las scooter', 'Que no sea scooter'],
    ['que no sea bmw', 'Que no sea BMW'],
    ['no quiero scooter ni custom', 'Que no sea custom ni scooter'],
    ['no me gustan las custom y las scooter', 'Que no sea custom ni scooter'],
    ['no quiero honda, yamaha ni bmw', 'Que no sea Honda ni Yamaha ni BMW'],
    ['no quiero una 125', 'No: Cilindrada: 125 cc'],
    ['que no corra mucho', 'Potencia tranquila'],
    ['no tengo experiencia busco scooter', 'Tipo: scooter'],
    ['no tengo el a2, tengo el b', 'Carnet de coche con más de 3 años'],
  ])('entiende la negación de «%s»', (query, criterion) => {
    expect(recommend(query).criteria).toEqual([criterion]);
  });

  it.each([
    'no es para ciudad',
    'no soy muy alto',
    'tengo 50 años y vuelvo a las motos',
    'hago 50 km diarios',
    'de 0 a 100 en 3 segundos',
    'con arranque electrico',
  ])('no convierte «%s» en un requisito', (query) => {
    expect(recommend(query).criteria).toEqual([]);
  });

  it('no busca la moto que el usuario ya tiene', () => {
    expect(
      recommend('vendo mi mt07 y busco una trail').candidates.map(
        ({ bike }) => bike.category,
      ),
    ).toEqual(['adventure', 'adventure', 'adventure']);
  });

  it('la moto que ya se tiene no se lleva por delante la frase siguiente', () => {
    expect(recommend('Tengo una CB500F. Necesito una trail').criteria).toEqual([
      'Tipo: trail',
    ]);
    expect(recommend('tengo una vespa necesito una naked').criteria).toEqual([
      'Tipo: naked',
    ]);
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

  it('busca en varias marcas a la vez', () => {
    const brands = recommend('honda o yamaha').candidates.map(
      ({ bike }) => bike.brand,
    );
    expect(new Set(brands)).toEqual(new Set(['Honda', 'Yamaha']));
  });

  it('no ofrece otro tipo de moto en lugar del pedido', () => {
    expect(recommend('moto de trial')).toMatchObject({
      candidates: [],
      summary: [expect.stringContaining('ninguna moto de esa marca')],
    });
  });

  it('no confunde el peso del conductor con el de la moto', () => {
    expect(recommend('peso 90 kg y quiero una naked').criteria).toEqual([
      'Tipo: naked',
    ]);
  });

  it('respeta los tipos excluidos', () => {
    const models = matching('para el carnet a2 que no sea custom ni scooter');
    expect(models).toContain('CB500F');
    expect(models).not.toContain('CMX500 Rebel');
    expect(models).not.toContain('SH125AD');
  });

  it('con el A2 ofrece como alternativa las que se pueden limitar', () => {
    const { candidates } = recommend('naked a2');
    const mt07 = candidates.find(({ bike }) => bike.model === 'MT-07');
    expect(mt07?.misses).toEqual(['No cumple: Carnet A2']);
    expect(mt07?.facts.join()).toContain('se podría limitar a A2');
  });

  it('acota a la marca, también si solo se escribe parte del nombre', () => {
    expect(recommend('harley para viajar').candidates).toHaveLength(1);
    expect(matching('honda 500')).toEqual(['CB500F', 'CMX500 Rebel']);
  });

  it('distingue las eléctricas y no las ofrece a quien las rechaza', () => {
    expect(matching('scooter electrica')).toEqual(['CE 04']);
    const models = recommend('scooter no electrica').candidates.map(
      ({ bike }) => bike.model,
    );
    expect(models).not.toContain('CE 04');
  });

  it('cuando nada cumple, lo dice y ordena por cercanía', () => {
    const { total, candidates, summary } = recommend(
      'trail de menos de 210 kg',
    );
    expect(total).toBe(0);
    expect(summary[0]).toContain('Ninguna moto cumple todo');
    expect(candidates[0]?.bike.model).toBe('V-Strom 650');
  });

  it('avisa de los datos que faltan en vez de inventarlos', () => {
    const { candidates } = recommend('naked de menos de 5000 euros');
    const mt07 = candidates.find(({ bike }) => bike.model === 'MT-07');
    expect(mt07?.misses).toEqual([
      'Sin dato: Precio de tarifa en Países Bajos: hasta 5000 €',
    ]);
    expect(recommend('moto barata').summary.join(' ')).toContain(
      'Me faltan datos para valorar «Precio bajo»',
    );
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
        `en 3 de 3 (por ${basis}): ahí el orden es solo orientativo`,
      );
      expect(candidates[0]?.facts.join(' ')).not.toMatch(/asiento|l\/100/);
    },
  );

  it('con el A2 pone delante las que lo aprovechan, no las de 125', () => {
    expect(recommend('moto para el a2').candidates[0]?.bike.model).toBe(
      'CB500F',
    );
  });

  it('dice lo que no ha entendido', () => {
    expect(recommend('naked amarilla').summary.at(-1)).toBe(
      'No he entendido «amarilla».',
    );
    expect(recommend('quiero una naked, gracias').summary.join()).not.toContain(
      'No he entendido',
    );
    expect(
      recommend('alguna marca que llegue a 200 km/h').summary.join(),
    ).not.toContain('No he entendido');
  });

  it('«la más potente» ordena por la cifra, no por popularidad', () => {
    const { candidates } = recommend('cual es la naked mas potente');
    const powers = candidates.flatMap(({ bike }) => bike.specs.powerKw ?? []);
    expect(powers).toEqual([...powers].sort((a, b) => b - a));
    expect(recommend('la moto mas ligera').candidates[0]?.bike.model).toBe(
      'Primavera 50',
    );
    // La GSX-R 1000 tiene 1 kW más, pero la R1 está más matriculada.
    expect(recommend('la mas potente de todas').candidates[0]?.bike.model).toBe(
      'GSX-R 1000',
    );
    // La marca va entre "la" y "más": no puede perderse sin decirlo.
    expect(recommend('la honda mas potente').candidates[0]?.bike.model).toBe(
      'CRF1100L Africa Twin',
    );
  });

  it('«limitable» son las que se pueden limitar, no las que ya son de A2', () => {
    expect(matching('naked limitable a a2')).toEqual(['MT-07', 'CB650R']);
  });

  it('una de más de 600 incluye las de 599 y una de más de 125 excluye las de 125', () => {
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
    expect(models('mas de 600 cc')).toEqual(['CC599']);
    expect(models('mas de 125 cc')).toEqual(['CC599']);
  });

  it('dice lo que el catálogo no puede responder', () => {
    expect(recommend('naked fiable').summary.join(' ')).toContain(
      'No puedo tener en cuenta la fiabilidad',
    );
    expect(recommend('una moto cómoda')).toMatchObject({
      candidates: [],
      summary: [expect.stringContaining('la comodidad')],
    });
  });

  it.each(['hola que tal', '¿?', ''])(
    'no inventa resultados para «%s»',
    (query) => {
      expect(recommend(query)).toMatchObject({ total: 0, candidates: [] });
    },
  );

  it('si ninguna ficha trae el dato, lo dice una vez y no en cada moto', () => {
    const catalog = testBikes.map(({ specs: { abs, ...specs }, ...bike }) => ({
      ...bike,
      specs,
    }));
    const { candidates, summary } = recommend('naked con abs', catalog);
    expect(candidates.length).toBeGreaterThan(1);
    expect(candidates.flatMap(({ misses }) => misses)).toEqual([]);
    expect(summary.join(' ')).toContain(
      'No puedo tener en cuenta «Con ABS»: el catálogo no lo recoge.',
    );
  });

  it('no falla con un catálogo vacío', () => {
    expect(recommend('naked', []).summary).toEqual([
      'No hay en el catálogo ninguna moto de esa marca o de ese tipo.',
    ]);
  });

  it('muestra una sola generación de cada modelo', () => {
    const models = recommend('naked de 900 cc').candidates.map(
      ({ bike }) => bike.model,
    );
    expect(models.filter((model) => model === 'Z900')).toHaveLength(1);
  });
});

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

  it('pone el nombre exacto antes que sus variantes y muestra las generaciones', () => {
    expect(matching('z900')).toEqual(['Z900', 'Z900', 'Z900 RS']);
  });

  it('un número redondo es una cilindrada aunque exista un modelo que se llame así', () => {
    const [bike] = testBikes as [IndexedBike];
    const catalog = [...testBikes, { ...bike, id: '@125', model: '@125' }];
    expect(recommend('scooter 125', catalog).criteria).toContain(
      'Cilindrada: de 113 a 138 cc',
    );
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

  it('no parte los números: z90 no es la z900', () => {
    expect(matching('z90')).toEqual([]);
  });
});

describe('comparar', () => {
  const models = (query: string) => compare(query).bikes.map((b) => b.model);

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
    expect(models(query)).toEqual(['Z900', 'CB650R']);
  });

  it.each([
    'naked o trail',
    'naked vs trail',
    'proteccion contra el viento para viajar',
    'comparto la moto con mi mujer, una vstrom',
  ])('«%s» no es una comparativa de modelos', (query) => {
    expect(answer(query, testBikes).kind).toBe('recommendation');
  });

  it.each([
    ['tiger 900 vs z900', 'tiger 900'],
    ['gsxr 750 vs z900', 'gsxr 750'],
    ['z900r vs cb650r', 'z900r'],
    ['kawasaki z90 vs cb650r', 'kawasaki z90'],
    ['yamaha mt-09 vs z900', 'yamaha mt-09'],
  ])('en «%s» no cambia la moto que falta por otra parecida', (query, name) => {
    const { bikes, summary } = compare(query);
    expect(bikes).toHaveLength(1);
    expect(summary.join(' ')).toContain(`«${name}»`);
  });

  it('elige por la cifra que acompaña al nombre', () => {
    expect(models('duke 390 vs monster 821')).toEqual([
      '390 Duke',
      'Monster 821',
    ]);
    expect(models('la 916 vs harley 883')).toEqual(['916', 'Sportster 883']);
  });

  it('avisa si el nombre vale para varios modelos', () => {
    expect(compare('r1250 vs z900').summary.join(' ')).toContain(
      'Hay varios modelos con ese nombre: uso la BMW R 1250 GS',
    );
  });

  it('avisa si no tiene la generación del año pedido', () => {
    expect(compare('z900 2010 vs cb650r').summary.join(' ')).toContain(
      'No tengo la Kawasaki Z900 de 2010: uso la de 2025-2026.',
    );
  });

  it('dice cuál encaja mejor con lo que además se pide', () => {
    const { summary } = compare('z900 vs cb500f para el a2');
    expect(summary.join(' ')).toContain('encaja mejor la Honda CB500F');
    expect(summary.join(' ')).toContain('Kawasaki Z900: No cumple: Carnet A2');
    expect(
      compare('cb650r vs z900 la mas potente').summary.join(' '),
    ).toContain('encaja mejor la Kawasaki Z900');
  });

  it('no cambia de marca sin avisar', () => {
    expect(compare('honda monster vs z900').summary.join(' ')).toContain(
      '«honda monster»',
    );
  });

  it('explica por qué no puede comparar', () => {
    expect(compare('z900 vs z900').summary.join(' ')).toContain(
      'Has escrito la misma moto más de una vez',
    );
    expect(compare('harley vs honda').summary.join(' ')).toContain(
      'necesito el modelo, además de la marca',
    );
  });

  it('usa la generación más reciente salvo que se cite el año', () => {
    expect(compare('z900 vs cb650r').bikes[0]?.yearFrom).toBe(2025);
    expect(compare('z900 2018 vs cb650r').bikes[0]?.yearFrom).toBe(2017);
    expect(compare('z900 del 2018 vs mt07').bikes[0]?.yearFrom).toBe(2017);
  });

  it('compara cuatro como mucho y avisa', () => {
    const { bikes, summary } = compare(
      'z900 vs cb650r vs mt07 vs r1250gs vs vstrom',
    );
    expect(bikes).toHaveLength(4);
    expect(summary.join(' ')).toContain('Solo comparo 4 motos a la vez');
  });

  it('dice qué moto no encuentra', () => {
    const { bikes, summary } = compare('z900 vs sv650');
    expect(bikes).toHaveLength(1);
    expect(summary.join(' ')).toContain('No encuentro en el catálogo: «sv650»');
    expect(compare('foo vs bar').bikes).toEqual([]);
  });

  it('resume las diferencias con los datos del catálogo', () => {
    const summary = compare('z900 2018 vs cb650r').summary.join(' ');
    expect(summary).toContain(
      'La Z900 es la más potente, con 125 CV, frente a 95 CV de la CB650R.',
    );
    expect(summary).toContain('la CB650R si buscas menos peso');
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

  it('con tres motos no repite en el resumen las cifras de la tabla', () => {
    const summary = compare('z900 2018 vs cb650r vs mt07').summary.join(' ');
    expect(summary).toContain('La Z900 es la más potente, con 125 CV.');
    expect(summary).not.toContain('frente a');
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

  it('no declara ganadora por una diferencia mínima', () => {
    const { rows, summary } = compare('z900 2018 vs z900 2025');
    expect(rows.find(({ label }) => label === 'Potencia')?.best).toEqual([]);
    expect(summary.join(' ')).toContain('En potencia están a la par');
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

  it('con tres motos, dos pueden empatar por delante de la tercera', () => {
    const { rows } = compare('r1 vs gsxr1000 vs z900');
    expect(rows.find(({ label }) => label === 'Potencia')?.best).toEqual([
      0, 1,
    ]);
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
    const { rows } = compare('cb500f vs mt07');
    expect(rows.find(({ label }) => label === 'Autonomía estimada')).toEqual({
      label: 'Autonomía estimada',
      values: ['489 km', '326 km'],
      best: [0],
    });
  });
});

describe('con un catálogo como el real', () => {
  const like = (brand: string, model: string, data: Partial<IndexedBike>) => ({
    ...(testBikes[0] as IndexedBike),
    id: `${brand}-${model}-${data.yearTo}`,
    brand,
    model,
    ...data,
  });
  const names = (query: string, catalog: IndexedBike[]) => {
    const result = answer(query, catalog);
    const bikes =
      result.kind === 'comparison'
        ? result.bikes
        : result.candidates.map(({ bike }) => bike);
    return bikes.map(({ model }) => model);
  };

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
    expect(names('moto para mujer bajita', catalog)[0]).toBe('Vision');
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
    expect(names('honda', catalog)[0]).toBe('CBR500R');
    // Quien pide una época no quiere que se penalice por antigua.
    expect(names('honda de los 90', catalog)[0]).toBe('CBR600F');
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
    expect(names('multistrada', catalog)[0]).toBe('Multistrada V4');
    const { bikes, summary } = compare('multistrada vs cb500', catalog);
    expect(bikes.map(({ model, yearTo }) => [model, yearTo])).toEqual([
      ['Multistrada V4', 2026],
      ['CB500', 1997],
    ]);
    // Se ha elegido una entre varias: hay que decirlo.
    expect(summary.join(' ')).toContain('uso la Ducati Multistrada V4.');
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
    expect(names('hornet vs z900', catalog)[0]).toBe('CB750 Hornet');
    expect(names('hornet 2005 vs z900', catalog)[0]).toBe('CB600F Hornet');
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
    expect(names('rieju nuuk vs z900', catalog)[0]).toBe('Nuuk');
    expect(recommend('naked vs trail', catalog).total).toBeGreaterThan(1);
  });

  it('entiende la refrigeración', () => {
    const catalog = (['air', 'liquid'] as const).map((cooling) =>
      like('Honda', cooling, { specs: { cooling } }),
    );
    expect(names('refrigerada por aire', catalog)[0]).toBe('air');
    expect(names('refrigeracion liquida', catalog)[0]).toBe('liquid');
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

  it('una XCA no es una XC con ABS', () => {
    const catalog = [
      like('Triumph', 'Tiger 800 XC', { yearTo: 2017, registrations: 748 }),
      like('Triumph', 'Tiger 800 XCA', { yearTo: 2021, registrations: 499 }),
      ...testBikes,
    ];
    expect(names('triumph tiger 800 xc vs z900', catalog)[0]).toBe(
      'Tiger 800 XC',
    );
  });

  it('si el modelo existe pero no es de ese tipo, lo dice en vez de negar que exista', () => {
    const { candidates } = recommend('honda cb650r enduro');
    expect(candidates).toMatchObject([
      { bike: { model: 'CB650R' }, misses: ['No cumple: Tipo: enduro'] },
    ]);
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

  it('«r125» es la YZF-R125 y no la de otra marca que se vende menos', () => {
    const catalog = [
      ...testBikes,
      like('Voge', 'R125', { yearTo: 2026, registrations: 600 }),
    ];
    expect(names('r125 vs z900', catalog)[0]).toBe('YZF-R125');
  });

  it('encuentra las Vespa aunque la marca de la ficha sea Piaggio', () => {
    const catalog = [
      like('Vespa', 'PX 200', { yearTo: 2002, registrations: 122 }),
      like('Piaggio', 'Vespa GTS 300', { yearTo: 2026, registrations: 592 }),
      like('Piaggio', 'Liberty 125', { yearTo: 2026, registrations: 40000 }),
      like('Kawasaki', 'Z900', {}),
    ];
    expect(names('vespa', catalog)).toEqual(['Vespa GTS 300', 'PX 200']);
    expect(names('vespa gts 300 vs z900', catalog)[0]).toBe('Vespa GTS 300');
    expect(names('no quiero vespa', catalog)).not.toContain('Vespa GTS 300');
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

  it.each([
    ['gs', 'R 1250 GS'],
    ['la gs', 'R 1250 GS'],
    ['scoopy', 'SH125AD'],
    ['honda scoopy 125', 'SH125AD'],
    ['husky', 'TE 300'],
  ])('entiende el apodo «%s»', (query, model) => {
    expect(names(query, testBikes)).toEqual([model]);
  });

  it.each([
    ['mi hijo de 16 anos', ['Carnet A1, por la edad']],
    ['maxitrail', ['Cilindrada: desde 900 cc', 'Tipo: trail']],
    ['scooter grande', ['Cilindrada: desde 250 cc', 'Tipo: scooter']],
    ['maxiscooter de 500', ['Tipo: scooter', 'Cilindrada: de 450 a 550 cc']],
    ['no quiero maxiscooter', ['Que no sea scooter']],
    ['con marchas', ['Que no sea scooter']],
    ['cambio automatico de marchas', []],
    ['para dos', ['Llevar pasajero']],
    ['limitable a2', ['Limitable a A2']],
    ['limitable para el carnet a2', ['Limitable a A2']],
    ['de los 80', ['Años: 1980-1989']],
    ['80% campo', ['Campo']],
    ['naked retro', ['Tipo: clásica']],
    ['naked o retro', ['Tipo: clásica o naked']],
    ['esquter', ['Tipo: scooter']],
    ['nakes', ['Tipo: naked']],
    ['moto de aventura', ['Tipo: trail']],
    ['moto para el centro', ['Ciudad', 'Ágil entre el tráfico']],
    ['custom bajita', ['Tipo: custom', 'Asiento bajo', 'Peso contenido']],
  ])('«%s» se entiende como %j', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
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
    expect(names('moto para tandas', catalog)[0]).toBe('YZF-R1');
  });
});
