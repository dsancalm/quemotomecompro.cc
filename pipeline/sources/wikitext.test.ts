import { describe, expect, it } from 'vitest';
import { infoboxes, measure, plainText } from './wikitext.ts';

describe('measure', () => {
  it.each([
    ['{{convert|785|mm|in|abbr=on}}', 'length', 785],
    ['{{cvt|30.9|in|mm}}', 'length', 784.86],
    ['785 mm (30.9 in)', 'length', 785],
    ['{{cvt|3.7|USgal|L}}', 'volume', 14.0045],
    ['68 N·m @ 6,500 rpm', 'torque', 68],
    ['{{cvt|50|mpgus}}', 'consumption', 4.7043],
    ['{{cvt|60|mpgimp}}', 'consumption', 4.708],
    ['25 km/l', 'consumption', 4],
    ['{{cvt|3|impgal}}', 'volume', 13.638],
    ['{{cvt|50|lbft|Nm}}', 'torque', 67.79],
    ['5.0 kg·m', 'torque', 49.033],
    ['{{cvt|400|lb|kg}}', 'mass', 181.436],
    ['1.440', 'length', 1440],
    ['1,254 cc y 785 mm', 'length', 785],
    ['78,5', 'length', 785],
  ] as const)('lee %s', (text, quantity, expected) => {
    expect(measure(text, quantity)).toBeCloseTo(expected, 3);
  });

  it('no elige entre versiones con medidas distintas', () => {
    expect(measure('{{cvt|770|-|830|mm}}', 'length')).toBeUndefined();
    expect(
      measure('{{cvt|180|kg}} (std)<br>{{cvt|199|kg}} (ABS)', 'mass'),
    ).toBeUndefined();
  });

  it('no toma una medida de otra magnitud', () => {
    expect(measure('{{cvt|180|kg}}', 'length')).toBeUndefined();
    expect(measure('', 'length')).toBeUndefined();
  });
});

describe('infoboxes', () => {
  it('no confunde los separadores de enlaces y plantillas anidados', () => {
    const [box] = infoboxes(
      '{{Infobox motorcycle\n| name = Honda CB650R\n| class = [[Naked bike|Naked]]\n| seat_height = {{cvt|810|mm}}\n| aka =\n}} Texto | suelto',
    );
    expect(Object.fromEntries(box ?? [])).toEqual({
      name: 'Honda CB650R',
      class: '[[Naked bike|Naked]]',
      seat_height: '{{cvt|810|mm}}',
    });
  });

  it('lee todas las fichas de un artículo y omite notas y comentarios', () => {
    const text =
      '{{Infobox motorcycle|name=A<ref>nota|x=1</ref>}} y {{infobox_motorcycle|name=B<!-- |aka=C -->}}';
    expect(infoboxes(text).map((box) => box.get('name'))).toEqual(['A', 'B']);
  });

  it('no se cuelga con una ficha sin cerrar', () => {
    expect(infoboxes('{{Infobox motorcycle|name=A')).toHaveLength(1);
  });
});

describe('plainText', () => {
  it('deja lo que se ve en la página', () => {
    expect(
      plainText("'''[[Honda]]''' [[Naked bike|naked]]<br/>{{nota}}2019&nbsp;"),
    ).toBe('Honda naked 2019');
  });
});
