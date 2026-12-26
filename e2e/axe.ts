import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

export const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations;
