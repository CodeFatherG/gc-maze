import { defineConfig, devices } from '@playwright/test';
import { testPort } from './test/support/test-port.ts';

// Each copy of the project serves its own site on its own port, and a run never reuses a server already
// listening: that server could be serving another copy's site.
const PORT = testPort(import.meta.dirname);
const LOCAL = `http://127.0.0.1:${PORT}`;

// SITE_URL checks a published copy of the site instead, and starts no server.
const SITE_URL = process.env.SITE_URL;

const CI = Boolean(process.env.CI);
const MINUTE = 60_000;

const MAIN_JOURNEY = '**/main-journey.spec.ts';

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: '**/*.spec.ts',
  retries: 0, // a retry would hide a check that fails only sometimes
  // These limits only stop what is stuck. They are far beyond what a slow or busy machine needs, so that no test fails
  // for being slow; timings are recorded instead.
  timeout: 5 * MINUTE,
  expect: { timeout: MINUTE },
  // On a broken site every test can wait a minute, so CI gives up early. It must do so before the job's own limit
  // (ci.yml), which would stop the run without its recordings and timings.
  maxFailures: CI ? 10 : 0,
  globalTimeout: CI ? 25 * MINUTE : 0,
  reporter: [[CI ? 'dot' : 'list'], ['./test/support/timings-reporter.ts']],
  use: {
    actionTimeout: MINUTE,
    navigationTimeout: MINUTE,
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
