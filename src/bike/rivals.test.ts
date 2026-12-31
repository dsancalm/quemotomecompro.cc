import { describe, expect, it } from 'vitest';
import type { Bike } from '~/catalog/schema';
import { rivalsOf } from './rivals';

const bike = (brand: string, data: Partial<Bike> = {}): Bike => ({
  id: brand.toLowerCase(),
  brand,
  model: 'X',
  yearFrom: 2010,
  yearTo: 2020,
  fuel: 'gasoline',
  specs: { displacementCc: 650, powerKw: 50, weightKg: 190 },
  photo: {
    file: 'x.webp',
    author: 'A',
    license: 'CC0-1.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:X.jpg',
  },
  sources: [
    { name: 'RDW', url: 'https://opendata.rdw.nl/', license: 'CC0-1.0' },
  ],
  ...data,
});
const own = bike('Yamaha');
const brandsFor = (peers: Bike[]) =>
  rivalsOf(own, peers).map(({ brand }) => brand);

describe('rivalsOf', () => {
  it('pone delante la que más se parece', () => {
    const big = bike('Honda', {
      specs: { displacementCc: 750, powerKw: 60, weightKg: 205 },
    });
    expect(brandsFor([big, bike('Suzuki')])).toEqual(['Suzuki', 'Honda']);
  });

  it('no propone la propia marca, una sin foto ni otra que no se vendía entonces', () => {
    const { photo, ...withoutPhoto } = bike('BMW');
    expect(
      brandsFor([
        bike('Yamaha', { id: 'otra' }),
        withoutPhoto,
        bike('KTM', { yearFrom: 2021, yearTo: 2024 }),
        bike('Ducati', { yearFrom: 2000, yearTo: 2009 }),
      ]),
    ).toEqual([]);
  });

  // Sin este límite, la más parecida a la MT-07 de 2014 sería una Monster que dejó de venderse ese año.
  it('no propone la que solo coincidió con ella al final de su vida', () => {
    expect(
      brandsFor([
        bike('Ducati', { yearFrom: 2004, yearTo: 2010 }),
        bike('BMW', { yearFrom: 2020, yearTo: 2026 }),
        // De los seis años que se vendió, coincidieron tres.
        bike('KTM', { yearFrom: 2018, yearTo: 2023 }),
        bike('Honda', { yearFrom: 1990, yearTo: 2026 }),
      ]),
    ).toEqual(['KTM', 'Honda']);
  });

  it('enseña una por marca, para que haya donde elegir', () => {
    expect(
      brandsFor([bike('Honda'), bike('Honda', { id: 'h2' }), bike('Suzuki')]),
    ).toEqual(['Honda', 'Suzuki']);
  });

  it('enseña cuatro como mucho, que son las que caben en una fila', () => {
    const peers = ['Honda', 'Suzuki', 'KTM', 'BMW', 'Ducati'];
    expect(brandsFor(peers.map((brand) => bike(brand)))).toEqual(
      peers.slice(0, 4),
    );
  });

  it('entre dos iguales gana la más matriculada', () => {
    expect(
      brandsFor([bike('Benelli'), bike('Honda', { registrations: 20_000 })]),
    ).toEqual(['Honda', 'Benelli']);
  });

  it('una moto con datos de menos no pasa por ser la más parecida', () => {
    const partial = bike('Benelli', {
      specs: { displacementCc: 650, weightKg: 190 },
    });
    expect(brandsFor([partial, bike('Honda')])).toEqual(['Honda', 'Benelli']);
  });

  it('no llama parecida a la que solo comparte un dato con ella', () => {
    const known = bike('Benelli', { specs: { displacementCc: 650 } });
    expect(brandsFor([known])).toEqual([]);
  });

  it('una de 50 no compite con una de 1000, ni otra de la que no se sabe nada', () => {
    const small = bike('Aprilia', {
      specs: { displacementCc: 50, powerKw: 50, weightKg: 190 },
    });
    expect(brandsFor([small, bike('Benelli', { specs: {} })])).toEqual([]);
    // Una moto de 900 tampoco compite con una de 650, pero una de 800 sí.
    const larger = [900, 800].map((displacementCc) =>
      bike(`De ${displacementCc}`, {
        specs: { displacementCc, powerKw: 50, weightKg: 190 },
      }),
    );
    expect(brandsFor(larger)).toEqual(['De 800']);
  });

  // Con la Ultra Classic salía la Spyder, que tiene tres ruedas.
  it('una de tres ruedas solo se compara con otras de tres ruedas', () => {
    const trike = bike('Piaggio', { id: 'piaggio-mp3-500-2010' });
    expect(brandsFor([trike])).toEqual([]);
    expect(
      rivalsOf(trike, [
        own,
        bike('Peugeot', { id: 'peugeot-metropolis-2013' }),
      ]).map(({ brand }) => brand),
    ).toEqual(['Peugeot']);
  });

  // Casi ninguna eléctrica tiene la potencia o el peso, y con esos datos no habría motos parecidas.
  it('compara las eléctricas por velocidad y autonomía', () => {
    const electric = (brand: string, specs: Bike['specs']) =>
      bike(brand, { fuel: 'electric', specs });
    const sizeOf = (wheelbaseMm: number) => ({ wheelbaseMm });
    const scooter = { topSpeedKmh: 90, rangeKm: 100, ...sizeOf(1350) };
    const names = (specs: Bike['specs'], peers: Bike[]) =>
      rivalsOf(electric('Zero', specs), peers).map(({ brand }) => brand);
    const similar = electric('Silence', { ...scooter, topSpeedKmh: 95 });
    const fast = electric('Energica', { ...scooter, topSpeedKmh: 200 });
    // Con la misma autonomía hay motos de 70 km/h y de 200, por lo que se debe saber la velocidad.
    const unknown = electric('Volta', { rangeKm: 100, ...sizeOf(1350) });
    expect(names(scooter, [fast, unknown, similar])).toEqual(['Silence']);
    // Si la velocidad que falta es la de la propia moto, basta con la autonomía y el tamaño.
    expect(names(unknown.specs, [similar])).toEqual(['Silence']);
    expect(names(sizeOf(1350), [similar])).toEqual([]);
  });
});
