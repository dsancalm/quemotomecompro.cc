import { readdir, readFile, writeFile } from 'node:fs/promises';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';

const siteUrl = new URL(
  process.env.SITE_URL ?? 'https://dsancalm.github.io/quemotomecompro.cc/',
);

/**
 * Pide el programa del comparador al abrir la página. Si no, el navegador descubre cada fichero al leer
 * el anterior, y en un móvil lento la comparativa tarda un segundo más.
 */
const preloadComparator = {
  name: 'precarga-comparador',
  hooks: {
    'astro:build:done': async ({ dir }: { dir: URL }) => {
      const page = new URL('comparar/index.html', dir);
      const html = await readFile(page, 'utf8');
      const withImports = async (...names: string[]) => {
        const files = new Set(names);
        for (const file of files) {
          const code = await readFile(new URL(`_astro/${file}`, dir), 'utf8');
          for (const [, needed] of code.matchAll(
            /(?:from|import)\s*["']\.\/([^"']+\.js)["']/g,
          ))
            files.add(needed as string);
        }
        return [...files];
      };
      const files = await withImports(
        ...[
          ...html.matchAll(/(?:component|renderer)-url="[^"]*\/([^/"]+)"/g),
        ].map(([, file]) => file as string),
      );
      const all = await readdir(new URL('_astro/', dir));
      const answer = await withImports(
        ...all.filter((file) => /^answer\..+\.js$/.test(file)),
      );
      const toUrl = (file: string) => `${siteUrl.pathname}_astro/${file}`;
      const links = files.map(
        (file) => `<link rel="modulepreload" href="${toUrl(file)}">`,
      );
      // El buscador solo hace falta si la dirección trae una frase, y lo pide `Pending.astro`.
      const extra = answer.filter((file) => !files.includes(file)).map(toUrl);
      await writeFile(
        page,
        html
          .replace('<html', `<html data-answer="${extra.join(' ')}"`)
          .replace('</head>', `${links.join('')}</head>`),
      );
    },
  },
};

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
  integrations: [react(), preloadComparator],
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
