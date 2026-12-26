<!-- «scheme:dark» va sin espacio a propósito: con él, GitHub mostraría la imagen fija a quien fuerza el tema oscuro. -->
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme:dark)" srcset=".github/assets/banner-oscuro.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/banner-claro.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-oscuro.svg">
  <img src=".github/assets/banner-claro.svg" alt="Logo de quemotomecompro.cc junto a dos motoristas por una carretera de montaña al atardecer" width="100%">
</picture>

# quemotomecompro.cc

Encuentra la moto que te encaja entre los modelos de 1990 a 2026, o compara hasta cuatro.

Sin ánimo de lucro, sin publicidad y sin servicios externos: la búsqueda se hace en tu navegador.

**Web:** <https://dsancalm.github.io/quemotomecompro.cc/>

## Instalación

Hace falta Node.js 22.23.4 o posterior.

```bash
npm install
npx playwright install chromium
```

## Uso

| Orden               | Qué hace                                              |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Abre la web en local                                  |
| `npm run build`     | Genera la web en `dist/`                              |
| `npm run lint`      | Revisa formato y estilo (`npm run format` lo corrige) |
| `npm run typecheck` | Comprueba los tipos                                   |
| `npm test`          | Tests unitarios, con un 90 % de cobertura mínima      |
| `npm run test:e2e`  | Compila y prueba la web en Chromium                   |
| `npm run notices`   | Regenera `THIRD-PARTY-NOTICES.md`                     |

### Catálogo

Cada fichero `catalog/bikes/<marca>/<década>.json` contiene las motos de esa marca cuya primera fecha cae en esa década. El formato está en `src/catalog/schema.ts`, y los tests rechazan datos no válidos, sin fuente o con fotos que no se puedan reutilizar.

### Buscador

`answer()`, en `src/search/answer.ts`, recibe el texto y el catálogo y decide qué responder:

- **Comparativa:** `mentions.ts` localiza las motos citadas con `names.ts` y `compare.ts` monta la tabla y el resumen.
- **Recomendación:** `interpret.ts` traduce el texto a criterios y `recommend.ts` puntúa y ordena las motos. Las palabras que se reconocen están en `vocabulary.ts`; las cantidades, en `quantities.ts`; la estatura, en `rider.ts`; y las frases que se reescriben antes de leerlas, en `clarify.ts` (rechazos y límites) y `rephrase.ts`.
- **Erratas:** `typos.ts` corrige las marcas, los modelos conocidos y las palabras clave mal escritas, y la respuesta dice cómo los ha leído.

### Publicación

Cada cambio en `main` que pasa los tests se publica en GitHub Pages. Para Cloudflare Workers:

```bash
SITE_URL=https://quemotomecompro.cc/ npm run build
npx wrangler deploy
```

## Licencia

Código cerrado: todos los derechos reservados. El código de terceros está en [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
