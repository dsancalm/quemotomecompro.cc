import { expect, it } from 'vitest';
import { groups, types } from './menu';

// Al actualizar el catálogo, una moto puede perder su foto o salir de sus listas, y el menú enseñaría un hueco.
it('cada tipo y cada grupo de listas tiene una moto distinta', () => {
  for (const rows of [types, groups]) {
    const photos = rows.map(({ face }) => face?.src);
    expect(photos).not.toContain(undefined);
    expect(new Set(photos)).toHaveLength(rows.length);
  }
});
