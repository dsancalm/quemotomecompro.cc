import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { readRecord, writeRecord } from './files.ts';

it('guarda ordenado lo ya buscado, también lo que no se encontró, y sin restos', () => {
  const dir = mkdtempSync(join(tmpdir(), 'files-'));
  const path = join(dir, 'photos.json');
  expect(readRecord(path)).toEqual({});
  writeRecord(path, { b: null, a: { file: 'a.webp' } });
  expect(readRecord(path)).toEqual({ a: { file: 'a.webp' }, b: null });
  expect(readFileSync(path, 'utf8').indexOf('"a"')).toBeLessThan(
    readFileSync(path, 'utf8').indexOf('"b"'),
  );
  expect(readdirSync(dir)).toEqual(['photos.json']);
});
