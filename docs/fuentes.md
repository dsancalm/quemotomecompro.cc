# Fuentes de los datos

| Fuente                                                                                                                        | Qué aporta                                                         | Licencia        |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------- |
| [DGT](https://datos.gob.es/es/catalogo/e00003801-microdatos-de-matriculaciones-de-vehiculos-mensual), desde diciembre de 2014 | Matriculaciones en España, potencia, peso, CO₂                     | CC BY 4.0       |
| [RDW](https://opendata.rdw.nl/d/m9d7-ebf2), desde 1990                                                                        | Matriculaciones en Países Bajos, cilindros, velocidad y precio     | Dominio público |
| Wikipedia en inglés, alemán, francés, español y japonés                                                                       | Asiento, depósito, par, refrigeración y tipo de moto               | CC BY-SA 4.0    |
| [Wikimedia Commons](https://commons.wikimedia.org/)                                                                           | Fotos, con autor y licencia en cada una                            | La de cada foto |
| [Motofichas](https://www.motofichas.com/aviso-legal)                                                                          | Altura del asiento de las más matriculadas, enlazada en cada ficha | Cita con enlace |

El consumo se calcula a partir del CO₂ homologado. El precio es la tarifa de nueva en Países Bajos, con el IVA y el impuesto de matriculación. El precio, el CO₂ y la velocidad de cada generación son los de sus dos últimos años con datos o, si suman menos de diez motos, también los de años anteriores. En las que ya no se venden, son los del final de su vida. La velocidad solo se actualiza si esos dos años coinciden. Algunas marcas declararon ciertos años precios sin esos impuestos, y ahí el precio queda vacío (`pipeline/plausible.ts`). Lo que no publica ninguna fuente queda vacío.

Los datos de `catalog/`, normalizados, y las fotos de `public/photos/`, reducidas, con las matrículas tapadas y muchas sin fondo, conservan la licencia de su fuente, anotada en cada ficha y junto a cada foto.
