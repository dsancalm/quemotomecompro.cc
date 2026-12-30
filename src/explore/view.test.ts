import { expect, it } from 'vitest';
import { leadingFigure, readView, writeView } from './view';

const preset = { tipo: ['naked'] };

it('una lista sin nada en la dirección usa sus filtros', () => {
  expect(readView('', preset).filters).toBe(preset);
  expect(readView('?orden=peso', preset)).toMatchObject({
    filters: preset,
    order: 'peso',
  });
});

// Sin esta marca, quitar todos los filtros de una lista los volvería a poner al recargar.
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

it('lo que no se ha cambiado no ensucia la dirección', () => {
  expect(writeView(readView('?orden=nada&vista=x', preset), preset)).toBe('');
});

it('cada tarjeta empieza por la cifra que decide el orden', () => {
  expect(leadingFigure('peso', { potencia: 100 })).toBe('weightKg');
  expect(leadingFigure('mejores', { ventas: 50, asiento: -40, peso: 10 })).toBe(
    'seatHeightMm',
  );
  expect(leadingFigure('mejores', { ventas: 100 })).toBeUndefined();
});
