import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:4321/quemotomecompro.cc/';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {},
  },
  projects: [
    { name: 'escritorio', use: devices['Desktop Chrome'] },
    { name: 'movil', use: devices['Pixel 7'] },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    // Con agentes de IA, Astro deja la vista previa en segundo plano y sale.
    env: { ASTRO_PREVIEW_BACKGROUND: '1' },
    url: baseURL,
    // Compila miles de fichas: en CI puede pasar del minuto que Playwright espera si no se dice nada.
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
});
