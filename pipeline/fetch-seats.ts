/**
 * Busca en Motofichas la altura del asiento de las motos más matriculadas que no la
 * tienen en ninguna fuente abierta. Su aviso legal permite la reproducción parcial si
 * se cita con un enlace, por lo que solo se toma ese dato y no se repite la consulta.
 *
 *   node pipeline/fetch-seats.ts
 */
import { readCatalog } from '../src/catalog/store.ts';
import { findSeats, readSeats, writeSeats } from './seats.ts';

const seats = readSeats();
await findSeats(readCatalog(), seats, writeSeats);
const found = Object.values(seats).filter(Boolean).length;
console.log(`${found} de ${Object.keys(seats).length} con altura de asiento`);
