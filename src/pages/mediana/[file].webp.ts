import { join } from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { MEDIUM } from '~/catalog/drawings';
import large from '~/catalog/large.json';

/** Las fotos grandes, reducidas a lo que ocupa una moto en un móvil. */
const DIR = 'public/photos/grande';

export const getStaticPaths = () =>
  Object.keys(large).map((file) => ({
    params: { file: file.slice(0, -'.webp'.length) },
  }));

export const GET: APIRoute = async ({ params }) =>
  new Response(
    new Uint8Array(
      await sharp(join(DIR, `${params.file}.webp`))
        .resize({ width: MEDIUM })
        .webp({ quality: 64, alphaQuality: 60, effort: 6 })
        .toBuffer(),
    ),
    { headers: { 'Content-Type': 'image/webp' } },
  );
