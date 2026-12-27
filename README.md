<!-- «scheme:dark» va sin espacio a propósito: con él, GitHub mostraría la imagen fija a quien fuerza el tema oscuro. -->
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme:dark)" srcset=".github/assets/banner-oscuro.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/banner-claro.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-oscuro.svg">
  <img src=".github/assets/banner-claro.svg" alt="Logo de quemotomecompro.cc junto a dos motoristas por una carretera de montaña al atardecer" width="100%">
</picture>

# quemotomecompro.cc

Encuentra la moto que te encaja entre los modelos vendidos desde 1990, o compara hasta cuatro.

[![CI](https://github.com/dsancalm/quemotomecompro.cc/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dsancalm/quemotomecompro.cc/actions/workflows/ci.yml)

Sin ánimo de lucro, sin publicidad y sin servicios externos: la búsqueda se hace en tu navegador.

**Web:** <https://dsancalm.github.io/quemotomecompro.cc/>

## Instalación

Hace falta Node.js 22.23.4 o posterior.

```bash
npm ci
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
| `npm run catalog`   | Actualiza el catálogo y las fotos                     |
| `npm run notices`   | Regenera `THIRD-PARTY-NOTICES.md`                     |

### Catálogo

Cada fichero `catalog/bikes/<marca>/<década>.json` contiene las motos de esa marca cuya primera fecha cae en esa década. El formato está en `src/catalog/schema.ts`, y los tests rechazan datos no válidos, sin fuente o con fotos que no se puedan reutilizar.

`npm run catalog` lo actualiza sin repetir lo que ya tiene: solo pide los meses de la DGT que faltan, los dos últimos años de la RDW, Wikipedia, y las fotos y alturas que aún no ha buscado.

- **Lo publicado se conserva** aunque una fuente deje de darlo. Para retirar lo que ya no sale: `node pipeline/build.ts --allow-removals`.
- **Cada moto mantiene su dirección**, salvo que los datos nuevos la unan a otra generación. Las que cita la portada, siempre.
- **Para volver a pedir un mes o un año**, borra su fichero de `catalog/observations/`.
- **Los nombres comerciales** («WW125A» es la «PCX125») salen de las reglas de `pipeline/names/`. `node pipeline/names/report.ts <marca>` mide cuántas matriculaciones reconocen.

Cada generación lleva una foto fechada en sus años si Commons la tiene; si no, la del modelo. Antes de publicar una foto nueva:

1. Mírala y tapa sus matrículas. Necesita `pip install "open-image-models[onnx]" pillow`:

   ```bash
   python scripts/tapar_matriculas.py public/photos/<foto>.webp
   ```

2. Quítale el fondo y anota el color de la moto, que es el que la web le pone detrás. Las que salgan mal se dejan enteras, como explica el propio fichero:

   ```bash
   uv run --with 'rembg[cpu]' scripts/cutouts.py public/photos/<foto>.webp
   ```

El día 20 de cada mes, `.github/workflows/release.yml` actualiza los datos con `npm run catalog:data`, los guarda en `main` y publica una pre-release con el catálogo y la web. También se puede lanzar a mano desde Actions. No añade fotos: los modelos nuevos salen sin foto hasta que alguien ejecuta `npm run catalog` en local y revisa las que baja.

| Fuente                                                                                                                        | Qué aporta                                                         | Licencia        |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------- |
| [DGT](https://datos.gob.es/es/catalogo/e00003801-microdatos-de-matriculaciones-de-vehiculos-mensual), desde diciembre de 2014 | Matriculaciones en España, potencia, peso, CO₂                     | CC BY 4.0       |
| [RDW](https://opendata.rdw.nl/d/m9d7-ebf2), desde 1990                                                                        | Matriculaciones en Países Bajos, cilindros, velocidad y precio     | Dominio público |
| Wikipedia en inglés, alemán, francés, español y japonés                                                                       | Asiento, depósito, par, refrigeración y tipo de moto               | CC BY-SA 4.0    |
| [Wikimedia Commons](https://commons.wikimedia.org/)                                                                           | Fotos, con autor y licencia en cada una                            | La de cada foto |
| [Motofichas](https://www.motofichas.com/aviso-legal)                                                                          | Altura del asiento de las más matriculadas, enlazada en cada ficha | Cita con enlace |

El consumo se calcula a partir del CO₂ homologado. Lo que no publica ninguna fuente queda vacío.

### Buscador

`answer()`, en `src/search/answer.ts`, recibe el texto y el catálogo y decide qué responder:

- **Comparativa:** `mentions.ts` localiza las motos citadas con `names.ts` y `compare.ts` monta la tabla y el resumen.
- **Recomendación:** `interpret.ts` traduce el texto a criterios y `recommend.ts` puntúa y ordena las motos. `unused.ts` avisa de lo escrito que no se ha usado.
- **Erratas:** `typos.ts` corrige las marcas, los modelos conocidos y las palabras clave mal escritas, y la respuesta dice cómo los ha leído.

Para que entienda algo nuevo:

| Fichero                  | Qué reconoce                                                    |
| ------------------------ | --------------------------------------------------------------- |
| `vocabulary.ts`          | Tipos, usos, carnets y demás palabras                           |
| `quantities.ts`          | Cifras con su unidad y años                                     |
| `rider.ts`               | La estatura                                                     |
| `reference.ts`           | Una moto como medida: «como la MT-07 pero más ligera»           |
| `clarify.ts`             | Rechazos y límites: «que no pese más de 180 kg»                 |
| `rephrase.ts`            | Otras formas de decir lo mismo                                  |
| `asides.ts` y `story.ts` | Lo que se cuenta de paso y las motos que se citan sin buscarlas |

### Publicación

Cada cambio en `main` que pasa los tests se publica en GitHub Pages. Para Cloudflare Workers:

```bash
SITE_URL=https://quemotomecompro.cc/ npm run build
npx wrangler deploy
```

## Licencia

Código cerrado: todos los derechos reservados. El código y el tipo de letra de terceros están en [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Los datos de `catalog/`, normalizados, y las fotos de `public/photos/`, reducidas, con las matrículas tapadas y muchas sin fondo, conservan la licencia de su fuente, anotada en cada ficha y junto a cada foto.
