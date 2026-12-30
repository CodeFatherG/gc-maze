// Generate maze says how the run goes just below the section it is in. That may be off the screen, so the page brings it on
// at the press, and again when the run ends. A Maker who has scrolled since the press is left where they are.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { holdWorker } from '../support/held-worker.ts';
import { makerPage, waitForRun, type MakerPage } from '../support/maker-page.ts';
import { DESKTOP, PHONE, SMALL_PHONE } from '../support/screens.ts';
import { blockWorkers, failNextRun } from '../support/worker-failures.ts';

const SCREENS = { 'small phone': SMALL_PHONE, phone: PHONE, tablet: { width: 800, height: 1000 }, desktop: DESKTOP };

/** Fully on screen, and not behind the phone's Generate bar. */
async function expectInView(what: Locator): Promise<void> {
  await expect(what).toBeInViewport({ ratio: 1 });
  const covered = await what.evaluate((el) => {
    const bar = document.querySelector('.generate-bar')!; // Your maze is open in these tests
    return getComputedStyle(bar).position === 'fixed' && el.getBoundingClientRect().bottom > bar.getBoundingClientRect().top;
  });
  expect(covered, 'behind the Generate bar').toBe(false);
}

/** Press Generate where it is with the page scrolled as little as can be, without the test scrolling after that. */
async function press(page: Page, u: MakerPage): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  await u.generate.scrollIntoViewIfNeeded();
  const box = (await u.generate.boundingBox())!; // Your maze is open
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Nothing opened or closed by itself. */
async function expectSameSections(u: MakerPage): Promise<void> {
  await expect(u.sectionToggle('Your maze')).toHaveAttribute('aria-expanded', 'true');
  await expect(u.sectionToggle('Check your maze')).toHaveAttribute('aria-expanded', 'false');
}

for (const [where, viewport] of Object.entries(SCREENS)) {
  test(`progress and Done are on screen after Generate maze (${where})`, async ({ page }) => {
    const worker = await holdWorker(page);
    await page.setViewportSize(viewport);
    await page.goto('/');
    const u = makerPage(page);
    await u.seed.fill('70');
    await press(page, u);
    await expect(u.status).toHaveText('Building maze…');
    await expectInView(u.status);
    for (const says of ['Modelling drawer…', 'Testing fit…', 'Done. Using seed 70.']) {
      await worker.next();
      await expect(u.status).toHaveText(says);
    }
    await expectInView(u.status);
    await expectSameSections(u);
  });
}

const MESSAGES: Record<string, { seed: string; says: RegExp; prepare?: (page: Page) => Promise<void>; workersBlocked?: boolean }> = {
  'invalid seed': { seed: 'abc', says: /whole number from 0 to 65535/ },
  'nothing chosen': { seed: '', says: /Choose a difficulty or enter a seed/ },
  'no workers': { seed: '70', says: /Something went wrong/, workersBlocked: true },
  'a crash during the run': { seed: '70', says: /Something went wrong/, prepare: (page) => failNextRun(page, 'crash') },
  'a failed fit test': { seed: '70', says: /failed the fit test 'Walls block'/, prepare: (page) => failNextRun(page, 'fit test') },
};

for (const [where, viewport] of Object.entries(SCREENS)) {
  for (const [name, { seed, says, prepare, workersBlocked }] of Object.entries(MESSAGES)) {
    test(`the message is on screen after Generate maze (${name}, ${where})`, async ({ page }) => {
      if (workersBlocked) await blockWorkers(page);
      await page.setViewportSize(viewport);
      await page.goto('/');
      const u = makerPage(page);
      await u.seed.fill('70'); // clears the difficulty
      await u.seed.fill(seed);
      await prepare?.(page);
      await press(page, u);
      await waitForRun(page);
      await expect(u.alert).toHaveText(says);
      await expectInView(u.alert);
      await expectSameSections(u);
    });
  }
}

test('on a phone, progress shows at once and the page then stays where the Maker scrolls', async ({ page }) => {
  const worker = await holdWorker(page);
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('70');
  await page.evaluate(() => window.scrollTo(0, 0));
  // Pressed, measured and scrolled away in one go, so an animation would show.
  const { bottom, bar } = await u.generate.evaluate((button) => {
    (button as HTMLButtonElement).click();
    const seen = {
      bottom: document.querySelector('[role="status"]')!.getBoundingClientRect().bottom,
      bar: document.querySelector('.generate-bar')!.getBoundingClientRect().top,
    };
    window.scrollTo(0, 0);
    return seen;
  });
  expect(bottom, 'above the bar at the press').toBeLessThanOrEqual(bar);

  for (let i = 0; i < 3; i++) await worker.next(); // modelling, testing, done
  await expect(u.status).toHaveText('Done. Using seed 70.');
  expect(await page.evaluate(() => window.scrollY), 'the page stays where the Maker went').toBe(0);
});
