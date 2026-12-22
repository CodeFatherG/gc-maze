import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.ts',
  retries: 0, // a retry would hide a check that fails only sometimes
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'node test/support/serve.ts',
    url: 'http://127.0.0.1:4173/__health',
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
