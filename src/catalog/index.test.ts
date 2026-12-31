import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import photos from '../../catalog/photos.json';
import { catalog, isSharedPhoto, photoNotice, photoOrigin } from '.';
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
  ['yamaha-nmax-125-2015', 'Foto de otra versión'],
  ['honda-forza-125-2015', 'Foto de otra versión'],
  ['ducati-diavel-2014', 'Foto de otra generación'],
])('la ficha de %s dice de qué moto es la foto: %s', (id, notice) => {
  const bike = catalog.find((other) => other.id === id);
  expect(bike?.photo).toBeDefined();
  expect(bike && photoNotice(bike)).toBe(notice);
});

// La tarjeta no enseña una moto distinta de la que nombra.
it.each([
  ['yamaha-yzf-r7-1999', 'generation'],
  ['yamaha-yzf-r7-2022', undefined],
  ['yamaha-nmax-125-2015', 'version'],
  ['ducati-diavel-2014', 'generation'],
  ['yamaha-mt-07-2014', undefined],
])('de la foto de %s se sabe si es de otra: %s', (id, origin) => {
  const bike = catalog.find((other) => other.id === id);
  expect(bike?.photo).toBeDefined();
  expect(bike && photoOrigin(bike)).toBe(origin);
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
  const css = readFileSync('src/layouts/tones.css', 'utf8');
  const colorless = Object.entries(cutouts)
    .filter(([, cutout]) => cutout && !css.includes(`.tone-${cutout[6]} {`))
    .map(([file]) => file);
  expect(colorless).toEqual([]);
});

// El fondo cambia con cada moto, y nadie los mira todos antes de publicar.
it('sobre el color de cualquier moto se lee la tinta, y su tono se lee sobre blanco', () => {
  const luminance = (hex: string) => {
    const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
      const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const contrast = (one: string, other: string) => {
    const [dark = 0, light = 0] = [one, other]
      .map(luminance)
      .toSorted((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  };
  const ink = readFileSync('src/layouts/global.css', 'utf8').match(
    /--color-foreground: (#\w{6})/,
  )?.[1];
  const css = readFileSync('src/layouts/tones.css', 'utf8');
  const tones = [
    ...css.matchAll(
      /\.tone-(\w+) \{\s+--stage: (#\w{6});\s+--paint: (#\w{6})/g,
    ),
  ];
  expect(tones).toHaveLength(26);
  const unreadable = tones
    .filter(
      ([, , stage = '', paint = '']) =>
        contrast(stage, ink ?? '') < 7 || contrast(paint, '#ffffff') < 4.5,
    )
    .map(([, name]) => name);
  expect(unreadable).toEqual([]);
});
