import { expect, it } from 'vitest';
import type { IndexedBike } from '~/catalog/schema';
import { rankByWeights, sortBy } from './ranking';

const bike = (
  model: string,
  specs: IndexedBike['specs'],
  rest: Partial<IndexedBike> = {},
): IndexedBike => ({
  id: `${model}-${rest.yearFrom ?? 2020}`,
  brand: 'Yamaha',
  model,
  yearFrom: 2020,
  yearTo: 2026,
  fuel: 'gasoline',
  specs,
  registrations: 100,
  ...rest,
});
const ids = (bikes: IndexedBike[]) => bikes.map(({ id }) => id);

it('en peso gana la más ligera y en potencia, la más potente', () => {
  const bikes = [
    bike('pesada', { weightKg: 250, powerKw: 100 }),
    bike('ligera', { weightKg: 150, powerKw: 50 }),
  ];
  expect(ids(rankByWeights(bikes, { peso: 100 }))[0]).toBe('ligera-2020');
  expect(ids(rankByWeights(bikes, { potencia: 100 }))[0]).toBe('pesada-2020');
});

// Si se puntuara por puestos, la Z900, con 30.000 unidades, quedaría detrás de motos más potentes que
// apenas se venden.
it('en ventas cuenta la cantidad y no solo el puesto', () => {
  const bikes = [
    bike('superventas', { powerKw: 92 }, { registrations: 30_000 }),
    bike('rara', { powerKw: 154 }, { registrations: 500 }),
    bike('normal', { powerKw: 70 }, { registrations: 400 }),
  ];
  expect(ids(rankByWeights(bikes, { ventas: 60, potencia: 40 }))[0]).toBe(
    'superventas-2020',
  );
});

// Si la puntuación fuera proporcional a las ventas, la segunda más vendida puntuaría casi como una que
// no se vende.
it('la más vendida no gana solo por sus ventas a otra popular y mucho más potente', () => {
  const bikes = [
    bike('lider', { powerKw: 40 }, { registrations: 100_000 }),
    bike('equilibrada', { powerKw: 92 }, { registrations: 25_000 }),
    bike('rara', { powerKw: 60 }, { registrations: 1 }),
  ];
  expect(ids(rankByWeights(bikes, { ventas: 60, potencia: 40 }))[0]).toBe(
    'equilibrada-2020',
  );
});

// La lista «Para gente alta» premia el asiento alto, al revés que las demás.
it('un peso negativo premia lo contrario', () => {
  const bikes = [
    bike('baja', { seatHeightMm: 780 }),
    bike('alta', { seatHeightMm: 900 }),
  ];
  expect(ids(rankByWeights(bikes, { asiento: -40 }))[0]).toBe('alta-2020');
});

it('sin alguno de los datos va detrás, aunque los demás sean los mejores', () => {
  const bikes = [
    bike('sin-peso', { powerKw: 200 }),
    bike('completa', { powerKw: 40, weightKg: 200 }),
  ];
  expect(ids(rankByWeights(bikes, { potencia: 90, peso: 10 }))).toEqual([
    'completa-2020',
    'sin-peso-2020',
  ]);
});

// Si no, las 12 mejores serían varias generaciones de las mismas motos.
// La lista promete que las motos sin alguno de los datos van al final.
it('una segunda generación con todos los datos va antes que una moto sin ellos', () => {
  const bikes = [
    bike('sin dato', {}, { registrations: 90_000 }),
    bike('completa', { powerKw: 92 }),
    bike('completa', { powerKw: 80 }, { yearFrom: 2010 }),
  ];
  expect(ids(rankByWeights(bikes, { ventas: 60, potencia: 40 }))).toEqual([
    'completa-2020',
    'completa-2010',
    'sin dato-2020',
  ]);
});

it('primero va una generación de cada modelo', () => {
  const bikes = [
    bike('MT-07', { powerKw: 90 }, { yearFrom: 2021 }),
    bike('MT-07', { powerKw: 80 }, { yearFrom: 2014 }),
    bike('Z650', { powerKw: 50 }),
  ];
  expect(ids(rankByWeights(bikes, { potencia: 100 }))).toEqual([
    'MT-07-2021',
    'Z650-2020',
    'MT-07-2014',
  ]);
});

it('al ordenar por un dato, desempata la más matriculada y las que no lo tienen van al final', () => {
  const bikes = [
    bike('sin-dato', {}),
    bike('rara', { weightKg: 180 }, { registrations: 5 }),
    bike('popular', { weightKg: 180 }, { registrations: 9000 }),
    bike('ligera', { weightKg: 120 }),
  ];
  expect(ids(sortBy(bikes, 'peso'))).toEqual([
    'ligera-2020',
    'popular-2020',
    'rara-2020',
    'sin-dato-2020',
  ]);
});
