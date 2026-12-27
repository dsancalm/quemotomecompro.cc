import { describe, expect, it } from 'vitest';
import { nextVersion } from './next-version.ts';

describe('nextVersion', () => {
  it.each([
    ['una función nueva', ['fix: a', 'feat(web): b'], 'v1.3.0'],
    ['una corrección', ['chore: a', 'fix: b'], 'v1.2.4'],
    ['una ruptura', ['feat: a', 'chore(web)!: b'], 'v2.0.0'],
  ])('con %s', (_, titles, expected) => {
    expect(nextVersion('v1.2.3', titles)).toBe(expected);
  });

  it.each([
    ['lo que no cambia la web', ['docs: a', 'ci: b', 'chore: c', '']],
    ['«feat» fuera del tipo', ['docs: feat: a']],
    ['ningún PR', ['']],
  ])('no publica nada con %s', (_, titles) => {
    expect(nextVersion('v1.2.3', titles)).toBe('');
  });

  it('la primera sale de los mismos tipos', () => {
    expect(nextVersion('', ['ci: a', 'fix: b', 'feat: c'])).toBe('v0.1.0');
    expect(nextVersion('', ['ci: a'])).toBe('');
  });
});
