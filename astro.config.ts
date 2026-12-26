import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';

const siteUrl = new URL(
  process.env.SITE_URL ?? 'https://dsancalm.github.io/quemotomecompro.cc/',
);

const local = (name: string, weight: number | string, src: string) => ({
  provider: fontProviders.local(),
  name,
  cssVariable: `--font-${name.toLowerCase().replaceAll(' ', '-')}` as const,
  options: {
    variants: [{ weight, src: [src] }] as [
      { weight: typeof weight; src: [string] },
    ],
  },
});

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
    local(
      'Sofia Sans',
      '1 1000',
      './node_modules/@fontsource-variable/sofia-sans/files/sofia-sans-latin-wght-normal.woff2',
    ),
    local(
      'Sofia Sans Condensed',
      700,
      './node_modules/@fontsource/sofia-sans-condensed/files/sofia-sans-condensed-latin-700-normal.woff2',
    ),
    local(
      'Sofia Sans Extra Condensed',
      700,
      './node_modules/@fontsource/sofia-sans-extra-condensed/files/sofia-sans-extra-condensed-latin-700-normal.woff2',
    ),
  ],
  vite: { plugins: [tailwindcss()] },
});
