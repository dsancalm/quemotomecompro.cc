import { describe, expect, it } from 'vitest';
import { brandInName, canonicalBrand, squash } from './brands.ts';
import { resolveModel, withoutBrand } from './models.ts';

describe('marcas', () => {
  it('reconoce la misma marca escrita de otra forma en cada registro', () => {
    expect(['HARLEY DAVIDSON', 'Harley-Davidson'].map(canonicalBrand)).toEqual([
      'Harley-Davidson',
      'Harley-Davidson',
    ]);
  });

  it('un título empieza por la marca, aunque tenga dos palabras', () => {
    expect(brandInName('Moto Guzzi V7')).toBe('Moto Guzzi');
    expect(brandInName('Rotax 450')).toBeUndefined();
  });

  it('un acento no hace otro modelo', () => {
    expect(squash('Café Racer')).toBe(squash('CAFE RACER'));
  });
});

describe('withoutBrand', () => {
  it('quita la marca repetida y respeta cómo está escrito el modelo', () => {
    expect(withoutBrand('Moto Guzzi', 'Moto  Guzzi Le Mans')).toBe('Le Mans');
  });

  it('no deja vacía una denominación que es solo la marca', () => {
    expect(withoutBrand('Honda', 'HONDA')).toBe('HONDA');
  });
});

describe('resolveModel', () => {
  it('sabe el tipo de una moto aunque ninguna regla la nombre', () => {
    expect(resolveModel('Next', 'NX2 125I', 2025)).toMatchObject({
      category: 'scooter',
      known: false,
    });
    expect(resolveModel('Next', 'NX9', 2025)).not.toHaveProperty('category');
  });

  it('convierte un código de homologación en el nombre que se vende', () => {
    expect(resolveModel('Yamaha', 'MTN690-U', 2023)).toEqual({
      name: 'MT-07',
      category: 'naked',
      known: true,
    });
  });

  it.each([
    ['Ducati', 'M4', 916, 'Monster S4'],
    ['Ducati', 'MULTISTRADA V4 S RADAR', 890, 'Multistrada V2 S'],
    ['Ducati', 'MULTISTRADA V4 S RADAR', 1158, 'Multistrada V4 S'],
    ['Triumph', 'STREET TRIPLE S - A2L', 660, 'Street Triple S A2'],
    ['Triumph', 'STREET TRIPLE S', 765, 'Street Triple S'],
    ['Derbi', 'BOULEVARD 151 4T', 151, 'Boulevard 150'],
  ])(
    'la cilindrada distingue dos motos con el mismo nombre: %s %s de %d cc',
    (brand, raw, cc, name) => {
      expect(resolveModel(brand, raw, 2018, cc).name).toBe(name);
    },
  );

  it('una regla de cross no se queda con la enduro que lleva una letra más', () => {
    expect(resolveModel('Honda', 'CRF250RX', 2020)).toMatchObject({
      name: 'CRF250RX',
      category: 'enduro',
    });
  });

  it('sin regla limpia la variante de frenos y carnet, que no es otra moto', () => {
    expect(resolveModel('Lexmoto', 'ASSAULT 125 ABS E5', 2022)).toEqual({
      name: 'ASSAULT 125',
      known: false,
    });
  });
});
