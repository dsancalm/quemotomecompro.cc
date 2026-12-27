import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

/**
 * Evita que una interrupción durante la escritura deje incompleto un fichero que ya no se volvería
 * a solicitar.
 */
export function writeText(path: string, text: string): void {
  writeFileSync(`${path}.tmp`, text);
  renameSync(`${path}.tmp`, path);
}

export function readRecord<T>(path: string): Record<string, T> {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
}

/** El contenido se ordena y se sangra para que el diff de cada actualización sea legible. */
export function writeRecord<T>(path: string, record: Record<string, T>): void {
  const sorted = Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1));
  writeText(path, `${JSON.stringify(Object.fromEntries(sorted), null, 1)}\n`);
}
