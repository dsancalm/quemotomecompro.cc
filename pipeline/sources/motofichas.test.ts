import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../testing.ts';
import { fetchSheet, fetchSheetPages, toSheet } from './motofichas.ts';

afterEach(() => void vi.unstubAllGlobals());

const sheet = (rows: Record<string, string>) =>
  Object.entries(rows)
    .map(
      ([label, value]) =>
        `<div class="r"><div class="rt">${label}</div><div class="rd">${value} </div></div>`,
    )
    .join('');

describe('fetchSheetPages', () => {
  it('separa el año de la versión y descarta lo que no es una moto conocida', async () => {
    const url = 'https://www.motofichas.com/marcas';
    mockFetch({
      sitemap: () =>
        new Response(
          [
            `${url}/honda/sh125i-2020`,
            `${url}/honda/sh-mode-125`,
            `${url}/naked/125`,
            `${url}/honda`,
          ]
            .map((loc) => `<loc>${loc}</loc>`)
            .join(''),
        ),
    });
    const pages = await fetchSheetPages();
    expect(pages).toMatchObject([
      { brand: 'Honda', year: 2020, url: `${url}/honda/sh125i-2020` },
      { brand: 'Honda', url: `${url}/honda/sh-mode-125` },
    ]);
    expect(pages[1]?.names).toContain('125MODESH');
  });
});

describe('toSheet', () => {
  it('lee año, cilindrada y asiento', async () => {
    mockFetch({
      motofichas: () =>
        new Response(
          sheet({
            'Año: ': '2020',
            'Cilindrada exacta: ': '1.254 cc',
            'Altura de asiento': '799 mm',
          }),
        ),
    });
    expect(await fetchSheet('https://www.motofichas.com/x')).toEqual({
      year: 2020,
      displacementCc: 1254,
      seatHeightMm: 799,
    });
  });

  it('no elige entre dos alturas: son versiones o ajustes distintos', () => {
    expect(toSheet(sheet({ 'Altura de asiento': '850 / 870 mm' }))).toEqual({});
  });
});
