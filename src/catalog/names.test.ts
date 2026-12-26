import { describe, expect, it } from 'vitest';
import { photoAuthor, photoTitle, versionOf } from './names';

describe('versionOf', () => {
  it('un solo año no se escribe como intervalo', () => {
    expect(versionOf({ yearFrom: 2014, yearTo: 2014, specs: {} })).toBe('2014');
  });

  it('distingue dos fichas del mismo modelo y años, que si no tendrían igual título', () => {
    const years = { yearFrom: 2019, yearTo: 2023 };
    expect(versionOf({ ...years, specs: { displacementCc: 125 } })).not.toBe(
      versionOf({ ...years, specs: { displacementCc: 278 } }),
    );
  });
});

describe('photoTitle', () => {
  it('saca el título legible del enlace a Commons', () => {
    expect(
      photoTitle(
        'https://commons.wikimedia.org/wiki/File:BMW_R_1200_C%2C_N%C3%BCrburgring.v2.jpg',
      ),
    ).toBe('BMW R 1200 C, Nürburgring.v2');
  });
});

describe('photoAuthor', () => {
  it('acredita a la persona, sin los enlaces que arrastra su firma', () => {
    expect(photoAuthor('PekePON ( talk )')).toBe('PekePON');
    expect(photoAuthor('Spinnanz ( talk ) ( Uploads )')).toBe('Spinnanz');
    expect(photoAuthor('User:Lightburst')).toBe('Lightburst');
    expect(photoAuthor('https://commons.wikimedia.org/wiki/User:Flyz1')).toBe(
      'Flyz1',
    );
    expect(
      photoAuthor(
        'base of this picture is the file named above by Benutzer:Priwo',
      ),
    ).toBe('Priwo');
    expect(photoAuthor('Ana (Madrid)')).toBe('Ana (Madrid)');
  });
});
