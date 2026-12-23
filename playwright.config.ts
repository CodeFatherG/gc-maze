import { defineConfig } from '@playwright/test';
import { testPort } from './test/support/test-port.ts';

// Each copy of the project serves its own site on its own port, and a run never reuses a server already
// listening: that server could be serving another copy's site.
const PORT = testPort(import.meta.dirname);
const LOCAL = `http://127.0.0.1:${PORT}`;

// SITE_URL checks a published copy of the site instead, and starts no server. Set it for one command only: the
// unit tests expect the local server.
const SITE_URL = process.env.SITE_URL;

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.ts',
  retries: 0, // a retry would hide a check that fails only sometimes
  use: {
    baseURL: SITE_URL || LOCAL,
    // A failed check keeps a recording in test-results/ (CI uploads it), so a rare failure can be studied.
    trace: 'retain-on-failure',
  },
  webServer: SITE_URL ? undefined : {
    command: 'node test/support/serve.ts',
    env: { PORT: String(PORT) },
    url: `${LOCAL}/__health`,
    reuseExistingServer: false,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
