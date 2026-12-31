<!-- "scheme:dark" is written without a space on purpose. With the space, GitHub would show the still image to anyone who forces the dark theme. -->
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme:dark)" srcset=".github/assets/banner-oscuro.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/banner-claro.webp">
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-oscuro.svg">
  <img src=".github/assets/banner-claro.svg" alt="quemotomecompro.cc logo next to two riders on a mountain road at sunset" width="100%">
</picture>

# quemotomecompro.cc

**English** · [Español](README.es.md)

A website that helps you choose a motorcycle among the models sold since 1990 and compare up to four of them.

[![CI](https://github.com/dsancalm/quemotomecompro.cc/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dsancalm/quemotomecompro.cc/actions/workflows/ci.yml)

**Website:** <https://dsancalm.github.io/quemotomecompro.cc/> (in Spanish)

## What it offers

Users describe the motorcycle they need in their own words and the website suggests the closest matches. It is non-profit and has no advertising or external services. The search runs in the browser.

- **Search:** suggests motorcycles, makes and lists as the user types, on any page. It reads the type of motorcycle, its use, the driving licence, the rider's height and any figures in the text, and corrects typos. The answer also states any limit the user did not write.
- **Catalogue with filters:** every motorcycle by type, make, licence, power, weight, seat height, price and ten other details, shown as photos, as a table or on a map of weight and power.
- **Lists:** 30 selections, such as "First big bike on an A2 licence". The first 12 are the best by a stated criterion, and the rest follow.
- **Comparison:** sets up to four motorcycles side by side at their real scale, with a summary and a table.
- **Statistics:** how motorcycles have changed since 1990 and what to expect from each type and each licence.
- **Model pages:** gather the data of each generation with its sources, and show where its figures stand among motorcycles of the same type. Given the rider's height, they also tell whether the rider would reach the ground.

## Requirements and installation

Node.js 22.23.4 or later is required. The following commands install the dependencies and the browser used by the tests:

```bash
npm ci
npx playwright install chromium
```

## Usage

`npm run dev` opens the website locally. The search box takes Spanish text, for example "naked que gaste poco" (a naked bike with low fuel consumption) or "MT-07 o Z650".

The available commands are listed below:

| Command             | What it does                                          |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Opens the website locally                             |
| `npm run build`     | Builds the website into `dist/`                       |
| `npm run lint`      | Checks format and style (`npm run format` fixes them) |
| `npm run typecheck` | Checks the types                                      |
| `npm test`          | Runs the unit tests, with a minimum coverage of 90%   |
| `npm run test:e2e`  | Builds the website and tests it in Chromium           |
| `npm run catalog`   | Updates the catalogue and the photos                  |
| `npm run notices`   | Regenerates `THIRD-PARTY-NOTICES.md`                  |

## Documentation

The documentation is written in Spanish.

- [Updating the catalogue](docs/catalogo.md): data, photos and the monthly update.
- [Data sources](docs/fuentes.md): what each one provides and under which licence.
- [Filters and lists](docs/filtros-y-listas.md): how to add them and what each part of the address means.
- [Search](docs/buscador.md): what each file does and where to add vocabulary.
- [Publishing](docs/publicacion.md): GitHub Pages, versions and Cloudflare Workers.
- [Automated decisions](docs/DECISIONES_AUTOMATIZADAS.md): what was decided during the redesign, why, and the alternatives.

## Help

Bugs and questions are handled in the repository [issues](https://github.com/dsancalm/quemotomecompro.cc/issues).

## Contributing

The project does not accept contributions.

## Licence

The code is closed source and all rights are reserved. Third-party code and the typeface are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). The data and the photos keep the licence of their source, as explained in [Data sources](docs/fuentes.md) (in Spanish).
