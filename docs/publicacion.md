# Publicación

## GitHub Pages

Cada cambio en `main` que pasa los tests se publica en GitHub Pages desde `.github/workflows/ci.yml`.

## Versiones

Cuando la CI de `main` termina bien, `.github/workflows/release.yml` calcula la versión, compila la web con ella y publica una pre-release con su etiqueta, la lista de cambios, el catálogo y la web. No es necesario ejecutar nada a mano ni se escribe en `main`: la versión solo figura en la etiqueta.

La versión depende del tipo que lleva el título de los PR fusionados desde la anterior:

| Título del PR                               | Versión siguiente a v1.2.3 |
| ------------------------------------------- | -------------------------- |
| Con «!», como `feat!: …` o `fix(web)!: …`   | v2.0.0                     |
| `feat: …`                                   | v1.3.0                     |
| `fix: …`                                    | v1.2.4                     |
| Cualquier otro, como `docs: …` o `chore: …` | No se publica              |

Los cambios que no se publican aparecen en la lista de la siguiente versión. Para pasar una pre-release a definitiva, se edita en GitHub y se desmarca **Set as a pre-release**.

## Cloudflare Workers

La web se compila con su dirección definitiva y se despliega mediante los siguientes comandos:

```bash
SITE_URL=https://quemotomecompro.cc/ npm run build
npx wrangler deploy
```
