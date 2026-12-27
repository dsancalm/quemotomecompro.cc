import { describe, expect, it } from 'vitest';
import { articlesFor, dataFor, indexArticles } from './articles.ts';
import type { Article } from './sources/wikipedia.ts';

const article = (extra: Partial<Article>): Article => ({
  language: 'en',
  title: 'Yamaha YZF-R1',
  brand: 'Yamaha',
  names: ['Yamaha YZF-R1'],
  yearFrom: 1998,
  yearTo: 2001,
  displacementCc: 998,
  specs: { seatHeightMm: 813, cooling: 'liquid' },
  ...extra,
});
const bike = { yearFrom: 1998, yearTo: 2001, specs: { displacementCc: 998 } };
const specsFrom = (only: Article, name = 'YZF-R1') =>
  dataFor(
    bike,
    articlesFor(indexArticles([only]), { brand: 'Yamaha', name }),
  )[0]?.specs;

describe('dataFor', () => {
  it('toma todo del artículo de esa misma generación', () => {
    expect(specsFrom(article({}))).toEqual({
      seatHeightMm: 813,
      cooling: 'liquid',
    });
  });

  it('de un artículo sobre todas las generaciones solo toma lo que no cambia', () => {
    expect(specsFrom(article({ yearTo: 2026 }))).toEqual({ cooling: 'liquid' });
  });

  it('no toma cifras de otra moto cuyo artículo recibe una redirección', () => {
    const other = article({ names: ['Yamaha FZR1000'], redirects: ['YZF-R1'] });
    expect(specsFrom(other)).toEqual({});
  });

  it('descarta el artículo sin años: no se sabe de qué generación habla', () => {
    const { yearFrom: _, ...undated } = article({});
    expect(specsFrom(undated)).toBeUndefined();
  });

  it('un artículo sobre la familia vale si coincide la cilindrada', () => {
    const family = article({ names: ['Yamaha YZF'] });
    expect(specsFrom(family, 'YZF1000')).toHaveProperty('seatHeightMm');
    const { displacementCc: _, ...vague } = family;
    expect(specsFrom(vague, 'YZF1000')).toBeUndefined();
  });

  it('un artículo cuyo nombre es de otra versión según el año vale para las dos', () => {
    const vStrom = article({
      brand: 'Suzuki',
      names: ['Suzuki V-Strom 800'],
      yearFrom: 2023,
    });
    delete vStrom.yearTo;
    const index = indexArticles([vStrom]);
    for (const name of ['V-Strom 800', 'V-Strom 800DE'])
      expect(articlesFor(index, { brand: 'Suzuki', name })).toHaveLength(1);
  });

  it('prefiere el artículo de la R6 al de la Thundercat, que en su último año se llama igual', () => {
    const cat = article({ names: ['Yamaha YZF600R'], yearTo: 2007 });
    const r6 = article({ names: ['Yamaha YZF-R6'], yearFrom: 2006 });
    delete r6.yearTo;
    const index = indexArticles([cat, r6]);
    const [found] = dataFor(
      { ...bike, yearFrom: 1998, yearTo: 2007 },
      articlesFor(index, { brand: 'Yamaha', name: 'YZF-R6' }),
    );
    expect(found?.article).toBe(r6);
  });

  it('en cada idioma prefiere el artículo propio y el que más años comparte', () => {
    const next = article({ yearFrom: 2001, yearTo: 2003, specs: {} });
    const index = indexArticles([next, article({})]);
    const found = dataFor(
      bike,
      articlesFor(index, { brand: 'Yamaha', name: 'YZF-R1' }),
    );
    expect(found).toHaveLength(1);
    expect(found[0]?.article.yearFrom).toBe(1998);
  });

  it('lo que no cambia lo hereda del modelo del que deriva, y sus cifras no', () => {
    expect(specsFrom(article({}), 'YZF-R1 SP GT')).toEqual({
      cooling: 'liquid',
    });
  });

  it('no hereda del nombre de una familia que ha tenido varios motores', () => {
    const family = article({ names: ['Yamaha Tracer'] });
    expect(specsFrom(family, 'Tracer 9 GT')).toBeUndefined();
  });

  it('el nombre que solo dice el texto del artículo también vale', () => {
    const explorer = article({
      title: 'Triumph Tiger Explorer',
      brand: 'Triumph',
      names: ['Triumph Tiger Explorer'],
      specs: { finalDrive: 'shaft' },
    });
    const model = { brand: 'Triumph', name: 'Tiger 1200 XR' };
    const found = articlesFor(indexArticles([explorer]), model);
    expect(dataFor(bike, found)[0]?.specs).toEqual({ finalDrive: 'shaft' });
  });

  it('no toma el par de la Wikipedia japonesa de cuando allí se limitaba la potencia', () => {
    const specs = { seatHeightMm: 813, torqueNm: 84 };
    const japanese = article({ language: 'ja', specs });
    expect(specsFrom(japanese)).toEqual({ seatHeightMm: 813 });
    const years = { yearFrom: 2014, yearTo: 2016 };
    const index = indexArticles([{ ...japanese, ...years }]);
    const model = { brand: 'Yamaha', name: 'YZF-R1' };
    const [modern] = dataFor({ ...bike, ...years }, articlesFor(index, model));
    expect(modern?.specs).toEqual(specs);
  });

  it('de un artículo con un solo año solo hereda lo que no cambia', () => {
    // El artículo de la R6 de 1999 no indica qué asiento lleva la que se vendió hasta 2002.
    const presented = article({ yearFrom: 1998, yearTo: 1998 });
    expect(specsFrom(presented)).toEqual({ cooling: 'liquid' });
    const old = { ...presented, yearFrom: 1984, yearTo: 1984 };
    expect(specsFrom(old)).toEqual({ cooling: 'liquid' });
    // La KTM 250 de 1984 se refrigeraba por aire y tenía otro motor.
    expect(specsFrom({ ...old, displacementCc: 975 })).toBeUndefined();
  });

  it('completa la ficha de unos años con la de toda la serie del mismo artículo', () => {
    const series = article({ yearFrom: 1990, yearTo: 2010 });
    const years = article({ specs: { seatHeightMm: 820 } });
    const model = { brand: 'Yamaha', name: 'YZF-R1' };
    const found = articlesFor(indexArticles([years, series]), model);
    expect(dataFor(bike, found)[0]?.specs).toEqual({
      seatHeightMm: 820,
      cooling: 'liquid',
    });
  });

  it('un artículo sin año final no describe la moto de años después', () => {
    const { yearTo: _, ...open } = article({ yearFrom: 1993 });
    expect(specsFrom(open)).toEqual({ cooling: 'liquid' });
    expect(specsFrom({ ...open, yearFrom: 1996 })).toHaveProperty(
      'seatHeightMm',
    );
  });
});
