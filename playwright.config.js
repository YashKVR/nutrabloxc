import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 90000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://localhost:3847',
    browserName: 'chromium',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3847',
    reuseExistingServer: false,
    timeout: 120000,
    env: {
      DATA_FILE: 'data/e2e-store.json',
      FILES_DIR: 'data/e2e-files',
      APP_PASSWORD: 'e2e-secret',
    },
  },
  globalSetup: './e2e/global-setup.js',
});
