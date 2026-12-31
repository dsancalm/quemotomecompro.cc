# Buscador

La función `answer()`, en `src/search/answer.ts`, recibe el texto y el catálogo y decide qué responder:

- **Dato de una moto:** `tellSpec.ts` contesta a preguntas como «¿cuánto pesa la MT-07?».
- **Comparativa:** `mentions.ts` localiza las motos citadas con `names.ts`, y `compare.ts` monta la tabla y el resumen.
- **Recomendación:** `interpret.ts` traduce el texto a criterios y `recommend.ts` puntúa y ordena las motos. `unused.ts` avisa de lo escrito que no se ha usado y de los límites que se han aplicado sin estar escritos.
- **Erratas:** `typos.ts` corrige las marcas, los modelos conocidos y las palabras clave mal escritas, y la respuesta indica cómo se han leído.

Las sugerencias que salen mientras se escribe no pasan por `answer()`. Las busca `src/find/find.ts` por el nombre de las motos, las marcas, los tipos y las listas, y las dibuja `src/find/seek.ts`.

Para que el buscador entienda algo nuevo, se debe modificar el fichero que lo reconoce:

| Fichero                  | Qué reconoce                                                    |
| ------------------------ | --------------------------------------------------------------- |
| `vocabulary.ts`          | Tipos, usos, carnets y demás palabras                           |
| `quantities.ts`          | Cifras con su unidad y años                                     |
| `rider.ts`               | La estatura                                                     |
| `reference.ts`           | Una moto como medida: «como la MT-07 pero más ligera»           |
| `clarify.ts`             | Rechazos y límites: «que no pese más de 180 kg»                 |
| `rephrase.ts`            | Otras formas de decir lo mismo                                  |
| `asides.ts` y `story.ts` | Lo que se cuenta de paso y las motos que se citan sin buscarlas |
