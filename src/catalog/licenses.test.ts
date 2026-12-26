import { describe, expect, it } from 'vitest';
import { describeLicense } from './licenses.ts';

describe('describeLicense', () => {
  it.each([
    ['CC-BY-SA-4.0', 'CC BY-SA 4.0', 'licenses/by-sa/4.0/'],
    ['CC-BY-3.0-DE', 'CC BY 3.0 DE', 'licenses/by/3.0/de/'],
    ['CC0-1.0', 'dominio público', 'publicdomain/zero/1.0/'],
    ['PDM-1.0', 'dominio público', 'publicdomain/mark/1.0/'],
  ])('%s enlaza su texto', (license, name, path) => {
    expect(describeLicense(license)).toEqual({
      name,
      url: `https://creativecommons.org/${path}`,
    });
  });

  it('una condición de uso que no es una licencia va sin enlace', () => {
    expect(describeLicense('Cita con enlace')).toEqual({
      name: 'Cita con enlace',
    });
  });
});
