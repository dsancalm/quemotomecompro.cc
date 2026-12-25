import { describe, expect, it } from 'vitest';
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
      'R 1250 GS',
      'CRF1100L Africa Twin',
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
    ['menos de 200 kilos', 'Peso: hasta 200 kg'],
    ['que gaste menos de 4', 'Consumo: hasta 4 l/100 km'],
    ['consumo de 3,5 litros a los 100', 'Consumo: hasta 3,5 l/100 km'],
    ['deposito de 20 litros', 'Depósito: desde 20 l'],
    ['asiento a 80 cm', 'Altura del asiento: hasta 80 cm'],
    ['menos de 5 mil euros', 'Precio: hasta 5000 €'],
    ['presupuesto de 6000', 'Precio: hasta 6000 €'],
    ['moto por 7000', 'Precio: hasta 7000 €'],
    ['de 2010 a 2015', 'Años: 2010-2015'],
    ['antes de 2000', 'Anterior a 2000'],
    ['posterior a 2015', 'Posterior a 2015'],
    ['hasta 2010', 'Hasta 2010'],
    ['a partir de 2020', 'Desde 2020'],
    ['del año 2015', 'Año 2015'],
    ['de los años 90', 'Años: 1990-1999'],
    ['de los años 2000', 'Años: 2000-2009'],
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
    expect(mt07?.misses).toEqual(['Carnet A2']);
    expect(mt07?.facts.join()).toContain('se podría limitar a A2');
  });

  it('acota a la marca, también si solo se escribe parte del nombre', () => {
    expect(recommend('harley para viajar').candidates).toHaveLength(1);
    expect(matching('honda 500')).toEqual(['CB500F', 'CMX500 Rebel']);
  });

  it('distingue las eléctricas', () => {
    expect(matching('scooter electrica')).toEqual(['CE 04']);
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
    expect(mt07?.misses).toEqual(['Sin dato: Precio: hasta 5000 €']);
    expect(recommend('moto barata').summary.join(' ')).toContain(
      'Me faltan datos para valorar «Precio bajo»',
    );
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

  it('no falla con un catálogo vacío', () => {
    expect(recommend('naked', []).summary).toEqual([
      'No hay ninguna moto que encaje.',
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
  ])('«%s» encuentra la %s', (query, model) => {
    expect(matching(query)).toEqual([model]);
  });

  it('pone el nombre exacto antes que sus variantes y muestra las generaciones', () => {
    expect(matching('z900')).toEqual(['Z900', 'Z900', 'Z900 RS']);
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
  ])('reconoce «%s»', (query) => {
    expect(models(query)).toEqual(['Z900', 'CB650R']);
  });

  it('«naked o trail» no es una comparativa', () => {
    expect(answer('naked o trail', testBikes).kind).toBe('recommendation');
  });

  it('usa la generación más reciente salvo que se cite el año', () => {
    expect(compare('z900 vs cb650r').bikes[0]?.yearFrom).toBe(2025);
    expect(compare('z900 2018 vs cb650r').bikes[0]?.yearFrom).toBe(2017);
  });

  it('compara cuatro como mucho y avisa', () => {
    const { bikes, summary } = compare(
      'z900 vs cb650r vs mt07 vs r1250gs vs vstrom',
    );
    expect(bikes).toHaveLength(4);
    expect(summary.join(' ')).toContain('Solo comparo 4 motos a la vez');
  });

  it('dice qué moto no encuentra', () => {
    const { bikes, notFound, summary } = compare('z900 vs sv650');
    expect(bikes).toHaveLength(1);
    expect(notFound).toEqual(['sv650']);
    expect(summary.join(' ')).toContain('No encuentro «sv650»');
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

  it('calcula la autonomía con el depósito y el consumo', () => {
    const { rows } = compare('cb500f vs mt07');
    expect(rows.find(({ label }) => label === 'Autonomía estimada')).toEqual({
      label: 'Autonomía estimada',
      values: ['489 km', '326 km'],
      best: [0],
    });
  });
});
