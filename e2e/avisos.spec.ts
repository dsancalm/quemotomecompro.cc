import { expect, test } from '@playwright/test';

test('la web publica las licencias del código que distribuye', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Licencias de terceros' }).click();
  await expect(page.locator('body')).toContainText('## react-dom@');
});
