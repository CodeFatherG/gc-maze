import { defineConfig, devices, type Project } from '@playwright/test';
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
const EVERY_SEED = '**/every-seed.spec.ts';
const FIFTY_MAZES = '**/endurance.spec.ts';

// Staging and Release run everything. Everyday runs (npm test, pull requests) leave out Firefox, WebKit and one long test,
// so they are quick.
const EVERYTHING = process.env.EVERYTHING === '1';

const OTHER_BROWSERS: Project[] = [
  { name: 'firefox', testMatch: [MAIN_JOURNEY, EVERY_SEED], use: { browserName: 'firefox' } },
  // Playwright can't make Firefox pretend to be a phone, so this is a phone's screen and touch only.
  { name: 'firefox-phone', testMatch: MAIN_JOURNEY, use: { browserName: 'firefox', viewport: { width: 412, height: 839 }, hasTouch: true } },
  { name: 'webkit', testMatch: [MAIN_JOURNEY, EVERY_SEED], use: { browserName: 'webkit' } },
  { name: 'webkit-phone', testMatch: MAIN_JOURNEY, use: { ...devices['iPhone 15'] } },
];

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
  // Playwright would use half the cores, which is only one worker on GitHub's smallest machine.
  workers: CI ? 2 : undefined,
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
    { name: 'chromium', testIgnore: EVERYTHING ? [] : FIFTY_MAZES, use: { browserName: 'chromium' } },
    // The other browsers and sizes run only what every Maker does, and that they make the same mazes, to keep the checks quick.
    { name: 'chromium-phone', testMatch: MAIN_JOURNEY, use: { ...devices['Pixel 7'] } },
    ...(EVERYTHING ? OTHER_BROWSERS : []),
  ],
});
