import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

export async function violations(page: Page) {
  // A mitad de una animación, los colores no son los definitivos.
  await page.evaluate(() =>
    Promise.allSettled(
      document.getAnimations().map(({ finished }) => finished),
    ),
  );
  return (await new AxeBuilder({ page }).analyze()).violations;
}
