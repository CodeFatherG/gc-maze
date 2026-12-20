import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.mjs',
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'node test/support/serve.mjs',
    url: 'http://127.0.0.1:4173/__health',
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
