/**
 * Versión siguiente según Conventional Commits. Recibe la última etiqueta como
 * argumento y los asuntos de los commits, uno por línea, por la entrada estándar.
 *
 *   git log --format=%s v0.1.0..HEAD | node scripts/next-version.ts v0.1.0
 */
import { readFileSync } from 'node:fs';

export function nextVersion(last: string, subjects: string[]): string {
  if (!last) return 'v0.1.0';
  const [major = 0, minor = 0, patch = 0] = last
    .replace(/^v/, '')
    .split('.')
    .map(Number);
  if (subjects.some((subject) => /^\w+(\(.+\))?!:/.test(subject)))
    return `v${major + 1}.0.0`;
  if (subjects.some((subject) => /^feat(\(.+\))?:/.test(subject)))
    return `v${major}.${minor + 1}.0`;
  return `v${major}.${minor}.${patch + 1}`;
}

if (import.meta.main)
  console.log(
    nextVersion(process.argv[2] ?? '', readFileSync(0, 'utf8').split('\n')),
  );
