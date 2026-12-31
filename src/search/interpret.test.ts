import { describe, expect, it } from 'vitest';
import { recommend } from './testSearch';

const PRICE = 'Precio de tarifa en Países Bajos';

describe('lo que se entiende de una descripción', () => {
  it.each([
    ['entre 600 y 700 cc', 'Cilindrada: de 600 a 700 cc'],
    ['de 700 a 600cc', 'Cilindrada: de 600 a 700 cc'],
    ['menos de 125 cc', 'Cilindrada: menos de 125 cc'],
    ['125 cc o menos', 'Cilindrada: hasta 125 cc'],
    ['al menos 1.000 c.c.', 'Cilindrada: desde 1000 cc'],
    ['una moto de 600', 'Cilindrada: de 540 a 660 cc'],
    ['mas de 100 caballos', 'Potencia: más de 100 CV'],
    ['maximo 35 kW', 'Potencia: hasta 35 kW'],
    ['menos de 200 kilos', 'Peso en orden de marcha: menos de 200 kg'],
    ['que no pese mas de 180 kg', 'Peso en orden de marcha: hasta 180 kg'],
    ['que no gaste mas de 4', 'Consumo: hasta 4 l/100 km'],
    [
      'que no me cueste mas de 5000 euros',
      'Precio de tarifa en Países Bajos: hasta 5000 €',
    ],
    [
      'menos de 2,5 mil euros',
      'Precio de tarifa en Países Bajos: menos de 2500 €',
    ],
    ['que gaste menos de 4', 'Consumo: menos de 4 l/100 km'],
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
      'Peso en orden de marcha: menos de 200 kg',
    ],
    [
      'de 5 a 7 mil euros',
      'Precio de tarifa en Países Bajos: de 5000 a 7000 €',
    ],
    ['por menos de 200 kg', 'Peso en orden de marcha: menos de 200 kg'],
    ['mas de 20 litros de deposito', 'Depósito: más de 20 l'],
    ['no supere los 80 cm de asiento', 'Altura del asiento: hasta 80 cm'],
    ['mas de 300 km de autonomia', 'Autonomía: más de 300 km'],
    ['autonomia de 400 km', 'Autonomía: desde 400 km'],
    ['potencia maxima 48 cv', 'Potencia: hasta 48 CV'],
    ['125 o 250', 'Cilindrada: de 113 a 275 cc'],
    ['que pese menos de 200', 'Peso en orden de marcha: menos de 200 kg'],
    ['altura de asiento 780', 'Altura del asiento: hasta 780 mm'],
    ['que llegue a 120', 'Velocidad máxima: desde 120 km/h'],
    ['moto del 98', 'Año 1998'],
    ['moto de 2008 en adelante', 'Desde 2008'],
    ['de 2010 a 2015', 'Años: 2010–2015'],
    ['antes de 2000', 'Hasta 1999'],
    ['posterior a 2015', 'Desde 2016'],
    ['hasta 2010', 'Hasta 2010'],
    ['a partir de 2020', 'Desde 2020'],
    ['del año 2015', 'Año 2015'],
    ['de los años 90', 'Años: 1990–1999'],
    ['de los años 2000', 'Años: 2000–2009'],
    ['de 2015 o 2016', 'Años: 2015–2016'],
    ['posterior a 2010 y anterior a 2015', 'Años: 2011–2014'],
    ['de 1000 a 3000', 'Precio de tarifa en Países Bajos: de 1000 a 3000 €'],
    ['que haga 400 km sin repostar', 'Autonomía: desde 400 km'],
    ['busco moto, por favor de 125', 'Cilindrada: de 113 a 138 cc'],
    ['mas de 125 caballos', 'Potencia: más de 125 CV'],
    [
      'presupuesto de 5 000 €',
      'Precio de tarifa en Países Bajos: hasta 5000 €',
    ],
    ['moto de 1 000 cc', 'Cilindrada: de 900 a 1100 cc'],
    ['que pese 120 kg', 'Peso en orden de marcha: hasta 120 kg'],
    ['de 2020 o mas nueva', 'Desde 2020'],
    ['tengo una moto de 125 y quiero una naked', 'Tipo: naked'],
    ['cambio de una vespa a una naked', 'Tipo: naked'],
    ['no quiero gastar mucho en gasolina', 'Consumo bajo'],
    ['no quiero que pese mucho', 'Ligera'],
    ['que ande a 140', 'Velocidad máxima: desde 140 km/h'],
  ])('«%s» se entiende como «%s»', (query, criterion) => {
    expect(recommend(query).criteria).toEqual([criterion]);
  });

  it.each([
    ['mi hijo de 16 anos', ['Carnet A1, por la edad']],
    ['estilo clasico', ['Tipo: clásica']],
    ['maxitrail', ['Tipo: trail', 'Cilindrada: desde 900 cc']],
    ['scooter grande', ['Tipo: scooter', 'Cilindrada: desde 250 cc']],
    ['maxiscooter de 500', ['Tipo: scooter', 'Cilindrada: de 450 a 550 cc']],
    ['no quiero maxiscooter', ['Que no sea scooter']],
    ['con marchas', ['Con marchas: que no sea scooter']],
    [
      'cambio automatico de marchas',
      ['Automática (solo consta en los scooters)'],
    ],
    ['para dos', ['Llevar pasajero']],
    ['moto de reparto', ['Ciudad', 'Ágil entre el tráfico']],
    ['ir y volver del trabajo', ['Ciudad', 'Ágil entre el tráfico']],
    ['naked que corra', ['Tipo: naked', 'Potente']],
    ['limitable a2', ['Limitable a A2']],
    ['limitable para el carnet a2', ['Limitable a A2']],
    ['de los 80', ['Años: 1980–1989']],
    ['80% campo', ['Campo']],
    ['naked retro', ['Tipo: clásica']],
    ['naked o retro', ['Tipo: clásica o naked']],
    ['esquter', ['Tipo: scooter']],
    ['nakes', ['Tipo: naked']],
    ['moto de aventura', ['Tipo: trail']],
    ['moto para el centro', ['Ciudad', 'Ágil entre el tráfico']],
    ['poco peso naked', ['Tipo: naked', 'Ligera']],
    ['sin gastar mucho una naked', ['Tipo: naked', 'Consumo bajo']],
    [
      'sin experiencia naked',
      ['Tipo: naked', 'Potencia fácil de llevar', 'Peso contenido'],
    ],
    ['soy nuevo en esto', ['Potencia fácil de llevar', 'Peso contenido']],
    [
      'no quiero una 125 ni una 250',
      ['No: Cilindrada: 125 cc', 'No: Cilindrada: 250 cc'],
    ],
    ['honda no, yamaha si', ['Marca: Yamaha', 'Que no sea Honda']],
    ['custom bajita', ['Tipo: custom', 'Asiento bajo', 'Peso contenido']],
  ])('«%s» se entiende como %j', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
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
      [
        'Precio de tarifa en Países Bajos: menos de 3000 €',
        'Que no sea scooter',
      ],
    ],
    [
      'moto con la que llegue al suelo de 500',
      ['Asiento bajo', 'Peso contenido', 'Cilindrada: de 450 a 550 cc'],
    ],
    [
      '125 de menos de 3000',
      [
        'Precio de tarifa en Países Bajos: menos de 3000 €',
        'Cilindrada: de 113 a 138 cc',
      ],
    ],
    [
      'moto de 125 y 3 mil euros',
      [
        'Precio de tarifa en Países Bajos: hasta 3000 €',
        'Cilindrada: de 113 a 138 cc',
      ],
    ],
  ])('no mezcla los datos de «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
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

  it.each([
    [
      'ni yamaha ni honda, naked de 600',
      ['Que no sea Honda ni Yamaha', 'Tipo: naked'],
    ],
    [
      'no quiero scooter ni custom, trail',
      ['Tipo: trail', 'Que no sea custom ni scooter'],
    ],
  ])('lo que va tras la lista de rechazos se pide: «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(expect.arrayContaining(criteria));
  });

  it('no confunde el peso del conductor con el de la moto', () => {
    expect(recommend('peso 90 kg y quiero una naked').criteria).toEqual([
      'Tipo: naked',
    ]);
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
    ['ninguna deportiva', 'Que no sea deportiva'],
    ['scooter no', 'Que no sea scooter'],
    ['que no corra mucho', 'Potencia tranquila'],
    ['no tengo el a2, tengo el b', 'Carnet de coche con más de 3 años'],
  ])('entiende la negación de «%s»', (query, criterion) => {
    expect(recommend(query).criteria).toEqual([criterion]);
  });

  it.each([
    'no es para ciudad',
    'tengo 50 años y vuelvo a las motos',
    'hago 50 km diarios',
    'de 0 a 100 en 3 segundos',
    '0 a 100 en 3 segundos',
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

  // Dos expresiones tardaban el doble con cada repetición, y la página se quedaba bloqueada.
  it.each([
    ['puntos seguidos', `que corra ${'.'.repeat(190)}`],
    ['palabras repetidas', `nada${' moto otra'.repeat(19)}`],
  ])('responde enseguida con %s', (_, query) => {
    const start = performance.now();
    recommend(query);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('lo que pasa de 200 caracteres no cuenta', () => {
    expect(recommend(`${'moto '.repeat(39)}naked`).criteria).toEqual([
      'Tipo: naked',
    ]);
    expect(recommend(`${'moto '.repeat(40)}naked`).criteria).toEqual([]);
  });

  it.each([
    ['no se que scooter comprar para ciudad', ['Tipo: scooter', 'Ciudad']],
    ['sin duda una naked', ['Tipo: naked']],
    ['no tengo claro que naked comprar', ['Tipo: naked']],
    ['no hace falta que sea nueva, trail', ['Tipo: trail']],
  ])('dudar no es rechazar: «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(expect.arrayContaining(criteria));
  });

  it.each([
    ['que no llegue a 5000 euros', [`${PRICE}: menos de 5000 €`]],
    ['que no llegue a 200 kg', ['Peso en orden de marcha: menos de 200 kg']],
    [
      'que alcance el suelo midiendo 1,60',
      ['Estatura de 1,60 m: asiento hasta 780 mm', 'Peso contenido'],
    ],
    [
      'tengo la licencia A2 y busco una naked',
      ['Tipo: naked', 'Carnet A2', 'Potencia propia del A2'],
    ],
    ['tengo un maximo de 5000 euros', [`${PRICE}: hasta 5000 €`]],
    ...['moto de 125 hasta 3000 euros', 'de 125 a 3000 euros'].map(
      (query): [string, string[]] => [
        query,
        [`${PRICE}: hasta 3000 €`, 'Cilindrada: de 113 a 138 cc'],
      ],
    ),
    ['de 1000 a 5000 euros', [`${PRICE}: de 1000 a 5000 €`]],
    ['de 125 a 1000 cc', ['Cilindrada: de 125 a 1000 cc']],
    [
      'mido 1,75 y peso 80, busco una naked',
      ['Tipo: naked', 'Estatura de 1,75 m: asiento hasta 855 mm'],
    ],
    ['scooter, vivo a 50 minutos del trabajo', ['Tipo: scooter']],
    ['llevo 15 anos sin montar y busco una naked', ['Tipo: naked']],
    ['naked, tengo 15 anos de carnet', ['Tipo: naked']],
    ['naked con presupuesto limitado', ['Tipo: naked', 'Precio bajo']],
    [
      'soy nuevo y busco una naked',
      ['Tipo: naked', 'Potencia fácil de llevar', 'Peso contenido'],
    ],
    ['naked que no sea de 2010', ['No: Año 2010', 'Tipo: naked']],
    ['que no sea anterior a 2010', ['Desde 2010']],
    ['moto para carretera', ['Carretera', 'Potencia para carretera']],
    ['sin gastar mas de 3000', [`${PRICE}: hasta 3000 €`]],
    ['sin gastar mucho dinero', ['Precio bajo']],
    ['no me hace falta mucha potencia', ['Potencia tranquila']],
    ['al menos 70 cv pero no mas de 100', ['Potencia: de 70 a 100 CV']],
    [
      '70 cv o mas y menos de 6000',
      ['Potencia: desde 70 CV', `${PRICE}: menos de 6000 €`],
    ],
    ['quiero pasar de 125 a 500', ['Cilindrada: de 450 a 550 cc']],
    ['de 3 a 5k', [`${PRICE}: de 3000 a 5000 €`]],
    ['que corra a 200', ['Velocidad máxima: desde 200 km/h']],
    ['que tenga menos de 5 anos', [`Desde ${new Date().getFullYear() - 5}`]],
    [
      'moto de 125 para mi hijo de 16',
      ['Carnet A1, por la edad', 'Cilindrada: de 113 a 138 cc'],
    ],
    [
      'naked hasta 5000 euros a partir de 2018',
      [`${PRICE}: hasta 5000 €`, 'Tipo: naked', 'Desde 2018'],
    ],
    [
      'que no cueste mucho y sea de 125',
      ['Precio bajo', 'Cilindrada: de 113 a 138 cc'],
    ],
    [
      'presupuesto ajustado para una 125',
      ['Precio bajo', 'Cilindrada: de 113 a 138 cc'],
    ],
    [
      'asiento bajo y de 650',
      ['Asiento bajo', 'Peso contenido', 'Cilindrada: de 585 a 715 cc'],
    ],
    ['no busco una 125', ['No: Cilindrada: 125 cc']],
    [
      'no quiero una 125 la quiero de 500',
      ['No: Cilindrada: 125 cc', 'Cilindrada: de 450 a 550 cc'],
    ],
    [
      'no quiero una 125 o una 250',
      ['No: Cilindrada: 125 cc', 'No: Cilindrada: 250 cc'],
    ],
    [
      'no me gustan la mt07 y la z900, busco una naked',
      ['Tipo: naked', 'Que no sea «mt07»', 'Que no sea «z900»'],
    ],
    ['naked que no sea la Yamaha MT-07', ['Tipo: naked', 'Que no sea «mt07»']],
    ['mi moto actual es una CB500F y busco una trail', ['Tipo: trail']],
    ['trail, no hace falta cardan', ['Tipo: trail']],
    ['naked, no necesito ABS', ['Tipo: naked']],
    [
      'me da igual la marca naked de 600 cc',
      ['Cilindrada: de 540 a 660 cc', 'Tipo: naked'],
    ],
    ['menos de mil quinientos euros', [`${PRICE}: menos de 1500 €`]],
    [
      '4000 euros maximo 125',
      [`${PRICE}: hasta 4000 €`, 'Cilindrada: hasta 125 cc'],
    ],
    [
      'no quiero gastar mas de 2500 euros ni que consuma mas de 3 litros',
      ['Consumo: hasta 3 l/100 km', `${PRICE}: hasta 2500 €`],
    ],
    ['naked, no la usare para viajar', ['Tipo: naked']],
    ['moto con mucho par', ['Mucho par']],
    [
      'no tengo experiencia, busco naked',
      ['Tipo: naked', 'Potencia fácil de llevar', 'Peso contenido'],
    ],
    ['nunca he llevado moto', ['Potencia fácil de llevar', 'Peso contenido']],
    ['no soy muy alto', ['Asiento bajo', 'Peso contenido']],
    ['soy de baja estatura', ['Asiento bajo', 'Peso contenido']],
    ['moto para personas altas', ['Asiento alto']],
    ['mido 1 70', ['Estatura de 1,70 m: asiento hasta 830 mm']],
    [
      'naked menos de 2 mil',
      ['Precio de tarifa en Países Bajos: menos de 2000 €', 'Tipo: naked'],
    ],
    ['tengo 1500', ['Precio de tarifa en Países Bajos: hasta 1500 €']],
    [
      'entre 3 y 4000 euros',
      ['Precio de tarifa en Países Bajos: de 3000 a 4000 €'],
    ],
    ["6'000 euros", ['Precio de tarifa en Países Bajos: hasta 6000 €']],
    ['no quiero gastar mucho en una naked', ['Tipo: naked', 'Precio bajo']],
    ['nada muy caro', ['Precio bajo']],
    ['naked pequeña', ['Tipo: naked', 'Ligera']],
    ['naked con potencia', ['Tipo: naked', 'Potente']],
    ['naked +100cv', ['Potencia: más de 100 CV', 'Tipo: naked']],
    ['naked 95cv+', ['Potencia: desde 95 CV', 'Tipo: naked']],
    [
      'naked -200kg',
      ['Peso en orden de marcha: menos de 200 kg', 'Tipo: naked'],
    ],
    ['60 c.v.', ['Potencia: de 54 a 66 CV']],
    ['entre el 2015 y el 2020', ['Años: 2015–2020']],
    ['desde los 90', ['Desde 1990']],
    ['de los 90 en adelante', ['Desde 1990']],
    ['400km sin repostar', ['Autonomía: desde 400 km']],
    ['400 km con un deposito', ['Autonomía: desde 400 km']],
    ['peso entre 150 y 180', ['Peso en orden de marcha: de 150 a 180 kg']],
    ['una 125 o una 300', ['Cilindrada: de 113 a 330 cc']],
    ['superdeportiva', ['Tipo: deportiva']],
    ['neo retro', ['Tipo: clásica']],
    ['sport tourer', ['Tipo: sport-turismo']],
    ['trail 50/50', ['Tipo: trail']],
    ['la moto mas baja', ['La de asiento más bajo']],
    [
      'naked de alta cilindrada',
      ['Tipo: naked', 'Gran cilindrada: desde 750 cc'],
    ],
    ['naked con mejor consumo', ['Tipo: naked', 'Consumo bajo']],
    ['pasar de scooter a naked', ['Tipo: naked']],
    ['no quiero una moto de 125', ['No: Cilindrada: 125 cc']],
    ['no me gustan las motos de 125', ['No: Cilindrada: 125 cc']],
    ['no quiero una moto de los 90', ['No: Años: 1990–1999']],
    [
      'que no sea de los 80 ni de los 90',
      ['No: Años: 1980–1989', 'No: Años: 1990–1999'],
    ],
    [
      'que no sea de los 90 ni de 125',
      ['No: Años: 1990–1999', 'No: Cilindrada: 125 cc'],
    ],
    ['moto de más o menos 500cc', ['Cilindrada: de 450 a 550 cc']],
    ['autonomía de 300 a 400 km', ['Autonomía: de 300 a 400 km']],
    ['cuanto menos gaste mejor', ['Consumo muy bajo']],
    ['que gaste lo mínimo', ['Consumo muy bajo']],
    ['que consuma lo menos posible', ['Consumo muy bajo']],
    ['naked, cuanto más potente mejor', ['Tipo: naked', 'La más potente']],
    ['naked lo más barata posible', ['Tipo: naked', 'La más barata']],
    ['cuanto menos 500cc', ['Cilindrada: desde 500 cc']],
    [
      'tengo un hijo de 16 años y quiero una naked',
      ['Tipo: naked', 'Carnet A1, por la edad'],
    ],
    ['al menos 125cc', ['Cilindrada: desde 125 cc']],
    [
      'scooter de 120 kg',
      ['Peso en orden de marcha: de 108 a 132 kg', 'Tipo: scooter'],
    ],
    ['depósito de 18 o 20 litros', ['Depósito: desde 18 l']],
    ['naked que no beba mucha gasolina', ['Tipo: naked', 'Consumo bajo']],
    [
      'no puedo gastar 4000 euros',
      ['Precio de tarifa en Países Bajos: hasta 4000 €'],
    ],
    ['que no pese 200 kg', ['Peso en orden de marcha: hasta 200 kg']],
    ['naked que no sea muy grande', ['Tipo: naked', 'Ligera']],
    [
      'que no sea ni muy grande ni muy pequeña',
      ['Cilindrada media: de 400 a 800 cc'],
    ],
    ['algo más potente que 100 cv', ['Potencia: más de 100 CV']],
    [
      'naked más ligera que 200 kg',
      ['Peso en orden de marcha: menos de 200 kg', 'Tipo: naked'],
    ],
    ['que llegue a los 90 cv', ['Potencia: desde 90 CV']],
    ['con 50 cv me sobra', ['Potencia: hasta 50 CV']],
    ['50 cv, no quiero más', ['Potencia: hasta 50 CV']],
    [
      'algo más de 600 y algo menos de 1000 cc',
      ['Cilindrada: de 600 a 1000 cc'],
    ],
    ['alrededor de 100 caballos', ['Potencia: de 90 a 110 CV']],
    [
      'moto que no sea carenada',
      ['Que no sea sport-turismo ni deportiva ni touring ni scooter'],
    ],
    // Una naked nunca lleva carenado, por lo que esta petición no añade ningún criterio.
    ['naked que no sea carenada', ['Tipo: naked']],
    ['deportiva pero sin carenado', ['Tipo: deportiva']],
    [
      'la trail con mas autonomia y asiento de menos de 830',
      [
        'Altura del asiento: menos de 830 mm',
        'Tipo: trail',
        'La de más autonomía',
      ],
    ],
    ['no quiero marchas', ['Automática (solo consta en los scooters)']],
    [
      'naked con carnet A',
      ['Tipo: naked', 'Carnet A: puedes llevar cualquiera'],
    ],
    ['naked para ir a dos', ['Tipo: naked', 'Llevar pasajero']],
    ['naked más velocidad punta', ['Tipo: naked', 'La más rápida']],
    ['menos de 500 naked', ['Tipo: naked', 'Cilindrada: menos de 500 cc']],
    ['con al menos 4 cilindros', ['Cuatro cilindros o Seis cilindros']],
    ['al menos que sea una honda', ['Marca: Honda']],
    [
      'mas de 200 kilos no, naked',
      ['Peso en orden de marcha: hasta 200 kg', 'Tipo: naked'],
    ],
    ['menos de 500 cc no quiero', ['Cilindrada: desde 500 cc']],
    ['mas de 100 cv no necesito', ['Potencia: hasta 100 CV']],
    ['nada de tanques de 250 kilos', ['Peso en orden de marcha: hasta 250 kg']],
    [
      'custom sin ser de mas de 900cc',
      ['Cilindrada: hasta 900 cc', 'Tipo: custom'],
    ],
    ['honda no por favor, naked', ['Que no sea Honda', 'Tipo: naked']],
    ['honda ni en pintura, naked', ['Que no sea Honda', 'Tipo: naked']],
    ['descarta honda, naked', ['Que no sea Honda', 'Tipo: naked']],
    ['no quiero acabar con una scooter', ['Que no sea scooter']],
    [
      'que no sea ni muy deportiva ni scooter',
      ['Que no sea deportiva ni scooter'],
    ],
    ['no mas de 80 de asiento', ['Altura del asiento: hasta 80 cm']],
    ['asiento no mas alto de 830', ['Altura del asiento: hasta 830 mm']],
    ['no mas alta de 80 cm', ['Altura del asiento: hasta 80 cm']],
    ['asiento 780 maximo', ['Altura del asiento: hasta 780 mm']],
    [
      'naked >70cv <200kg',
      [
        'Potencia: más de 70 CV',
        'Peso en orden de marcha: menos de 200 kg',
        'Tipo: naked',
      ],
    ],
    ['naked 2018+', ['Tipo: naked', 'Desde 2018']],
    ['q no pase d 400cc', ['Cilindrada: hasta 400 cc']],
    [
      'moto pa viajar cn mi novia',
      ['Viajes', 'Potencia para viajar', 'Llevar pasajero'],
    ],
    ['carnet a1 desde 2022', ['Carnet A1']],
    ['llevo montando desde 1995 y quiero una naked', ['Tipo: naked']],
    ['viajar en agosto de 2027', ['Viajes', 'Potencia para viajar']],
    ['la ruta 66', ['Viajes', 'Potencia para viajar']],
    ['naked para ir por la A2', ['Tipo: naked', 'Potencia para autovía']],
    ['2000 y pico euros', ['Precio de tarifa en Países Bajos: hasta 2400 €']],
    ['de los 90 o los 2000', ['Años: 1990–2009']],
    ['de los 80 y los 90', ['Años: 1980–1999']],
    ['limitable a 35kw', ['Limitable a A2']],
    [
      'moto de 95 cv limitada a 48',
      ['Potencia: de 86 a 105 CV', 'Limitable a A2'],
    ],
    [
      'moto de 95 cv para limitar al a2',
      ['Potencia: de 86 a 105 CV', 'Limitable a A2'],
    ],
    ['moto grande', ['Moto grande: desde 500 cc']],
    ['estilo harley', ['Tipo: custom']],
    ['custom baja', ['Tipo: custom', 'Asiento bajo', 'Peso contenido']],
    [
      'con cardan o correa',
      ['Transmisión por cardán o Transmisión por correa'],
    ],
    ['de 2 o 4 cilindros', ['Dos cilindros o Cuatro cilindros']],
    ['mido 1’75', ['Estatura de 1,75 m: asiento hasta 855 mm']],
    ['mido 1´75', ['Estatura de 1,75 m: asiento hasta 855 mm']],
    ['moto para fuera de carretera', ['Campo']],
    ['moto de carreras', ['Tipo: deportiva']],
    ['moto de los años 60', ['Años: 1960–1969']],
    ['no quiero una de los años 60', ['No: Años: 1960–1969']],
    ['una de 600 u 800', ['Cilindrada: de 540 a 880 cc']],
    ['bmw mas potente', ['Marca: BMW', 'La más potente']],
    [
      'no quiero scooter ni custom, 125',
      ['Que no sea custom ni scooter', 'Cilindrada: de 113 a 138 cc'],
    ],
    ['para el a2 o a1', ['Carnet A2', 'Potencia propia del A2']],
    ['la moto con mas caballos', ['La más potente']],
    ['la moto con menos peso', ['La más ligera']],
    ['menos de mil euros', [`${PRICE}: menos de 1000 €`]],
    ['naked de 0 a 100 en 2,9 segundos', ['Tipo: naked']],
    ['scooter con baul de 40 litros', ['Tipo: scooter']],
    ['que no baje de 100 cv', ['Potencia: desde 100 CV']],
    ['que no baje de 600cc ni pase de 900', ['Cilindrada: de 600 a 900 cc']],
    [
      'que pese menos de 180 y no cueste mas de 7000',
      ['Peso en orden de marcha: menos de 180 kg', `${PRICE}: hasta 7000 €`],
    ],
    [
      'en vez de una scooter quiero una naked',
      ['Tipo: naked', 'Que no sea scooter'],
    ],
    ['mi padre tiene una bmw y yo quiero una naked', ['Tipo: naked']],
    ['da igual el precio, la mas potente', ['La más potente']],
    ['moto de 1,2 litros', ['Cilindrada: de 1080 a 1320 cc']],
    ['2,500 euros', [`${PRICE}: hasta 2500 €`]],
    ['dos mil quinientos euros', [`${PRICE}: hasta 2500 €`]],
    ['una seiscientos', ['Cilindrada: de 540 a 660 cc']],
    [
      '160 de altura',
      ['Estatura de 1,60 m: asiento hasta 780 mm', 'Peso contenido'],
    ],
    [
      'mido metro y medio',
      ['Estatura de 1,50 m: asiento hasta 735 mm', 'Peso contenido'],
    ],
    ['el scooter mas barato', ['Tipo: scooter', 'La más barata']],
  ])('no toma por otra cosa «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it.each([
    // Un "no" con un límite pide lo contrario del límite, y se aplica con cualquier verbo.
    ['no quiero que pase de 500 cc', ['Cilindrada: hasta 500 cc']],
    ['que no baje de 70 cv ni suba de 95', ['Potencia: de 70 a 95 CV']],
    ['no quiero nada por debajo de 600 cc', ['Cilindrada: desde 600 cc']],
    ['nada anterior a 2010', ['Desde 2010']],
    ['tampoco quiero gastar mas de 5000 euros', [`${PRICE}: hasta 5000 €`]],
    [
      'no quiero una honda de mas de 9000 euros',
      ['Marca: Honda', `${PRICE}: hasta 9000 €`],
    ],
    [
      'no mas de 5000 euros ni 200 kg',
      ['Peso en orden de marcha: hasta 200 kg', `${PRICE}: hasta 5000 €`],
    ],
    [
      'que no pese mas de 200 ni cueste mas de 7000',
      ['Peso en orden de marcha: hasta 200 kg', `${PRICE}: hasta 7000 €`],
    ],
    // El "no" se refiere a la marca o al tipo, por lo que el límite se mantiene.
    [
      'que no sea naked de menos de 5000 euros',
      [`${PRICE}: menos de 5000 €`, 'Que no sea naked'],
    ],
    ['que supere los 90 cv', ['Potencia: más de 90 CV']],
    ['de 600 cc para arriba', ['Cilindrada: desde 600 cc']],
    ['mas vieja que 2010', ['Hasta 2009']],
    ['70 cv minimo y 100 maximo', ['Potencia: de 70 a 100 CV']],
    ['60cv min 7000€ max', ['Potencia: desde 60 CV', `${PRICE}: hasta 7000 €`]],
    ['minimo 600 y maximo 900 cc', ['Cilindrada: de 600 a 900 cc']],
    [
      'de 125 sin pasar de 200 kg',
      ['Peso en orden de marcha: hasta 200 kg', 'Cilindrada: de 113 a 138 cc'],
    ],
  ])('entiende el límite de «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it.each([
    ['peso maximo 180', ['Peso en orden de marcha: hasta 180 kg']],
    ['potencia minima 100', ['Potencia: desde 100 CV']],
    ['par minimo 80', ['Par motor: desde 80 Nm']],
    ['asiento de menos de 80', ['Altura del asiento: menos de 80 cm']],
    ['con deposito de 20', ['Depósito: desde 20 l']],
    ['mas de 300 de autonomia', ['Autonomía: más de 300 km']],
    ['que haga 400 km con un deposito', ['Autonomía: desde 400 km']],
    ['que corra mas de 200', ['Velocidad máxima: más de 200 km/h']],
    ['naked del 98', ['Tipo: naked', 'Año 1998']],
    ['naked del 18', ['Tipo: naked', 'Año 2018']],
    ['de hace menos de 10 años', ['Desde 2016']],
    ['naked de entre 5 y 10 años', ['Tipo: naked', 'Años: 2016–2021']],
    ['mas de 5 años y menos de 10', ['Años: 2016–2021']],
    ['tengo 16 y quiero una moto', ['Carnet A1, por la edad']],
    // Ni la fecha del carnet ni la cuota mensual describen la moto.
    ['saque el carnet en 2010 y quiero una naked', ['Tipo: naked']],
    ['puedo pagar 200 al mes, naked', ['Tipo: naked']],
    ['naked y el seguro que no pase de 300 euros', ['Tipo: naked']],
    ['peso 95 kg y mi mujer 60, naked', ['Tipo: naked']],
    ['naked con menos de 20000 km', ['Tipo: naked']],
  ])('no cambia de dato el número de «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it.each([
    ['descarto las scooter y las custom', ['Que no sea custom ni scooter']],
    ['paso de custom, quiero naked', ['Tipo: naked', 'Que no sea custom']],
    ['todo menos custom y scooter', ['Que no sea custom ni scooter']],
    [
      'trail no, naked tampoco, custom si',
      ['Tipo: custom', 'Que no sea naked ni trail'],
    ],
    ['no scooter no custom', ['Que no sea custom ni scooter']],
    ['mejor una naked que una trail', ['Tipo: naked', 'Que no sea trail']],
    ['algo distinto a una scooter', ['Que no sea scooter']],
    ['no me vale una 125', ['No: Cilindrada: 125 cc']],
    ['naked pero no una 125', ['No: Cilindrada: 125 cc', 'Tipo: naked']],
    ['una 125 no', ['No: Cilindrada: 125 cc']],
    ['que no sea de los 90', ['No: Años: 1990–1999']],
    // Negar un rechazo, dudar o admitir algo no equivale a rechazarlo.
    ['nada que no sea una naked', ['Tipo: naked']],
    ['no descarto una scooter', ['Tipo: scooter']],
    ['me da igual deportiva o naked', ['Tipo: naked o deportiva']],
    ['no se si naked o trail', ['Tipo: naked o trail']],
    // Las motos que se tienen o se han tenido no son las que se buscan.
    ['he tenido una custom y ahora quiero una naked', ['Tipo: naked']],
    [
      'llevo 3 años con una 125 y quiero una de 600',
      ['Cilindrada: de 540 a 660 cc'],
    ],
    [
      'tengo una trail y quiero una naked por menos de 6000 euros',
      [`${PRICE}: menos de 6000 €`, 'Tipo: naked'],
    ],
  ])('distingue lo que se quiere de lo que no en «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it.each([
    ['que no gaste ni pese mucho', ['Consumo bajo', 'Ligera']],
    ['ni muy cara ni pesada', ['Ligera', 'Precio bajo']],
    ['cual tiene mas par', ['La de más par']],
    ['mas barata y mas potente', ['La más potente', 'La más barata']],
    ['la que menos pesa', ['La más ligera']],
    ['la que mas corre', ['La más rápida']],
    ['naked mas barata', ['Tipo: naked', 'La más barata']],
  ])('no pierde nada de «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it('rechaza la marca se diga antes o después, y no la pide', () => {
    for (const query of [
      'kawasaki no me gusta',
      'no quiero que sea una kawasaki',
      'evitar kawasaki',
    ])
      expect(recommend(query).criteria).toEqual(['Que no sea Kawasaki']);
    expect(recommend('trail salvo honda y yamaha').criteria).toEqual([
      'Que no sea Honda ni Yamaha',
      'Tipo: trail',
    ]);
  });

  it('dice que no puede descartar un uso', () => {
    const { criteria, summary } = recommend('trail que no sea para viajar');
    expect(criteria).toEqual(['Tipo: trail']);
    expect(summary.join()).toContain(
      'No se pueden descartar motos por «Viajes»',
    );
  });

  it('dice que no ha entendido un modelo que no está, en vez de dar otro parecido', () => {
    const { summary, candidates } = recommend('Yamaha MT-08');
    expect(summary).toContain('No se ha entendido «mt08».');
    expect(candidates.length).toBeGreaterThan(0);
    expect(recommend('MT-08').total).toBe(0);
  });

  it('dice lo que no ha entendido', () => {
    expect(recommend('naked molona').summary.at(-1)).toBe(
      'No se ha entendido «molona».',
    );
    expect(recommend('quiero una naked, gracias').summary.join()).not.toContain(
      'No se ha entendido',
    );
    expect(
      recommend('alguna marca que llegue a 200 km/h').summary.join(),
    ).not.toContain('No se ha entendido');
  });

  it.each([
    ['paso de las eléctricas, scooter', ['Tipo: scooter', 'No: Eléctrica']],
    ['me da miedo que corra demasiado', ['Potencia tranquila']],
    [
      'al principio pensaba en una scooter pero mejor una naked',
      ['Tipo: naked'],
    ],
    [
      'naked de 4 cilindros aunque gaste mucho',
      ['Tipo: naked', 'Cuatro cilindros'],
    ],
    ['algo q no haya q repostar cada dos por tres', ['Mucha autonomía']],
  ])(
    'un rechazo dicho con otras palabras sigue siéndolo: «%s»',
    (query, criteria) => {
      expect(recommend(query).criteria).toEqual(criteria);
    },
  );

  it.each([
    [
      'naked de 1000 y pico cc',
      ['Cilindrada: de 1000 a 1200 cc', 'Tipo: naked'],
    ],
    ['1/4 de litro', ['Cilindrada: de 225 a 275 cc']],
    [
      'tengo 8000 euros aunque podría estirarme a 9000',
      ['Precio de tarifa en Países Bajos: hasta 9000 €'],
    ],
    ['casi nueva, del 2022 para arriba', ['Desde 2022']],
  ])(
    'una cantidad dicha a ojo conserva su sentido: «%s»',
    (query, criteria) => {
      expect(recommend(query).criteria).toEqual(criteria);
    },
  );

  it.each([
    ['la 125 que menos gasta', 'La que menos gasta'],
    ['la trail con más autonomía', 'La de más autonomía'],
    ['el scooter con el depósito más grande', 'La de más depósito'],
    ['las naked más vendidas', 'De las más vendidas'],
  ])('un superlativo ordena por ese dato: «%s»', (query, label) => {
    expect(recommend(query).criteria).toContain(label);
  });

  it('lo que se niega sin entenderse no se recomienda al revés', () => {
    const { criteria, summary } = recommend(
      'una naked, no me convence tanto xyzw potente',
    );
    expect(criteria).toEqual(['Tipo: naked']);
    expect(summary.join(' ')).toContain(
      'No se pueden descartar motos por «Potente»',
    );
  });

  it.each([
    [
      'maxiscooter de mínimo 400cc',
      ['Cilindrada: desde 400 cc', 'Tipo: scooter'],
    ],
    [
      'tengo el A2 pero en un año me saco el A',
      ['Carnet A2', 'Potencia propia del A2'],
    ],
    ['naked sin mucha potencia', ['Tipo: naked', 'Potencia tranquila']],
    ['me da miedo correr', ['Potencia tranquila']],
    ['naked o sport', ['Tipo: naked o deportiva']],
    ['par de 60 Nm a menos de 6.000 vueltas', ['Par motor: desde 60 Nm']],
  ])('lo concreto manda sobre lo vago: «%s»', (query, criteria) => {
    expect(recommend(query).criteria).toEqual(criteria);
  });

  it.each([
    [
      'naked de más de cien caballos',
      ['Potencia: más de 100 CV', 'Tipo: naked'],
    ],
    ['ciento veinte caballos', ['Potencia: de 108 a 132 CV']],
    [
      'naked de entre setenta y noventa y cinco cv',
      ['Potencia: de 70 a 95 CV', 'Tipo: naked'],
    ],
    [
      'entre ciento ochenta y doscientos veinte kilos',
      ['Peso en orden de marcha: de 180 a 220 kg'],
    ],
    ['más de mil centímetros cúbicos', ['Cilindrada: más de 1000 cc']],
    ['scooter de cincuenta', ['Tipo: scooter', 'Cilindrada: de 45 a 55 cc']],
    [
      'tres mil quinientos cincuenta euros',
      ['Precio de tarifa en Países Bajos: hasta 3550 €'],
    ],
    [
      'mido uno sesenta y cinco',
      ['Estatura de 1,65 m: asiento hasta 805 mm', 'Peso contenido'],
    ],
    ['deportiva de los 2000 para atrás', ['Tipo: deportiva', 'Hasta 2000']],
    ['deportiva de finales de los 90', ['Tipo: deportiva', 'Años: 1996–1999']],
  ])(
    'un número dicho con letras o a medias sigue siendo ese número: «%s»',
    (query, criteria) => {
      expect(recommend(query).criteria).toEqual(criteria);
    },
  );

  it.each([
    ['una grande para viajar', 'Moto grande: desde 500 cc'],
    ['tengo 18 años y quiero una deportiva', 'Carnet A2, por la edad'],
    ['crossover', 'Tipo: sport-turismo o trail'],
    ['una gt para viajar', 'Tipo: sport-turismo o touring'],
    ['una rr de litro', 'Tipo: deportiva'],
    ['para viajar los dos', 'Llevar pasajero'],
    ['trail con depósito grande, 20 litros o más', 'Depósito: desde 20 l'],
    ['asiento bajo que mido 1,65', 'Estatura de 1,65 m: asiento hasta 805 mm'],
    ['que no gaste casi nada', 'Consumo muy bajo'],
    ['streetfighter de 100 cv', 'Tipo: naked'],
    ['cruiser v2 de 600', 'Tipo: custom'],
    ['¿qué naked hay ahora?', 'Modelo actual: desde 2025'],
  ])('entiende lo que se da por sabido en «%s»', (query, label) => {
    expect(recommend(query).criteria).toContain(label);
  });

  it('reconoce que no distingue una bobber de otra custom', () => {
    expect(recommend('una bobber').summary.join(' ')).toContain('«bobber»');
  });

  it('el carnet que se dice manda sobre el que da la edad', () => {
    expect(recommend('tengo 18 años y el a2').criteria).toEqual([
      'Carnet A2',
      'Potencia propia del A2',
    ]);
  });

  it('ir al trabajo por autovía no pide una moto de ciudad', () => {
    expect(recommend('ir a trabajar por autovía').criteria).toEqual([
      'Potencia para autovía',
    ]);
  });

  it('si solo mira un modelo, lo dice', () => {
    expect(recommend('la z900 barata').criteria).toEqual([
      'Modelo: «z900»',
      'Precio bajo',
    ]);
  });
});
