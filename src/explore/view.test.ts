import { expect, it } from 'vitest';
import type { Filters } from './filters';
import { leadingFigure, readView, writeView } from './view';

const preset = { tipo: ['naked'] };

it('una lista sin nada en la dirección usa sus filtros', () => {
  expect(readView('', preset).filters).toBe(preset);
  expect(readView('?orden=peso', preset)).toMatchObject({
    filters: preset,
    order: 'peso',
  });
});

// Sin `todo` en la dirección, al recargar se volverían a aplicar los filtros propios de la lista.
it('quitar todos los filtros de una lista se conserva al recargar', () => {
  const search = writeView({ ...readView('', preset), filters: {} }, preset);
  expect(search).toBe('?todo');
  expect(readView(search, preset).filters).toEqual({});
});

it('lo que se comparte se abre igual', () => {
  const view = {
    query: 'para viajar & dormir',
    filters: { potencia: [50, undefined] as [number, undefined] },
    order: 'precio' as const,
    isTable: true,
  };
  expect(readView(writeView(view))).toEqual(view);
});

it('la dirección solo lleva lo que se ha cambiado', () => {
  expect(writeView(readView('?orden=nada&vista=x', preset), preset)).toBe('');
});

it('cada tarjeta empieza por la cifra que decide el orden', () => {
  expect(leadingFigure('peso', { potencia: 100 })).toBe('weightKg');
  expect(leadingFigure('mejores', { ventas: 50, asiento: -40, peso: 10 })).toBe(
    'seatHeightMm',
  );
  expect(leadingFigure('mejores', { ventas: 100 })).toBeUndefined();
});

// Quien filtra por precio quiere ver el precio, que las tarjetas no enseñan si no se pide.
it('al filtrar por un dato, las tarjetas empiezan por él', () => {
  const potent: Filters = { potencia: [80, undefined] };
  const cheap: Filters = { ...potent, precio: [undefined, 6000] };
  const lead = (filters: Filters, preset?: Filters) =>
    leadingFigure('mejores', { peso: 100 }, filters, preset);
  expect(lead(cheap)).toBe('priceEur');
  expect(lead(cheap, potent)).toBe('priceEur');
  // Los filtros con los que empieza una lista no cambian su cifra.
  expect(lead(potent, { potencia: [80, undefined] })).toBe('weightKg');
  // Los años no son una cifra de la tarjeta.
  expect(lead({ anos: [2020, undefined] })).toBe('weightKg');
  expect(leadingFigure('consumo', {}, cheap)).toBe('consumptionL100Km');
});
