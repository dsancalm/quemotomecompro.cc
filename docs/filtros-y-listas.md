# Filtros y listas

El catálogo, las listas y las páginas de marca comparten un mismo explorador, `src/components/explorer/Explorer.tsx`. Al abrir la página se ven las primeras 24 motos, que ya van escritas en el HTML. El resto llega con `indice.json`, que se descarga una sola vez.

## La dirección

Todo lo que se elige queda escrito en la dirección, por ejemplo `catalogo/?tipo=naked&potencia=70-120&orden=peso`:

| Parámetro           | Qué indica                                                                     |
| ------------------- | ------------------------------------------------------------------------------ |
| `tipo`, `marca`…    | Opciones elegidas, separadas por comas. Las claves son las de `CHOICES`        |
| `potencia`, `peso`… | Mínimo y máximo, como `70-120`, `70-` o `-120`. Las claves son las de `RANGES` |
| `q`                 | Búsqueda escrita, que resuelve el [buscador](buscador.md)                      |
| `orden`             | Dato por el que se ordena. Sin él se usa el orden de la lista                  |
| `vista=tabla`       | Muestra la tabla en lugar de las fotos                                         |
| `todo`              | Se han quitado todos los filtros de una lista                                  |

## Añadir una lista

Se añade un elemento a `LISTS`, en `src/explore/lists.ts`, con su dirección, su grupo, su texto, sus filtros y el peso de cada dato en el orden. Los pesos suman 100, y un peso negativo premia lo contrario de lo habitual, como un asiento alto. La página, el menú y el mapa del sitio se generan solos.

Cada dato puntúa según el puesto que ocupa la moto entre las de la lista. Las ventas (`ventas`) son la excepción: puntúan con la raíz cuadrada de la parte que suponen respecto a la más vendida. Las motos a las que les falta alguno de los datos van al final.

`lists.test.ts` comprueba que cada lista tenga más de 12 motos y que las 12 primeras tengan todos los datos que las ordenan.

## Añadir un filtro

Se añade una entrada a `CHOICES` o a `RANGES`, en `src/explore/filters.ts`, y su clave a `GROUPS`, en `src/components/explorer/FilterPanel.tsx`, que decide el orden en que aparecen. `Explorer.test.tsx` falla si falta alguna.
