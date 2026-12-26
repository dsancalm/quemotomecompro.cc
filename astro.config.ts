import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';

const siteUrl = new URL(
  process.env.SITE_URL ?? 'https://dsancalm.github.io/quemotomecompro.cc/',
);

const latin = (family: string, weight: number, style: 'normal' | 'italic') => ({
  weight,
  style,
  src: [
    `./node_modules/@fontsource/${family}/files/${family}-latin-${weight}-${style}.woff2`,
  ] as [string],
});

export default defineConfig({
  site: siteUrl.origin,
  base: siteUrl.pathname,
  trailingSlash: 'always',
  prefetch: true,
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
      name: 'Barlow',
      cssVariable: '--font-barlow',
      options: {
        variants: [
          latin('barlow', 400, 'normal'),
          latin('barlow', 600, 'normal'),
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Barlow Semi Condensed',
      cssVariable: '--font-barlow-semi-condensed',
      options: {
        variants: [latin('barlow-semi-condensed', 800, 'italic')],
      },
    },
  ],
  vite: { plugins: [tailwindcss()] },
});
