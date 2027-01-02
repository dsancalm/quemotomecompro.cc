# Publicación

## Cloudflare Workers

Cada cambio en `main` que pasa los tests se publica en <https://quemotomecompro.cc/> desde `.github/workflows/ci.yml`. El despliegue necesita dos secretos en **Settings > Secrets and variables > Actions**:

| Secreto                 | Valor                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Token creado con la plantilla **Edit Cloudflare Workers**, limitado a la cuenta y al dominio propios |
| `CLOUDFLARE_ACCOUNT_ID` | Identificador de la cuenta de Cloudflare                                                             |

Si falta alguno, el trabajo `publicar` falla y tampoco se crea la versión. Una vez añadido, se pulsa **Re-run failed jobs** en la ejecución que ha fallado.

El dominio se configura en `wrangler.jsonc`. El primer despliegue lo asocia a la web y crea su registro DNS. Si la raíz del dominio ya tiene un registro, se sustituye sin preguntar. Las direcciones de `workers.dev` están desactivadas para que los buscadores no encuentren la web duplicada.

## Privacidad

La página `src/pages/privacidad/index.astro` describe lo que hacen la web y la configuración actual de Cloudflare, con Web Analytics y Bot Fight Mode desactivados. Si se activa alguno, se cambia de plan o se añade un servicio externo, es necesario revisar su texto y su fecha.

El correo de contacto es `privacidad@quemotomecompro.cc`. Se recibe mediante una regla de **Email Routing** en Cloudflare, que debe existir antes de publicar la página.

## Versiones

Cuando la CI de `main` termina bien, `.github/workflows/release.yml` calcula la versión, compila la web con ella y publica una pre-release con su etiqueta, la lista de cambios, el catálogo y la web. No es necesario ejecutar nada a mano ni se escribe en `main`, porque la versión solo figura en la etiqueta.

La versión depende del tipo que lleva el título de los PR fusionados desde la anterior:

| Título del PR                               | Versión siguiente a v1.2.3 |
| ------------------------------------------- | -------------------------- |
| Con «!», como `feat!: …` o `fix(web)!: …`   | v2.0.0                     |
| `feat: …`                                   | v1.3.0                     |
| `fix: …`                                    | v1.2.4                     |
| Cualquier otro, como `docs: …` o `chore: …` | No se publica              |

Los cambios que no se publican aparecen en la lista de la siguiente versión. Para pasar una pre-release a definitiva, se edita en GitHub y se desmarca **Set as a pre-release**.

## Buscadores

La web genera `sitemap.xml` y un `robots.txt` que lo anuncia. El mapa del sitio también se puede enviar a mano en Google Search Console y en Bing Webmaster Tools.
