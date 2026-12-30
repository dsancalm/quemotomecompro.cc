// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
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

const bestOf = (label: string, bikes: IndexedBike[]) => {
  render(<ComparisonTable {...compare(bikes)} />);
  const row = screen.getByRole('row', { name: new RegExp(`^${label}`) });
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent?.includes('(la mejor)'));
};

// En potencia destaca la cifra más alta y en peso, la más baja. Si se confundieran, la tabla
// aconsejaría lo contrario.
it('señala la más potente y la más ligera', () => {
  const bikes = [
    bike('A', { powerKw: 70, weightKg: 180 }),
    bike('B', { powerKw: 90, weightKg: 220 }),
  ];
  expect(bestOf('Potencia', bikes)).toEqual([false, true]);
  cleanup();
  expect(bestOf('Peso en orden de marcha', bikes)).toEqual([true, false]);
});

it('con dos casi empatadas señala las dos', () => {
  const bikes = [147, 141, 149].map((powerKw, index) =>
    bike(`M${index}`, { powerKw }),
  );
  expect(bestOf('Potencia', bikes)).toEqual([true, false, true]);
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
  expect(names).toEqual(['Yamaha MT-09 2013-2016', 'Yamaha MT-09 2021-2024']);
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
    '125 CV (92,2 kW) (la mejor)',
    '73 CV (54 kW)',
    '10.599 €',
    '4,3 l/100 km',
    '4',
    'Sin dato',
  ])
    expect(cells).toContain(text);
});
