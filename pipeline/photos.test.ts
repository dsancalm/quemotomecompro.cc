import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bike } from '../src/catalog/schema.ts';
import { LAST_YEAR } from './observations.ts';
import { choosePhoto, findPhotos, photoOf } from './photos.ts';
import { mockFetch } from './testing.ts';

const images = (...titles: string[]) =>
  titles.map((title) => ({
    title,
    author: 'Ana',
    license: 'CC0-1.0',
    sourceUrl: '',
    thumbUrl: '',
  }));
const model = {
  brand: 'BMW',
  name: 'R 1250 GS',
  yearFrom: 2018,
  yearTo: 2024,
  siblings: ['R 1250 GS', 'R 1250 GS Adventure', 'R 1250 R'],
};
const chosen = (...titles: string[]) =>
  choosePhoto(images(...titles), model)?.title;

describe('choosePhoto', () => {
  it('no ilustra un modelo con otro de nombre más largo', () => {
    expect(chosen('BMW R 1250 GS Adventure', 'BMW R 1250 GS')).toBe(
      'BMW R 1250 GS',
    );
    expect(chosen('BMW R 1250 GS Adventure')).toBeUndefined();
  });

  it('descarta una foto anterior al modelo: el nombre se ha reutilizado', () => {
    expect(chosen('BMW R 1250 GS 1938')).toBeUndefined();
  });

  it('prefiere la fechada en los años en que se vendió', () => {
    expect(chosen('BMW R 1250 GS', '2019 BMW R 1250 GS')).toBe(
      '2019 BMW R 1250 GS',
    );
  });

  it('para una generación solo vale la fechada en sus años, y no la del día de la foto', () => {
    const dated = (...titles: string[]) =>
      choosePhoto(images(...titles), { ...model, datedOnly: true })?.title;
    expect(dated('BMW R 1250 GS', '2019 BMW R 1250 GS')).toBe(
      '2019 BMW R 1250 GS',
    );
    expect(dated('BMW R 1250 GS')).toBeUndefined();
    expect(dated('BMW R 1250 GS - 25 May 2021')).toBeUndefined();
    expect(dated('BMW R 1250 GS 2021-05-25')).toBeUndefined();
    expect(dated('BMW R 1250 GS on 05-25-2021')).toBeUndefined();
    const last = model.yearTo;
    expect(dated(`BMW R 1250 GS - EICMA ${last}`)).toBeUndefined();
    expect(dated(`BMW R 1250 GS - EICMA ${last - 1}`)).toBeDefined();
  });

  it('no confunde la marca ni la cilindrada con un detalle o un año', () => {
    const named = (brand: string, name: string, title: string) =>
      choosePhoto(images(title), {
        ...model,
        brand,
        name,
        siblings: [],
      })?.title;
    expect(named('QJMotor', 'SRK 700', 'QJMotor SRK 700')).toBeDefined();
    expect(
      named('Harley-Davidson', 'Low Rider', 'Harley-Davidson Low Rider'),
    ).toBeDefined();
    expect(named('Yamaha', 'XV1900', 'Yamaha XV1900')).toBeDefined();
  });

  it.each(['AB12 CDE', 'A123_BCD', '0000 BBB'])(
    'no publica una matrícula escrita en el título: %s',
    (plate) => {
      expect(chosen(`BMW R 1250 GS (${plate}) - May 2026`, 'BMW R1250GS')).toBe(
        'BMW R1250GS',
      );
    },
  );

  it('prefiere la moto entera a un detalle', () => {
    expect(chosen('BMW R 1250 GS engine', 'BMW R1250GS')).toBe('BMW R1250GS');
  });
});

