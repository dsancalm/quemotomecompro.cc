import { expect, it } from 'vitest';
import { catalog, isSharedPhoto } from '.';

it('avisa de toda foto repetida, aunque esté guardada con dos nombres', () => {
  const silent = [...Map.groupBy(catalog, ({ photo }) => photo?.sourceUrl)]
    .filter(([source, bikes]) => source && bikes.length > 1)
    .flatMap(([, bikes]) => bikes)
    .filter((bike) => !isSharedPhoto(bike));
  expect(silent.map(({ id }) => id)).toEqual([]);
});
