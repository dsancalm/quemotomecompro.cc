# Actualizar el catálogo

Cada fichero `catalog/bikes/<marca>/<década>.json` contiene las motos de esa marca cuya primera fecha cae en esa década. El formato se define en `src/catalog/schema.ts`, y los tests rechazan los datos no válidos, sin fuente o con fotos que no se puedan reutilizar.

## Actualización mensual

El día 20 de cada mes, `.github/workflows/catalogo.yml` actualiza los datos con `npm run catalog:data` y abre un PR con ellos. También se puede ejecutar a mano desde Actions. Si el PR de un mes anterior sigue abierto, los datos nuevos se añaden a él. Si ese PR choca con `main`, se deja como está, con un comentario que lo avisa, y los datos nuevos van en otro.

Para incorporar los datos a la web:

1. Pulse **Approve workflows to run** en el PR. GitHub no inicia por sí solo la CI de los PR que abre Actions.
2. Fusione el PR cuando la CI termine en verde. Se publicará una [versión](publicacion.md#versiones) con el catálogo nuevo.

Para que el workflow pueda abrir el PR, debe estar activada la opción **Allow GitHub Actions to create and approve pull requests**, en Settings > Actions > General.

Esta actualización no añade fotos. Los modelos nuevos se muestran sin foto, con su nombre en grande, hasta que alguien ejecuta `npm run catalog` en local y revisa las que se descargan.

## Actualización en local

`npm run catalog` actualiza los datos y las fotos sin repetir lo que ya se tiene. Solo pide los meses de la DGT que faltan, los dos últimos años de la RDW, Wikipedia, y las fotos y alturas que aún no se han buscado.

- Lo publicado se conserva aunque una fuente deje de darlo. Para retirar lo que ya no sale se utiliza `node pipeline/build.ts --allow-removals`. También hace falta para que una marca añadida a `UNRELIABLE_PRICES`, en `pipeline/plausible.ts`, pierda los precios que ya tenía.
- Cada moto mantiene su dirección, salvo que los datos nuevos la unan a otra generación. Las de `PINNED`, en `src/home/picks.ts`, la mantienen siempre, porque la web y sus pruebas las citan a mano.
- Para volver a pedir un mes o un año, se borra su fichero de `catalog/observations/`.
- Una generación nueva se abre sola cuando cambian la cilindrada, la potencia, el peso o la distancia entre ejes. Si los registros no permiten distinguir un rediseño, por ejemplo porque solo cambia la altura del asiento, su año se escribe en `RESTYLED`, en `pipeline/generations.ts`. Los datos que la moto nueva heredaría de la anterior se anotan en `pipeline/errata.ts`.
- Los nombres comerciales («WW125A» es la «PCX125») salen de las reglas de `pipeline/names/`. El comando `node pipeline/names/report.ts <marca>` muestra cuáles se reconocen y cuáles no.

## Fotos nuevas

Cada generación lleva una foto fechada en sus años si Commons la tiene y, si no, la del modelo. Antes de publicar una foto nueva:

1. Mírela y tape sus matrículas. Las dependencias se instalan con `pip install "open-image-models[onnx]" pillow`:

   ```bash
   python scripts/tapar_matriculas.py public/photos/<foto>.webp
   ```

2. Quítele el fondo y anote el matiz de la carrocería, que la web utiliza de fondo, y dónde se apoyan las ruedas, que da la escala. El siguiente comando hace las dos cosas. Si el recorte no es correcto, se conserva la foto con su fondo, como explica el propio fichero:

   ```bash
   uv run --with 'rembg[cpu]' scripts/cutouts.py public/photos/<foto>.webp
   ```

3. Si la foto original tiene 1400 px de ancho o casi, guarde también el recorte en grande en `public/photos/grande/`, con el mismo nombre y las mismas proporciones, y anote su ancho en `src/catalog/large.json`. La portada, las fichas y el primer puesto de cada lista solo se ven a gran tamaño con esa foto. Si en ella se ve un soporte, un baúl o un casco, añada el nombre a `CLUTTERED` o a `EQUIPPED`, en `src/explore/podium.ts`.
