import { defineConfig, devices } from '@playwright/test';

const PORT = 4322;
const BASE = `http://localhost:${PORT}/inderpe-tournaments/`;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: BASE, trace: 'retain-on-failure' },
  projects: [
    {
      name: 'movil',
      use: { ...devices['Pixel 5'], viewport: { width: 360, height: 740 } },
    },
    {
      name: 'escritorio',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    // Build con el snapshot de fixture (sin red ni token) y servidor de previsualización.
    command: `npm run build:fixture && npx astro preview --port ${PORT} --ignore-lock`,
    url: BASE,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
