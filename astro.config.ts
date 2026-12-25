import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

const siteUrl = new URL(
  process.env.SITE_URL ?? 'https://dsancalm.github.io/quemotomecompro.cc/',
);

export default defineConfig({
  site: siteUrl.origin,
  base: siteUrl.pathname,
  trailingSlash: 'always',
  prefetch: true,
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
