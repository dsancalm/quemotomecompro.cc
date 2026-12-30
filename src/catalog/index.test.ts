import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import photos from '../../catalog/photos.json';
import { catalog, isSharedPhoto, photoNotice } from '.';
import cutouts from './cutouts.json';

it('avisa de toda foto repetida, aunque esté guardada con dos nombres', () => {
  const silent = [...Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl)]
    .filter(([source, bikes]) => source && bikes.length > 1)
    .flatMap(([, bikes]) => bikes)
    .filter((bike) => !isSharedPhoto(bike));
  expect(silent.map(({ id }) => id)).toEqual([]);
});

// La S 1000 RR de 2019, por ejemplo, se muestra con una foto de 2014.
it('avisa de la foto del modelo que puede ser de otra generación', () => {
  const silent = [
    ...Map.groupBy(catalog, ({ brand, model }) => `${brand} ${model}`).values(),
  ]
    .filter((versions) => versions.length > 1)
    .flat()
    .filter(
      (bike) =>
        bike.photo &&
        !(photos as Record<string, unknown>)[bike.id] &&
        !isSharedPhoto(bike),
    );
  expect(silent.map(({ id }) => id)).toEqual([]);
});

// Quien compara el aspecto de dos generaciones se llevaría una idea falsa.
it.each([
  ['yamaha-yzf-r1-2015', 'Foto del modelo de 1998'],
  ['yamaha-yzf-r1-1998', undefined],
  ['honda-forza-125-2015', 'Foto de otra versión'],
  ['ducati-diavel-2014', 'Foto de otra generación'],
])('la ficha de %s dice de qué moto es la foto: %s', (id, notice) => {
  const bike = catalog.find((other) => other.id === id);
  expect(bike?.photo).toBeDefined();
  expect(bike && photoNotice(bike)).toBe(notice);
});

it('los recortes apoyan las ruedas dentro de la foto', () => {
  const wrong = Object.entries(cutouts as Record<string, number[] | null>)
    .filter(([, cutout]) => {
      if (!cutout) return false;
      const [width = 0, height = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0] = cutout;
      return !(x1 >= 0 && x1 < x2 && x2 <= width && Math.max(y1, y2) <= height);
    })
    .map(([file]) => file);
  expect(wrong).toEqual([]);
});

it('cada recorte tiene un color que existe en la hoja de estilos', () => {
  const css = readFileSync('src/layouts/card.css', 'utf8');
  const colorless = Object.entries(cutouts)
    .filter(([, cutout]) => cutout && !css.includes(`.tone-${cutout[6]}`))
    .map(([file]) => file);
  expect(colorless).toEqual([]);
});
