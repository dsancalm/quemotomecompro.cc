import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';

const siteUrl = new URL(
  process.env.SITE_URL ?? 'https://dsancalm.github.io/quemotomecompro.cc/',
);

export default defineConfig({
  site: siteUrl.origin,
  base: siteUrl.pathname,
  trailingSlash: 'always',
  // Al empezar a pulsar un enlace, su página ya se pide.
  prefetch: { prefetchAll: true, defaultStrategy: 'tap' },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ],
    },
  },
  integrations: [react()],
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Overpass',
      cssVariable: '--font-overpass',
      // La de Astro no tiene negrita, y con ella los tipos de una marca saltaban de línea.
      fallbacks: ['Overpass de reserva', 'sans-serif'],
      optimizedFallbacks: false,
      options: {
        variants: [
          {
            weight: '100 900',
            src: [
              './node_modules/@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2',
            ],
          },
        ],
      },
    },
  ],
  vite: { plugins: [tailwindcss()] },
});
