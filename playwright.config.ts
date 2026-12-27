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
    // Cuando se ejecuta desde un agente de IA, Astro deja la vista previa en segundo plano y
    // termina.
    env: { ASTRO_PREVIEW_BACKGROUND: '1' },
    url: baseURL,
    // La compilación genera miles de fichas. En CI puede superar el minuto que Playwright espera
    // por defecto.
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
  },
});
