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

function rowFor(label: string, bikes: IndexedBike[]) {
  render(<ComparisonTable result={compare(bikes)} baseUrl="/" />);
  return screen.getByRole('row', { name: new RegExp(`^${label}`) });
}

it('con dos ganadoras casi empatadas no dice que menos potencia es mejor', () => {
  const row = rowFor('Potencia', [
    bike('A', { powerKw: 147 }),
    bike('B', { powerKw: 141 }),
    bike('C', { powerKw: 149 }),
  ]);
  expect(within(row).getAllByText('(la mejor)')).toHaveLength(2);
  expect(row.textContent).not.toContain('Menos es mejor');
});

it('avisa de que en el peso gana la que menos pesa', () => {
  const row = rowFor('Peso en orden de marcha', [
    bike('A', { weightKg: 180 }),
    bike('B', { weightKg: 220 }),
  ]);
  expect(row.textContent).toContain('Menos es mejor');
});

it('dibuja la autonomía estimada con la misma cifra que enseña', () => {
  const row = rowFor('Autonomía', [
    bike('A', { rangeKm: 150 }),
    bike('B', { tankL: 15, consumptionL100Km: 5 }),
  ]);
  expect(row.textContent).not.toContain('Menos es mejor');
  const bars = [...row.querySelectorAll('rect')];
  expect(bars.map((bar) => bar.getAttribute('width'))).toEqual(['50', '100']);
});

it('distingue por los años dos generaciones del mismo modelo', () => {
  const row = rowFor('Potencia', [
    bike('MT-09', { powerKw: 85 }, 2013),
    bike('MT-09', { powerKw: 87 }, 2021),
  ]);
  const names = within(row)
    .getAllByRole('cell')
    .map((cell) => cell.dataset.model);
  expect(names).toEqual(['MT-09 2013-2016', 'MT-09 2021-2024']);
});