describe('findPhotos', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const bike = (name: string): Bike => ({
    id: name.toLowerCase(),
    brand: 'Honda',
    model: name,
    yearFrom: 2015,
    yearTo: 2020,
    fuel: 'gasoline',
    specs: {},
    sources: [],
  });
  const page = (title: string) => ({
    title: `File:${title}.jpg`,
    imageinfo: [
      {
        thumburl: `https://upload.wikimedia.org/${title}.jpg`,
        descriptionurl: 'https://commons.wikimedia.org/x',
        width: 1600,
        height: 900,
        mime: 'image/jpeg',
        extmetadata: {
          Artist: { value: 'Ana' },
          LicenseShortName: { value: 'CC BY 4.0' },
        },
      },
    ],
  });

  it('guarda la foto con su autor, y una ilegible no detiene las demás', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'photos-'));
    const image = await sharp({
      create: { width: 960, height: 540, channels: 3, background: 'red' },
    })
      .jpeg()
      .toBuffer();
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    const reply = (...pages: object[]) => Response.json({ query: { pages } });
    mockFetch({
      'intitle:"AAA"': () => reply(page('Honda AAA')),
      'intitle:"BBB"': () => reply(page('Honda BBB')),
      'intitle:"CCC"': () => reply(),
      'Honda AAA.jpg': () => new Response('no es una imagen'),
      'Honda BBB.jpg': () => new Response(new Uint8Array(image)),
    });
    const photos = {};
    const bikes = ['AAA', 'BBB', 'CCC'].map(bike);
    await findPhotos(bikes, photos, dir, () => {});
    expect(photos).toEqual({
      'HONDA/BBB': {
        file: 'honda-bbb.webp',
        author: 'Ana',
        license: 'CC-BY-4.0',
        sourceUrl: 'https://commons.wikimedia.org/x',
      },
      'HONDA/CCC': null,
    });
    expect(readdirSync(dir)).toEqual(['honda-bbb.webp']);
    expect(warn).toHaveBeenCalledOnce();
  });

  it('una búsqueda que falla no detiene las demás, y un lanzamiento se busca otra vez', async () => {
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    mockFetch({
      'intitle:"AAA"': () => new Response('', { status: 400 }),
      'intitle:"BBB"': () => Response.json({ query: { pages: [] } }),
      'intitle:"CCC"': () => Response.json({ query: { pages: [] } }),
    });
    const photos = {};
    const launch = { ...bike('BBB'), yearFrom: LAST_YEAR, yearTo: LAST_YEAR };
    await findPhotos([bike('AAA'), launch, bike('CCC')], photos, '', () => {});
    expect(photos).toEqual({ 'HONDA/CCC': null });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('da a cada generación su foto, y a las que no tienen, la del modelo', async () => {
    const image = await sharp({
      create: { width: 960, height: 540, channels: 3, background: 'red' },
    })
      .jpeg()
      .toBuffer();
    const { imageinfo, ...rest } = page('2019 Honda AAA');
    const later = {
      ...rest,
      imageinfo: imageinfo.map((info) => ({
        ...info,
        descriptionurl: 'https://commons.wikimedia.org/2019',
      })),
    };
    const fetch = mockFetch({
      'intitle:"AAA"': () =>
        Response.json({ query: { pages: [page('2009 Honda AAA'), later] } }),
      '.jpg': () => new Response(new Uint8Array(image)),
    });
    const generations = [2008, 2013, 2018].map((yearFrom) => ({
      ...bike('AAA'),
      id: `honda-aaa-${yearFrom}`,
      yearFrom,
      yearTo: yearFrom + 4,
    }));
    const photos = {};
    const dir = mkdtempSync(join(tmpdir(), 'photos-'));
    await findPhotos(generations, photos, dir, () => {});
    expect(generations.map((bike) => photoOf(bike, photos)?.file)).toEqual([
      'honda-aaa.webp',
      'honda-aaa.webp',
      'honda-aaa-2018.webp',
    ]);
    // Son una búsqueda y dos descargas, porque la primera foto es también la del modelo.
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('no vuelve a pedir lo ya buscado', async () => {
    const fetch = mockFetch({});
    await findPhotos([bike('AAA')], { 'HONDA/AAA': null }, '', () => {});
    expect(fetch).not.toHaveBeenCalled();
  });
});
