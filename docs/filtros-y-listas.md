# Filtros y listas

El catálogo, las listas y las páginas de marca comparten un mismo explorador, `src/components/explorer/Explorer.tsx`. Al abrir la página se ven las primeras 12 motos, que ya van escritas en el HTML. El resto llega con `indice.json`, que se descarga una sola vez.

## La dirección

Todo lo que se elige queda escrito en la dirección, por ejemplo `catalogo/?tipo=naked&potencia=70-120&orden=peso`:

| Parámetro           | Qué indica                                                                     |
| ------------------- | ------------------------------------------------------------------------------ |
| `tipo`, `marca`…    | Opciones elegidas, separadas por comas. Las claves son las de `CHOICES`        |
| `potencia`, `peso`… | Mínimo y máximo, como `70-120`, `70-` o `-120`. Las claves son las de `RANGES` |
| `q`                 | Búsqueda escrita, que resuelve el [buscador](buscador.md)                      |
| `orden`             | Dato por el que se ordena. Sin él se usa el orden de la lista                  |
| `vista`             | `tabla` o `mapa`. Sin él se ven las fotos                                      |
| `todo`              | Se han quitado todos los filtros de una lista                                  |

En la página de una marca, la marca ya está en la ruta: no se puede quitar y no se escribe como filtro, como en `marcas/honda/?tipo=naked`.

El comparador lleva en la suya un `id` por moto y sus nombres en `q`, como `comparar/?q=Yamaha+MT-07+2014+vs+Kawasaki+Z650+2017&id=yamaha-mt-07-2014&id=kawasaki-z650-2017`. Los nombres solo se leen si alguno de los `id` ya no está en el catálogo. También admite solo `q` si el texto es una comparación, como «MT-07 o Z650».

## Añadir una lista

Se añade un elemento a `LISTS`, en `src/explore/lists.ts`, con su dirección, su grupo, su texto, sus filtros, la cifra o la palabra que la distingue en la página de listas (`mark`) y el peso de cada dato en el orden. Los pesos suman 100 sin contar el signo, y un peso negativo premia lo contrario de lo habitual, como un asiento alto. La página, el menú y el mapa del sitio se generan al compilar.

La página de una lista enseña las 12 primeras en un podio (`Podium.astro`), con una frase que dice en qué destaca la primera, si está entre el 20 % mejor de la lista. Se calcula en `src/explore/podium.ts`. La primera sale a lo grande si tiene una foto grande en la que solo se ve la moto. Las que llevan un soporte, un casco o un baúl se anotan en `CLUTTERED` o en `EQUIPPED`, en ese mismo fichero, y en su lugar se ve el nombre. La respuesta a una búsqueda sigue la misma regla, salvo que solo haya una. Las tarjetas tampoco enseñan una foto que se sabe que es de otra generación (`photoOrigin`, en `src/catalog/index.ts`), y la de otra versión lleva un aviso. El explorador sigue desde la 13 y, al filtrar o reordenar, enseña la lista entera.

Cada dato puntúa según el puesto que ocupa la moto entre las de la lista. Las ventas (`ventas`) son una excepción y puntúan con la raíz cuadrada de la parte que suponen respecto a la más vendida. Las motos a las que les falta alguno de los datos van al final.

`lists.test.ts` comprueba que cada lista tenga más de 12 motos y que las 12 primeras tengan todos los datos que las ordenan, salvo las ventas.

## Añadir un filtro

Se añade una entrada a `CHOICES` o a `RANGES`, en `src/explore/filters.ts`, y su clave a `MAIN` o a `OTHERS`, en `src/components/explorer/FilterPanel.tsx`, que deciden el orden en que aparecen y cuáles salen en «Más filtros». `Explorer.test.tsx` falla si falta alguna.
