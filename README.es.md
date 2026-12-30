<!-- «scheme:dark» va sin espacio a propósito: con él, GitHub mostraría la imagen fija a quien fuerza el tema oscuro. -->
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme:dark)" srcset=".github/assets/banner-oscuro.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/banner-claro.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-oscuro.svg">
  <img src=".github/assets/banner-claro.svg" alt="Logo de quemotomecompro.cc junto a dos motoristas por una carretera de montaña al atardecer" width="100%">
</picture>

# quemotomecompro.cc

[English](README.md) · **Español**

Web que ayuda a elegir moto entre los modelos vendidos desde 1990 y permite comparar hasta cuatro.

[![CI](https://github.com/dsancalm/quemotomecompro.cc/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dsancalm/quemotomecompro.cc/actions/workflows/ci.yml)

**Web:** <https://dsancalm.github.io/quemotomecompro.cc/>

## Qué ofrece

El usuario describe con sus palabras la moto que necesita y la web le propone las que mejor encajan. No tiene ánimo de lucro, publicidad ni servicios externos: la búsqueda se realiza en el propio navegador.

- **Buscador:** interpreta el tipo de moto, el uso, el carnet, la estatura y las cifras que se escriban, y corrige las erratas.
- **Catálogo con filtros:** todas las motos por tipo, marca, carnet, potencia, peso, asiento, precio y otros diez datos, en fotos o en tabla.
- **Listas:** 30 selecciones, como «Primera moto grande con el A2». Las 12 primeras son las mejores según un criterio que se indica, y detrás va el resto.
- **Comparativa:** enfrenta hasta cuatro motos en una tabla con un resumen.
- **Estadísticas:** cómo han cambiado las motos desde 1990 y qué se puede esperar de cada tipo.
- **Fichas:** reúnen los datos de cada generación, con la fuente de la que proceden.

## Requisitos e instalación

Es necesario disponer de Node.js 22.23.4 o posterior. Las dependencias y el navegador que utilizan las pruebas se instalan mediante los siguientes comandos:

```bash
npm ci
npx playwright install chromium
```

## Uso

La web se abre en local con `npm run dev`. En el buscador se puede escribir, por ejemplo, «naked que gaste poco» o «MT-07 o Z650».

A continuación se indican los comandos disponibles:

| Comando             | Qué hace                                              |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Abre la web en local                                  |
| `npm run build`     | Genera la web en `dist/`                              |
| `npm run lint`      | Revisa formato y estilo (`npm run format` lo corrige) |
| `npm run typecheck` | Comprueba los tipos                                   |
| `npm test`          | Tests unitarios, con un 90 % de cobertura mínima      |
| `npm run test:e2e`  | Compila y prueba la web en Chromium                   |
| `npm run catalog`   | Actualiza el catálogo y las fotos                     |
| `npm run notices`   | Regenera `THIRD-PARTY-NOTICES.md`                     |

## Documentación

- [Actualizar el catálogo](docs/catalogo.md): datos, fotos y actualización mensual.
- [Fuentes de los datos](docs/fuentes.md): qué aporta cada una y con qué licencia.
- [Filtros y listas](docs/filtros-y-listas.md): cómo se añaden y qué significa cada parte de la dirección.
- [Buscador](docs/buscador.md): qué hace cada fichero y dónde se añade vocabulario.
- [Publicación](docs/publicacion.md): GitHub Pages, versiones y Cloudflare Workers.

## Ayuda

Los fallos y las dudas se comunican en las [issues](https://github.com/dsancalm/quemotomecompro.cc/issues) del repositorio.

## Contribuir

El proyecto no acepta contribuciones.

## Licencia

Código cerrado: todos los derechos reservados. El código y el tipo de letra de terceros se recogen en [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Los datos y las fotos conservan la licencia de su fuente, como se explica en [Fuentes de los datos](docs/fuentes.md).
