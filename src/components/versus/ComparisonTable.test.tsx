// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { loadOf } from '~/bike/figures';
import type { IndexedBike } from '~/catalog/schema';
import { compare } from '~/search/compare';
import ComparisonTable from './ComparisonTable';

afterEach(cleanup);

const bike = (
  model: string,
  specs: IndexedBike['specs'],
  yearFrom = 2015,
): IndexedBike => ({
  id: `${model}-${yearFrom}`,
  brand: 'Yamaha',
  model,
  yearFrom,
  yearTo: yearFrom + 3,
  fuel: 'gasoline',
  specs,
});

const notesOf = (label: string, bikes: IndexedBike[]) => {
  render(<ComparisonTable {...compare(bikes)} />);
  const row = screen.getByRole('row', { name: new RegExp(`^${label}`) });
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.querySelector('.note')?.textContent?.trim());
};

// En potencia destaca la cifra más alta y en peso, la más baja. Si se confundieran, la tabla
// aconsejaría lo contrario.
it('señala la más potente y la más ligera', () => {
  const bikes = [
    bike('A', { powerKw: 70, weightKg: 180 }),
    bike('B', { powerKw: 90, weightKg: 220 }),
  ];
  expect(notesOf('Potencia', bikes)).toEqual(['−27 CV', 'La mejor']);
  cleanup();
  expect(notesOf('Peso en orden de marcha', bikes)).toEqual([
    'La mejor',
    '+40 kg',
  ]);
});

// Dos «La mejor» con cifras distintas parecerían un error.
it('a las casi iguales las llama empate y explica cuándo lo hay', () => {
  const bikes = [147, 141, 149].map((powerKw, index) =>
    bike(`M${index}`, { powerKw }),
  );
  expect(notesOf('Potencia', bikes)).toEqual(['Empate', '−11 CV', 'Empate']);
  expect(screen.getByText(/no pasa del 3 %/)).toBeTruthy();
  cleanup();
  // Si empatan todas, tampoco gana ninguna.
  expect(
    notesOf('Peso en orden', [
      bike('A', { weightKg: 183 }),
      bike('B', { weightKg: 186 }),
    ]),
  ).toEqual(['Empate', 'Empate']);
});

it('distingue por los años dos generaciones del mismo modelo', () => {
  render(
    <ComparisonTable
      {...compare([bike('MT-09', {}, 2013), bike('MT-09', {}, 2021)])}
    />,
  );
  const names = screen
    .getAllByRole('columnheader')
    .map(({ textContent }) => textContent);
  expect(names).toEqual(['Yamaha MT-09 2013–2016', 'Yamaha MT-09 2021–2024']);
});

it('marca las filas en las que ninguna moto se distingue', () => {
  render(
    <ComparisonTable
      {...compare([
        bike('A', { powerKw: 70, tankL: 17, seatHeightMm: 800 }),
        bike('B', { powerKw: 90, tankL: 17 }),
      ])}
    />,
  );
  const isSame = (label: string) =>
    screen.getByRole('row', { name: new RegExp(`^${label}`) }).dataset.same;
  expect(isSame('Depósito')).toBe('true');
  expect(isSame('Potencia')).toBe('false');
  // Que falte un dato no quiere decir que las motos sean distintas.
  expect(isSame('Altura del asiento')).toBe('true');
});

// La cifra y su unidad se separan para que la señal no quede sola en otra línea. Al separarlas no
// se debe perder ningún carácter.
it('escribe entero cada dato, con unidad, con paréntesis o sin cifra', () => {
  render(
    <ComparisonTable
      {...compare([
        bike('A', { powerKw: 92.2, priceEur: 10599, cylinders: 4 }),
        bike('B', { powerKw: 54, consumptionL100Km: 4.3 }),
      ])}
    />,
  );
  const cells = screen.getAllByRole('cell').map((cell) => cell.textContent);
  for (const text of [
    '125 CV (92,2 kW) La mejor',
    '73 CV (54 kW) −52 CV',
    '10.599 €',
    '4,3 l/100 km',
    '4',
  ])
    expect(cells).toContain(text);
});

// Una fila con un solo dato no compara nada, y con motos poco documentadas hay más de esas que de las otras.
it('aparta los datos que solo constan de una moto y dice cuántos son', () => {
  render(
    <ComparisonTable
      {...compare([
        bike('A', { powerKw: 70, tankL: 17, seatHeightMm: 800 }),
        bike('B', { powerKw: 90 }),
      ])}
    />,
  );
  const aside = screen
    .getByText('Ver 2 datos que solo constan de una moto')
    .closest('details');
  expect(aside?.textContent).toMatch(/Altura del asiento.*Depósito/);
  expect(aside?.textContent).toContain('Sin dato');
  expect(aside?.textContent).not.toContain('Potencia');
});

it('calcula los kilos que mueve cada caballo', () => {
  expect(
    notesOf('Peso por caballo', [
      bike('A', { powerKw: 73.55, weightKg: 200 }),
      bike('B', { powerKw: 36.77, weightKg: 150 }),
    ]),
  ).toEqual(['La mejor', '+1 kg/CV']);
  cleanup();
  // Sin el peso o la potencia de alguna, no se sabe cuál es la mejor.
  expect(
    notesOf('Peso por caballo', [
      bike('A', { powerKw: 73.55, weightKg: 200 }),
      bike('B', { powerKw: 36.77, weightKg: 150 }),
      bike('C', { powerKw: 50 }),
    ]),
  ).toEqual([undefined, undefined, undefined]);
});

// A una eléctrica no se le aplica el consumo, y la de gasolina no puede empatar con ella.
it('no declara empate con una moto a la que no se le aplica el dato', () => {
  const electric = { ...bike('E', { powerKw: 40 }), fuel: 'electric' as const };
  expect(
    notesOf('Consumo', [bike('A', { consumptionL100Km: 4 }), electric]),
  ).toEqual([undefined, undefined]);
});

// La ficha y el mapa dividen entre los CV que se leen. Con los exactos, aquí saldría otra cifra.
it('el peso por caballo es el mismo que en la ficha', () => {
  const light = bike('A', { powerKw: 11, weightKg: 128 });
  render(<ComparisonTable {...compare([light, bike('B', { powerKw: 70 })])} />);
  const row = screen.getByRole('row', { name: /^Peso por caballo/ });
  expect(row.textContent).toContain(`${loadOf(light)?.value} kg/CV`);
});
