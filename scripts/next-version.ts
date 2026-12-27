/**
 * Versión siguiente según el tipo de los PR fusionados. Recibe la última
 * etiqueta como argumento, vacía si no hay ninguna, y los títulos de los PR, uno
 * por línea, por la entrada estándar. Si ninguno se publica, no escribe nada.
 *
 *   echo 'feat: buscar por color' | node scripts/next-version.ts v0.1.0
 */
import { readFileSync } from 'node:fs';

export function nextVersion(last: string, titles: string[]): string {
  const [major = 0, minor = 0, patch = 0] = last
    .replace(/^v/, '')
    .split('.')
    .map(Number);
  if (titles.some((title) => /^\w+(\(.+\))?!:/.test(title)))
    return `v${major + 1}.0.0`;
  if (titles.some((title) => /^feat(\(.+\))?:/.test(title)))
    return `v${major}.${minor + 1}.0`;
  if (titles.some((title) => /^fix(\(.+\))?:/.test(title)))
    return `v${major}.${minor}.${patch + 1}`;
  return '';
}

if (import.meta.main)
  process.stdout.write(
    nextVersion(process.argv[2] ?? '', readFileSync(0, 'utf8').split('\n')),
  );
