import { describe, expect, it } from 'vitest';
import { answer } from './answer';
import { testBikes } from './testBikes';
import { like, recommend } from './testSearch';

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
      'La «r1» no es del tipo que pides: busco otras que sí.',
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
    ['naked de los años 2000 a 2008', 'Años: 2000-2008'],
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
    ['de finales de los 90 o principios de los 2000', 'Años: 1996-2003'],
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
    ['entre el 98 y el 2006', 'Años: 1998-2006'],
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
    ).not.toContain('He leído');
    const wings = [like('Honda', 'GL1800 Gold Wing')];
    expect(recommend('goldwin', wings).summary.join(' ')).toContain(
      'He leído «goldwin» como «goldwing»',
    );
  });
});
