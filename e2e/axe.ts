import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export async function violations(page: Page) {
  // A mitad de una animación, los colores no son los definitivos.
  // `finished` no sirve: el de una transición de vista puede no cumplirse nunca.
  await expect
    .poll(() =>
      page.evaluate(() =>
        document
          .getAnimations()
          .some(({ playState }) => playState === 'running'),
      ),
    )
    .toBe(false);
  return (await new AxeBuilder({ page }).analyze()).violations;
}
