import { describe, expect, it } from 'vitest';
import { matching, recommend } from './testSearch';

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

  it('«tipo X o Y» busca parecidas y las dos valen', () => {
    const models = matching('naked tipo mt07 o cb650r');
    expect(models).toEqual(expect.arrayContaining(['MT-07', 'CB650R']));
  });
});
