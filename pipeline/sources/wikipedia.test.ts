import { afterEach, describe, expect, it, vi } from 'vitest';
import { LAST_YEAR } from '../observations.ts';
import { mockFetch } from '../testing.ts';
import { fetchArticles, toArticles } from './wikipedia.ts';

afterEach(() => void vi.unstubAllGlobals());

const box = (fields: string, template = 'Infobox motorcycle') =>
  `{{${template}\n${fields}\n}}`;

describe('toArticles', () => {
  it('extrae lo que los registros no tienen', () => {
    const [article] = toArticles(
      'en',
      'Honda CB650R',
      ['CB650R'],
      box(`| name = Honda CB650R
| image = [[File:CB650R 2019.jpg|300px]]
| production = 2019–present
| class = [[Naked bike]]
| engine = {{cvt|649|cc|abbr=on}} [[liquid-cooled]] [[inline-four]]
| transmission = 6-speed, [[Chain drive|chain]]
| seat_height = {{cvt|810|mm}}
| fuel_capacity = {{cvt|15.4|L}}`),
    );
    expect(article).toEqual({
      language: 'en',
      title: 'Honda CB650R',
      brand: 'Honda',
      names: ['Honda CB650R'],
      redirects: ['CB650R'],
      yearFrom: 2019,
      displacementCc: 649,
      category: 'naked',
      specs: {
        seatHeightMm: 810,
        tankL: 15.4,
        cooling: 'liquid',
        engineLayout: 'inline',
        finalDrive: 'chain',
      },
    });
  });

  it('con varias fichas no atribuye el título a ninguna', () => {
    const articles = toArticles(
      'en',
      'Honda Dio',
      ['Dio 50'],
      `${box('| name = Honda Dio AF18\n| production = 1988-1992')}${box('| name = 1994–2003 Dio AF27')}`,
    );
    expect(articles.map(({ names }) => names)).toEqual([
      ['Honda Dio AF18'],
      ['Dio AF27'],
    ]);
    expect(articles[0]).toMatchObject({ yearFrom: 1988, yearTo: 1992 });
  });

  it('en alemán, sin año final, la moto sigue a la venta', () => {
    const periodOf = (fields: string) => {
      const [article] = toArticles(
        'de',
        'Honda XL 750 Transalp',
        [],
        box(fields, 'Infobox Motorrad'),
      );
      return [article?.yearFrom, article?.yearTo];
    };
    const recent = LAST_YEAR - 3;
    expect(periodOf(`|Produktion von = ${recent}`)).toEqual([
      recent,
      undefined,
    ]);
    // En una moto antigua se debe a un olvido, porque ya no se fabrica.
    expect(periodOf('|Produktion von = 1972')).toEqual([1972, 1972]);
    expect(periodOf('|Produktion von = 1987\n|Produktion bis = 2012')).toEqual([
      1987, 2012,
    ]);
  });

  it('no elige transmisión cuando la ficha nombra dos', () => {
    const [article] = toArticles(
      'en',
      'Honda X',
      [],
      box('| transmission = Chain or belt'),
    );
    expect(article?.specs).toEqual({});
  });

  it.each([
    [
      'de',
      'Infobox Motorrad',
      '|Modell = BMW R 1200 GS\n|Sitzhöhe = 850\n|Antrieb = [[Kardanantrieb|Kardan]]',
    ],
    [
      'fr',
      'Infobox Motocyclette',
      '|Nom = BMW R 1200 GS\n|Hauteur de selle = 850 \n|Transmission = par cardan',
    ],
    [
      'es',
      'Ficha de motocicleta',
      '|nombre = BMW R 1200 GS\n|altura_asiento = 850mm\n|transmisión = Cardán',
    ],
  ] as const)('entiende la ficha en %s', (language, template, fields) => {
    const [article] = toArticles(
      language,
      'BMW R 1200 GS',
      [],
      box(fields, template),
    );
    expect(article).toMatchObject({
      brand: 'BMW',
      specs: { seatHeightMm: 850, finalDrive: 'shaft' },
    });
  });

  it('marca las eléctricas', () => {
    const [article] = toArticles(
      'en',
      'Zero S',
      [],
      box('| engine = Brushless electric motor'),
    );
    expect(article).toMatchObject({ brand: 'Zero', electric: true });
  });

  it('no elige entre las refrigeraciones de dos generaciones', () => {
    const [article] = toArticles(
      'en',
      'BMW R1200GS',
      [],
      box('| engine = Air-cooled (2004-2012), liquid-cooled (2013-) boxer'),
    );
    expect(article?.specs).not.toHaveProperty('cooling');
  });

  it('toma del artículo japonés el nombre en alfabeto latino', () => {
    const [article] = toArticles(
      'ja',
      'ホンダ・フォルツァ',
      ['フォルツァ'],
      "{{Infobox オートバイのスペック表\n| 排気量 = 249 cc\n}}\n'''フォルツァ'''（''FORZA''）は、",
    );
    expect(article).toMatchObject({ brand: 'Honda', names: ['FORZA'] });
  });

  it('deja fuera lo que nunca se vendió para la calle, no las deportivas', () => {
    const count = (title: string, type: string) =>
      toArticles('en', title, [], box(`| class = ${type}`)).length;
    expect(count('Honda RC211V', '[[MotoGP]] prototype')).toBe(0);
    expect(count('Yamaha Blaster', 'Compact ATV')).toBe(0);
    expect(count('Honda NSR500', '')).toBe(0);
    expect(count('Bimota DB1', 'Sport/Race')).toBe(1);
  });
});

describe('fetchArticles', () => {
  it('une un artículo que la API reparte entre dos respuestas', async () => {
    const replies = [
      {
        continue: { rdcontinue: '7' },
        query: {
          pages: [
            {
              title: 'Honda CB650R',
              redirects: [{ title: 'CB650R' }],
              revisions: [
                { slots: { main: { content: box('| name = CB 650 R') } } },
              ],
            },
          ],
        },
      },
      {
        query: {
          pages: [{ title: 'Honda CB650R', redirects: [{ title: 'CB650' }] }],
        },
      },
    ];
    const fetch = mockFetch({
      '//en.wikipedia.org': () => Response.json(replies.shift()),
      'wikipedia.org': () =>
        Response.json({ query: { pages: [{ title: 'Sin ficha' }] } }),
    });
    const articles = await fetchArticles();
    expect(articles).toHaveLength(1);
    expect(articles[0]).toMatchObject({
      names: ['Honda CB650R', 'CB 650 R'],
      redirects: ['CB650R', 'CB650'],
    });
    expect(String(fetch.mock.calls[1]?.[0])).toContain('rdcontinue=7');
  });

  it('falla si una edición vuelve vacía, en vez de perder sus datos', async () => {
    mockFetch({ 'wikipedia.org': () => Response.json({}) });
    await expect(fetchArticles()).rejects.toThrow('Wikipedia (en)');
  });
});
