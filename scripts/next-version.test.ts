import { describe, expect, it } from 'vitest';
import { nextVersion } from './next-version.ts';

describe('nextVersion', () => {
  it.each([
    ['una función nueva', ['fix: a', 'feat(web): b'], 'v1.3.0'],
    ['una corrección o un cambio de datos', ['chore: a', 'fix: b'], 'v1.2.4'],
    ['una ruptura', ['feat: a', 'fix!: b'], 'v2.0.0'],
    ['«feat» fuera del tipo', ['docs: feat: a'], 'v1.2.4'],
  ])('con %s', (_, subjects, expected) => {
    expect(nextVersion('v1.2.3', subjects)).toBe(expected);
  });

  it('la primera es v0.1.0', () => {
    expect(nextVersion('', ['feat: a'])).toBe('v0.1.0');
  });
});
