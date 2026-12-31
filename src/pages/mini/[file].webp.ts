import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';

/**
 * Fotos reducidas para el buscador, los menús y la barra de comparar, donde miden unos 80 px. Pesan
 * la tercera parte que las de `photos/`.
 */
const WIDTH = 240;
const DIR = 'public/photos';

export const getStaticPaths = () =>
  readdirSync(DIR)
    .filter((file) => file.endsWith('.webp'))
    .map((file) => ({ params: { file: file.slice(0, -'.webp'.length) } }));

export const GET: APIRoute = async ({ params }) =>
  new Response(
    new Uint8Array(
      await sharp(join(DIR, `${params.file}.webp`))
        .resize({ width: WIDTH, withoutEnlargement: true })
        .webp({ quality: 70 })
        .toBuffer(),
    ),
    { headers: { 'Content-Type': 'image/webp' } },
  );
