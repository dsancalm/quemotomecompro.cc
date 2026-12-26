import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../testing.ts';
import { searchImages, toImage, toSpdx } from './commons.ts';

afterEach(() => void vi.unstubAllGlobals());

const page = (title: string, info = {}, meta = {}) => ({
  title: `File:${title}`,
  imageinfo: [
    {
      thumburl: `https://upload.wikimedia.org/${title}`,
      descriptionurl: `https://commons.wikimedia.org/wiki/File:${title}`,
      width: 1600,
      height: 1000,
      mime: 'image/jpeg',
      extmetadata: {
        Artist: { value: '<a href="//x">Ana &amp; Luis</a>' },
        LicenseShortName: { value: 'CC BY-SA 4.0' },
        ...meta,
      },
      ...info,
    },
  ],
});

describe('toSpdx', () => {
  it.each([
    ['CC BY-SA 4.0', 'CC-BY-SA-4.0'],
    ['CC BY 2.0', 'CC-BY-2.0'],
    ['CC BY-SA 3.0 de', 'CC-BY-SA-3.0-DE'],
    ['CC0', 'CC0-1.0'],
    ['Public domain', 'PDM-1.0'],
  ])('%s', (name, spdx) => {
    expect(toSpdx(name)).toBe(spdx);
  });

  it.each(['CC BY-NC 2.0', 'CC BY-ND 4.0', 'GFDL', 'Fair use', ''])(
    'rechaza «%s», que no deja publicar una versión adaptada',
    (name) => expect(toSpdx(name)).toBeUndefined(),
  );
});

describe('toImage', () => {
  it('guarda la atribución sin HTML', () => {
    expect(toImage(page('a.jpg'))).toEqual({
      title: 'a',
      author: 'Ana & Luis',
      license: 'CC-BY-SA-4.0',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:a.jpg',
      thumbUrl: 'https://upload.wikimedia.org/a.jpg',
    });
  });

  it.each([
    ['Ana, &lt; mailto:ana@x.es &gt;', 'Ana'],
    ['ana@x.es (Ana Ruiz)', 'Ana Ruiz'],
    ['No machine-readable author provided. Ana assumed (based on x).', 'Ana'],
    ['HORURUN@SRV250', 'HORURUN@SRV250'],
  ])('de «%s» publica solo el nombre', (value, author) => {
    const image = toImage(page('a.jpg', {}, { Artist: { value } }));
    expect(image?.author).toBe(author);
  });

  it.each([
    ['sin autor', {}, { Artist: { value: '' } }],
    ['sin licencia libre', {}, { LicenseShortName: { value: 'GFDL' } }],
    ['demasiado pequeña', { width: 400, height: 300 }, {}],
    ['vertical', { width: 1000, height: 1600 }, {}],
    ['de autor desconocido', {}, { Artist: { value: 'Unknown author' } }],
    ['con una persona', {}, { Restrictions: { value: 'personality' } }],
    ['que es un vídeo', { mime: 'video/webm' }, {}],
  ])('descarta una foto %s', (_, info, meta) => {
    expect(toImage(page('a.jpg', info, meta))).toBeUndefined();
  });

  it('una foto que no está en Commons no es libre', () => {
    expect(toImage({ title: 'File:a.jpg' })).toBeUndefined();
  });
});

describe('searchImages', () => {
  it('exige cada palabra del modelo y respeta el orden de la búsqueda', async () => {
    const fetch = mockFetch({
      'commons.wikimedia.org': () =>
        Response.json({
          query: {
            pages: [
              { ...page('Segunda.jpg'), index: 2 },
              { ...page('Primera.jpg'), index: 1 },
            ],
          },
        }),
    });
    const images = await searchImages('Honda XL750 Transalp');
    expect(images.map(({ title }) => title)).toEqual(['Primera', 'Segunda']);
    const url = new URL(String(fetch.mock.calls[0]?.[0]));
    expect(url.searchParams.get('gsrsearch')).toBe(
      'intitle:"Honda" intitle:"XL750" intitle:"Transalp" filetype:bitmap',
    );
  });

  it('sin resultados no hay foto', async () => {
    mockFetch({ 'commons.wikimedia.org': () => Response.json({}) });
    expect(await searchImages('Honda Nada')).toEqual([]);
  });
});
