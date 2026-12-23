import { defineConfig, devices } from '@playwright/test';
import { testPort } from './test/support/test-port.ts';

// Each copy of the project serves its own site on its own port, and a run never reuses a server already
// listening: that server could be serving another copy's site.
const PORT = testPort(import.meta.dirname);
const LOCAL = `http://127.0.0.1:${PORT}`;

// SITE_URL checks a published copy of the site instead, and starts no server.
const SITE_URL = process.env.SITE_URL;

const MAIN_JOURNEY = '**/main-journey.spec.ts';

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
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    // The other browsers and sizes run only what every Maker does, to keep the checks quick.
    { name: 'chromium-phone', testMatch: MAIN_JOURNEY, use: { ...devices['Pixel 7'] } },
    { name: 'firefox', testMatch: MAIN_JOURNEY, use: { browserName: 'firefox' } },
    // Playwright can't make Firefox pretend to be a phone, so this is a phone's screen and touch only.
    { name: 'firefox-phone', testMatch: MAIN_JOURNEY, use: { browserName: 'firefox', viewport: { width: 412, height: 839 }, hasTouch: true } },
    { name: 'webkit', testMatch: MAIN_JOURNEY, use: { browserName: 'webkit' } },
    { name: 'webkit-phone', testMatch: MAIN_JOURNEY, use: { ...devices['iPhone 15'] } },
  ],
});
