# Actualizar el catálogo

Cada fichero `catalog/bikes/<marca>/<década>.json` contiene las motos de esa marca cuya primera fecha cae en esa década. El formato se define en `src/catalog/schema.ts`, y los tests rechazan los datos no válidos, sin fuente o con fotos que no se puedan reutilizar.

## Actualización mensual

El día 20 de cada mes, `.github/workflows/catalogo.yml` actualiza los datos con `npm run catalog:data` y abre un PR con ellos. También se puede lanzar a mano desde Actions. Si el PR de un mes anterior sigue abierto, los datos nuevos se añaden a él. Si ese PR choca con `main`, se deja como está, con un comentario que lo avisa, y los datos nuevos van en otro.

Para incorporar los datos a la web:

1. Pulse **Approve workflows to run** en el PR. GitHub no inicia por sí solo la CI de los PR que abre Actions.
2. Fusione el PR cuando la CI termine en verde. Se publicará una [versión](publicacion.md#versiones) con el catálogo nuevo.

Para que el workflow pueda abrir el PR, debe estar activada la opción **Allow GitHub Actions to create and approve pull requests**, en Settings > Actions > General.

Esta actualización no añade fotos: los modelos nuevos salen sin ella hasta que alguien ejecuta `npm run catalog` en local y revisa las que se descargan.

## Actualización en local

`npm run catalog` actualiza los datos y las fotos sin repetir lo que ya se tiene: solo pide los meses de la DGT que faltan, los dos últimos años de la RDW, Wikipedia, y las fotos y alturas que aún no se han buscado.

- Lo publicado se conserva aunque una fuente deje de darlo. Para retirar lo que ya no sale se utiliza `node pipeline/build.ts --allow-removals`. También hace falta para que una marca añadida a `UNRELIABLE_PRICES`, en `pipeline/plausible.ts`, pierda los precios que ya tenía.
- Cada moto mantiene su dirección, salvo que los datos nuevos la unan a otra generación. Las que cita la portada la mantienen siempre.
- Para volver a pedir un mes o un año, se borra su fichero de `catalog/observations/`.
- Una generación nueva se abre sola cuando cambian la cilindrada, la potencia, el peso o la distancia entre ejes. Si un rediseño solo cambia lo que los registros no anotan, como la altura del asiento, su año se escribe en `RESTYLED`, en `pipeline/generations.ts`.
- Los nombres comerciales («WW125A» es la «PCX125») salen de las reglas de `pipeline/names/`. El comando `node pipeline/names/report.ts <marca>` muestra cuáles se reconocen y cuáles no.

## Fotos nuevas

Cada generación lleva una foto fechada en sus años si Commons la tiene y, si no, la del modelo. Antes de publicar una foto nueva:

1. Mírela y tape sus matrículas. Es necesario instalar `pip install "open-image-models[onnx]" pillow`:

   ```bash
   python scripts/tapar_matriculas.py public/photos/<foto>.webp
   ```

2. Quítele el fondo y anote el color de la moto, que es el que la web le pone detrás. Las que salgan mal se dejan enteras, como explica el propio fichero:

   ```bash
   uv run --with 'rembg[cpu]' scripts/cutouts.py public/photos/<foto>.webp
   ```
