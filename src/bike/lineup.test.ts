import { expect, it } from 'vitest';
import type { Cutout, IndexedBike } from '~/catalog/schema';
import { flagshipOf, lineUp } from './lineup';

const make = (
  model: string,
  registrations: number,
  {
    file = `${model}.webp`,
    width = 600,
    tilt = 0,
    tone = 'grey' as Cutout[6],
    isShared = undefined as true | undefined,
  } = {},
) =>
  ({
    id: `${model}-${registrations}`,
    brand: 'Honda',
    model,
    yearFrom: 2020,
    yearTo: 2026,
    fuel: 'gasoline',
    specs: { wheelbaseMm: 1400 },
    registrations,
    photo: {
      file,
      cutout: [width, 400, 100, 390, 500, 390 - tilt, tone] as Cutout,
      isShared,
    },
  }) as IndexedBike;

// En la fila se comparan tamaños. Una moto girada parecería más corta de lo que es.
it('la fila a escala solo lleva motos de lado, sin repetir modelo ni foto', () => {
  const row = lineUp(
    [
      make('Hornet', 50),
      make('Hornet', 90, { width: 601 }),
      make('Girada', 100, { tilt: 200 }),
      make('Con piloto', 80, { file: 'kymco-granddink125.webp', width: 602 }),
      make('Otra', 70, { width: 603 }),
      make('Misma foto', 60, { width: 603 }),
    ],
    5,
  );
  expect(row.map(({ id }) => id)).toEqual(['Hornet-90', 'Otra-70']);
});

// La cabecera de la marca toma su color, y con la foto de otra generación enseñaría otra moto.
it('la moto de la marca tiene foto propia, después color y después matriculaciones', () => {
  const ajena = make('Ajena', 900, { tone: 30, isShared: true });
  const gris = make('Gris', 500);
  const roja = make('Roja', 90, { tone: 30 });
  const azul = make('Azul', 200, { tone: 270 });
  const nitida = make('Nítida', 10, { tone: 15, width: 900 });
  expect(flagshipOf([ajena, gris, roja, azul])?.model).toBe('Azul');
  expect(flagshipOf([azul, nitida])?.model).toBe('Nítida');
  expect(flagshipOf([ajena, gris])?.model).toBe('Gris');
  expect(flagshipOf([make('Pequeña', 5, { width: 200 })])).toBeUndefined();
});
