import type { APIRoute } from 'astro';
import { catalog } from '~/catalog';
import { brandSlug } from '~/catalog/names';

export const GET: APIRoute = ({ site }) => {
  const home = new URL(import.meta.env.BASE_URL, site);
  const brands = new Set(catalog.map(({ brand }) => brandSlug(brand)));
  const urls = [
    '',
    'marcas/',
    ...[...brands].map((brand) => `marcas/${brand}/`),
    ...catalog.map((bike) => `motos/${bike.id}/`),
  ].map((path) => `<url><loc>${new URL(path, home)}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
