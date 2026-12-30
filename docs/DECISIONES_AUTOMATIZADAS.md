# Decisiones automatizadas

Registro de las decisiones que se han tomado sin consultar a Dioni durante el rediseño de diciembre de 2026, mientras el proyecto estaba en modo AFK. Cada una se puede cambiar.

## Diseño

| Decisión                                                                              | Por qué                                                                                                                          | Impacto                                                                         | Alternativa                                           |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Fondo blanco, texto casi negro y un solo azul (`#1557e0`) para lo que se puede pulsar | El análisis de BMW en getdesign fue el más cercano a una web de motos premium. Se ha tomado su orden y su contraste, no su marca | Las fotos ponen el color y los botones se reconocen siempre                     | Otro color de acento, en una variable de `global.css` |
| Letra Mona Sans en lugar de Overpass                                                  | Tiene ancho variable: con un solo archivo se consiguen los titulares anchos y los textos normales                                | Licencia OFL-1.1, servida desde la propia web                                   | Volver a Overpass                                     |
| Se conservan los fondos lisos del color de cada moto                                  | Ya se habían aceptado, y las fotos libres tienen fondos muy distintos                                                            | Las listas se ven uniformes                                                     | Fondo gris para todas                                 |
| Los créditos de las fotos se abren con un botón «i»                                   | Se pidió que no estorbaran. Un tooltip no funciona en pantallas táctiles                                                         | La autoría y la licencia siguen a un toque, también sin JavaScript              | Una página única de créditos                          |
| Se retiran las animaciones ligadas al desplazamiento                                  | Tapaban motos y hacían lenta la portada                                                                                          | Quedan las de los botones, los menús, la barra de comparar y el paso a la ficha | Recuperarlas en apartados concretos                   |
| Menú inferior en móviles y tabletas                                                   | Es la zona a la que llega el pulgar                                                                                              | Cinco destinos fijos en pantallas de menos de 1.024 px                          | Menú desplegable en la cabecera                       |

## Catálogo y listas

| Decisión                                                                             | Por qué                                                                               | Impacto                                                            | Alternativa                |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------- |
| Los filtros se escriben en la dirección                                              | Permite compartir una selección y volver atrás                                        | Direcciones como `catalogo/?tipo=naked&potencia=70-120`            | Guardarlos en el navegador |
| Sin filtros, primero van las motos más matriculadas                                  | Es el único dato de popularidad con fuente abierta                                    | Las primeras del catálogo son sobre todo scooters de 125           | Orden alfabético o por año |
| 30 listas, cada una con los datos que la ordenan y su peso a la vista                | Se pidieron 20 o más. Mostrar el criterio evita que «las mejores» parezca una opinión | Las 12 primeras van numeradas y detrás sigue el resto, con filtros | Listas elegidas a mano     |
| Una moto sin el dato que se filtra no aparece, y se avisa de cuántas hay             | Suponer el dato sería inventarlo                                                      | Un aviso como «Otras 128 podrían encajar»                          | Mostrarlas mezcladas       |
| El buscador ya no se detiene en 12 motos                                             | Se pidió ver el resto. El resumen escrito sigue hablando de las 12 primeras           | Las búsquedas se combinan con los filtros                          | Volver al límite           |
| La vista de tabla enseña ocho cifras de cada moto                                    | Comparar muchas motos con fotos obliga a desplazarse demasiado                        | Se elige junto al orden                                            | Solo tarjetas              |
| 35 motos muy matriculadas reutilizan la foto de otra versión con la misma carrocería | Eran de las más buscadas y salían con un dibujo                                       | La «i» avisa de que puede ser de otra versión                      | Dejar el dibujo            |

## Técnica

| Decisión                                                                       | Por qué                                                                                          | Impacto                                                  | Alternativa                      |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | -------------------------------- |
| Páginas propias para el catálogo, las listas, el comparador y las estadísticas | La portada hacía de buscador, comparador e índice a la vez                                       | Los enlaces antiguos (`/?q=…`) redirigen                 | Mantener una sola página         |
| De ReUI y shadcn/ui se usan solo las piezas con código libre y gratuito        | No se quieren servicios de pago                                                                  | Campo numérico, autocompletado, panel lateral y casillas | Escribirlas a mano               |
| Panel de filtros propio en lugar del componente `filters` de ReUI              | El suyo construye condiciones de una en una. Aquí se comparan recuentos y repartos de un vistazo | Casillas con recuento y controles con histograma         | Usar el de ReUI                  |
| Los filtros se dibujan en el navegador y no en el HTML                         | Sus controles usan estilos en línea, que la política de seguridad bloquea                        | Las primeras motos sí van en el HTML                     | Relajar la política de seguridad |
| Las fotos siguen siendo locales y sin servicios externos                       | Condición del encargo                                                                            | Ninguna petición a terceros                              | Ninguna                          |

## Publicación

| Decisión                                                       | Por qué                                                   | Impacto                                               | Alternativa           |
| -------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------- | --------------------- |
| Fusionar, publicar y dar por final la versión de este rediseño | Dioni lo autorizó con «hazlo todo», solo para este cambio | Se hace con la verificación aprobada y la CI en verde | Esperar a su revisión |
