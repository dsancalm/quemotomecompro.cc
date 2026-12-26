import { describe, expect, it } from 'vitest';
import { catalog } from '~/catalog';
import { DUEL, ERAS, LANDMARKS } from './eras';

describe('motos de la portada', () => {
  it('siguen en el catálogo, que se actualiza solo cada mes', () => {
    const ids = new Set(catalog.map(({ id }) => id));
    const shown = [...ERAS.map(({ id }) => id), ...DUEL, ...LANDMARKS];
    expect(shown.filter((id) => !ids.has(id))).toEqual([]);
  });
});
