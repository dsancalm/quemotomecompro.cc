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
  // La página de destino se solicita en cuanto se empieza a pulsar el enlace.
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
      name: 'Mona Sans',
      cssVariable: '--font-mona-sans',
      fallbacks: ['sans-serif'],
      options: {
        variants: [
          {
            weight: '200 900',
            stretch: '75% 125%',
            src: [
              './node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2',
            ],
          },
        ],
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    define: { 'import.meta.env.BUILD_YEAR': new Date().getFullYear() },
  },
});
