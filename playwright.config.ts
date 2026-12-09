import { randomUUID } from 'node:crypto';
import { defineConfig } from '@playwright/test';

// Management tests permanently delete fixtures. Give each run its own database by default.
process.env.PLAYWRIGHT_DATA_DIR ??= `.local/e2e-${randomUUID()}`;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  workers: 1,
  globalSetup: './tests/setup.ts',
  globalTeardown: './tests/teardown.ts',
  reporter: [['list'], ['json', { outputFile: 'artifacts/playwright-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:5176',
    headless: true,
    hasTouch: true,
    launchOptions: {
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
    },
    trace: 'retain-on-failure',
  },
});
