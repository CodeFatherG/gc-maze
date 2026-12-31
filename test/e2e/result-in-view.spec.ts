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
    const bar = document.querySelector('.generate-bar')!;
    if (!bar.getClientRects().length) return false; // it goes when Your maze closes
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

async function expectOpen(u: MakerPage, open: 'Your maze' | 'Check your maze'): Promise<void> {
  for (const name of ['Your maze', 'Check your maze'] as const) {
    await expect(u.sectionToggle(name)).toHaveAttribute('aria-expanded', String(name === open));
  }
}

for (const [where, viewport] of Object.entries(SCREENS)) {
  test(`progress shows after Generate maze, then Check your maze opens with Done above it (${where})`, async ({ page }) => {
    const worker = await holdWorker(page);
    await page.setViewportSize(viewport);
    await page.goto('/');
    const u = makerPage(page);
    await u.seed.fill('70');
    await press(page, u);
    await expect(u.status).toHaveText('Building maze…');
    await expectInView(u.status);
    await expectOpen(u, 'Your maze');
    for (const says of ['Modelling drawer…', 'Testing fit…', 'Done. Using seed 70.']) {
      await worker.next();
      await expect(u.status).toHaveText(says);
    }
    await expectOpen(u, 'Check your maze');
    await expectInView(u.status);
    await expectInView(u.sectionToggle('Check your maze'));
    // Generate, which was pressed, is hidden now, so a keyboard goes on from the heading of what opened.
    await expect(u.sectionToggle('Check your maze')).toBeFocused();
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
      await expectOpen(u, 'Your maze'); // to change the choice, or try again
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

test('a Maker choosing the next maze while one is made can go on choosing', async ({ page }) => {
  const worker = await holdWorker(page);
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('70');
  await u.generate.click();
  await u.seed.fill('7');
  while (await u.generate.isDisabled()) await worker.next(); // it is off for as long as the run goes on
  await expect(u.status).toHaveText('Done. Using seed 70.');
  await expectOpen(u, 'Your maze');
  await expect(u.seed).toBeFocused();
  await u.seed.press('End');
  await page.keyboard.type('1');
  await expect(u.seed).toHaveValue('71');
});

test('Check your maze opens even if Your maze was closed while the maze was made', async ({ page }) => {
  const worker = await holdWorker(page);
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('70');
  await u.generate.click();
  await u.sectionToggle('Your maze').click();
  while (await u.generate.isDisabled()) await worker.next();
  await expectOpen(u, 'Check your maze');
});

test('a Maker who has gone to another part of the page keeps their place in it when the maze is made', async ({ page }) => {
  const worker = await holdWorker(page);
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('70');
  await u.generate.click();
  const licence = page.getByRole('link', { name: /^Licence/ });
  await licence.focus();
  while (await u.generate.isDisabled()) await worker.next(); // it is off for as long as the run goes on
  await expectOpen(u, 'Check your maze');
  await expect(licence).toBeFocused();
});
