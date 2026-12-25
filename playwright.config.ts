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
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
