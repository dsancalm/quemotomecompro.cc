import { expect, it } from 'vitest';
import { catalog, isSharedPhoto } from '.';
import cutouts from './cutouts.json';

it('avisa de toda foto repetida, aunque esté guardada con dos nombres', () => {
  const silent = [...Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl)]
    .filter(([source, bikes]) => source && bikes.length > 1)
    .flatMap(([, bikes]) => bikes)
    .filter((bike) => !isSharedPhoto(bike));
  expect(silent.map(({ id }) => id)).toEqual([]);
});

it('los recortes son de fotos del catálogo y apoyan las ruedas dentro de la foto', () => {
  const files = new Set(catalog.map(({ photo }) => photo?.file));
  const wrong = Object.entries(cutouts as Record<string, number[] | null>)
    .filter(([file, cutout]) => {
      if (!files.has(file)) return true;
      if (!cutout) return false;
      const [width = 0, height = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0] = cutout;
      return !(x1 >= 0 && x1 < x2 && x2 <= width && Math.max(y1, y2) <= height);
    })
    .map(([file]) => file);
  expect(wrong).toEqual([]);
});
