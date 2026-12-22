// The page address is the Maker's link: it rebuilds the same maze days later, or for someone else with a printer.
// Nothing is stored anywhere, so the address must hold the seed used and the label style, and opening it must not
// generate anything by itself.
import { test, expect, type Browser, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { fixRandomStart } from '../support/random-start.ts';
import { DRAWER_MIN, decodeSeedLabel, stlToManifold } from '../support/stl-check.ts';

const UNUSABLE = "This link doesn't hold a maze we can rebuild. Check the link, or enter the seed.";
const FAILED = 'Something went wrong while building the maze. Please try again.';
const STYLES = ['Binary dots', 'Hex', 'Decimal'] as const;
type StyleName = (typeof STYLES)[number];
const PHONE = { width: 390, height: 844 };

const ui = (page: Page) => ({
  seed: page.getByLabel('Seed', { exact: true }),
  moves: page.getByRole('textbox', { name: 'Moves', exact: true }),
  pushes: page.getByRole('textbox', { name: 'Push-backs', exact: true }),
  preset: (name: 'Easy' | 'Normal' | 'Hard') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  style: (name: StyleName) =>
    page.getByRole('region', { name: 'Check your maze' }).getByRole('group', { name: 'Seed label' }).getByRole('button', { name, exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
  steps: page.getByRole('navigation', { name: 'Steps' }).getByRole('link'),
  stl: page.getByRole('button', { name: 'Download drawer only (.stl)' }),
  sheet: page.getByRole('button', { name: 'Download solution sheet (.png)' }),
});
type Ui = ReturnType<typeof ui>;

/** Press Generate and wait until the run is over. */
async function run(u: Ui): Promise<void> {
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
}

/** Make the maze of a typed seed. */
async function make(u: Ui, seed: number): Promise<void> {
  await u.seed.fill(String(seed));
  await run(u);
  await expect(u.seedUsed).toHaveText(String(seed));
}

async function expectStyle(u: Ui, chosen: StyleName): Promise<void> {
  for (const name of STYLES) await expect(u.style(name)).toHaveAttribute('aria-pressed', String(name === chosen));
}

/** The form holds this seed and nothing on the difficulty side. */
async function expectSeedFilledIn(u: Ui, seed: string): Promise<void> {
  await expect(u.seed).toHaveValue(seed);
  await expect(u.moves).toHaveValue('');
  await expect(u.pushes).toHaveValue('');
  for (const name of ['Easy', 'Normal', 'Hard'] as const) await expect(u.preset(name)).toHaveAttribute('aria-pressed', 'false');
}

async function expectNothingMade(u: Ui): Promise<void> {
  await expect(u.generate).toBeEnabled();
  await expect(u.status).toHaveText('');
  await expect(u.result).toBeHidden();
}

async function download(page: Page, button: Locator): Promise<Buffer> {
  const [dl] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return fs.readFileSync(await dl.path());
}

/** What the Maker takes away from the maze shown. */
async function takeAway(page: Page) {
  const u = ui(page);
  const stats = await Promise.all(['moves', 'pushes', 'turns', 'dead-ends'].map((s) => page.getByTestId(`stat-${s}`).innerText()));
  return { seed: await u.seedUsed.innerText(), stats, stl: await download(page, u.stl), sheet: await download(page, u.sheet) };
}

test('a maze from a typed seed puts its seed and label style in the address', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await u.style('Hex').click();
  await make(u, 70);
  await expect(page).toHaveURL('/?seed=70&label=hex');
});

test('a maze picked by difficulty puts the seed it settled on in the address', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await fixRandomStart(page, 71); // from 71, Normal takes seed 72
  await run(u);
  await expect(u.seedUsed).toHaveText('72');
  await expect(page).toHaveURL('/?seed=72&label=binary');
});

test('the address keeps the last maze made until another is made', async ({ page }) => {
  // Test-only: once armed, the next run fails as if the worker had crashed.
  await page.addInitScript(() => {
    window.__crashNextRun = false;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      if (window.__crashNextRun) {
        window.__crashNextRun = false;
        this.terminate();
        // A stand-in for the browser's error event: the page reads only these.
        setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'crashed' } as ErrorEvent), 20);
        return undefined;
      }
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  await expect(page).toHaveURL('/?seed=70&label=binary');

  await u.style('Hex').click(); // the same maze, re-engraved
  const seed70 = '/?seed=70&label=hex';
  await expect(page).toHaveURL(seed70);
  await u.seed.fill('abc');
  await expect(page).toHaveURL(seed70);
  await run(u);
  await expect(u.alert).toHaveText('Seed must be a whole number from 0 to 65535.');
  await expect(page).toHaveURL(seed70);

  await u.moves.fill('80');
  await u.pushes.fill('5');
  await run(u);
  await expect(u.alert).toContainText('No maze has close to 80 moves');
  await expect(page).toHaveURL(seed70);

  await page.evaluate(() => {
    window.__crashNextRun = true;
  });
  await u.seed.fill('11893');
  await run(u);
  await expect(u.alert).toHaveText(FAILED);
  await expect(page).toHaveURL(seed70);

  await make(u, 2);
  await expect(page).toHaveURL('/?seed=2&label=hex');
});

test('a maze whose drawer fails a fit test still goes in the address', async ({ page }) => {
  // Test-only: ask the worker to test the drawer in a box without its pin. The page never sends this.
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      if (message && typeof message === 'object' && 'seed' in message) message = { ...message, fault: 'no-pin' };
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  await expect(u.alert).toContainText("failed the fit test 'Walls block'");
  await expect(page).toHaveURL('/?seed=70&label=binary');
});

test('showing the solution leaves the address alone', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  await u.steps.nth(1).click();
  await expect(page).toHaveURL('/?seed=70&label=binary#step-check');
  await page.getByRole('button', { name: 'Show solution' }).click();
  await expect(page.getByRole('button', { name: 'Hide solution' })).toBeVisible();
  await expect(page).toHaveURL('/?seed=70&label=binary#step-check');
});

test('opening a link fills in its seed and style, and waits for Generate', async ({ page }) => {
  const runs: unknown[] = [];
  await page.exposeFunction('recordRun', (message: unknown) => void runs.push(message));
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      void (window as unknown as { recordRun(m: unknown): Promise<void> }).recordRun(message);
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/?seed=72&label=hex');
  const u = ui(page);
  await expectSeedFilledIn(u, '72');
  await expectStyle(u, 'Hex');
  await expectNothingMade(u);
  await expect(u.alert).toBeHidden();

  // The first thing the worker is ever asked for is the Maker's own press of Generate.
  await run(u);
  await expect(u.seedUsed).toHaveText('72');
  await expect.poll(() => runs).toEqual([{ by: 'seed', seed: 72, labelStyle: 'hex' }]);
});

test('the same link gives the same maze, drawer and solution sheet every time', async ({ page, browser, baseURL }) => {
  await page.goto('/');
  const u = ui(page);
  await fixRandomStart(page, 71);
  await u.style('Decimal').click();
  await run(u);
  await expect(page).toHaveURL('/?seed=72&label=decimal');
  const original = await takeAway(page);
  expect(await decodeSeedLabel(await stlToManifold(original.stl, DRAWER_MIN))).toEqual({ style: 'decimal', text: '72', seed: 72 });

  const link = page.url();
  for (const visitor of ['first', 'second']) {
    const again = await openElsewhere(browser, baseURL, link);
    expect(again.seed, visitor).toBe(original.seed);
    expect(again.stats, visitor).toEqual(original.stats);
    expect(again.stl.equals(original.stl), `the ${visitor} visitor gets the same drawer`).toBe(true);
    expect(again.sheet.equals(original.sheet), `the ${visitor} visitor gets the same solution sheet`).toBe(true);
  }
});

/** Open the link as someone else would, in a browser that has never seen the site, and generate. */
async function openElsewhere(browser: Browser, baseURL: string | undefined, link: string) {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await page.goto(link);
    await run(ui(page));
    return await takeAway(page);
  } finally {
    await context.close();
  }
}

test('a link with a bad seed says so and opens with the defaults', async ({ page }) => {
  const u = ui(page);
  for (const query of ['seed=abc', 'seed=70000&label=hex', 'seed=-1', 'seed=1.5', 'seed=', 'label=hex']) {
    await test.step(query, async () => {
      await page.goto(`/?${query}`);
      await expect(u.alert).toHaveText(UNUSABLE);
      await expect(u.seed).toHaveValue('');
      await expect(u.preset('Normal')).toHaveAttribute('aria-pressed', 'true');
      await expect(u.moves).toHaveValue('45');
      await expect(u.pushes).toHaveValue('5');
      await expectStyle(u, 'Binary dots');
      await expectNothingMade(u);
    });
  }
  await page.goto('/');
  await expect(u.seed).toBeVisible();
  await expect(u.alert).toBeHidden();
});

test('the bad link notice is on screen on a phone, and goes once the Maker generates', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/?seed=abc');
  const u = ui(page);
  const notice = page.getByText(UNUSABLE);
  await expect(notice).toBeInViewport({ ratio: 1 });
  const text = (await notice.boundingBox())!; // in view (checked above)
  const button = (await u.generate.boundingBox())!; // the phone bar is always shown
  expect(text.y + text.height, 'the notice is clear of the Generate bar').toBeLessThan(button.y);

  // Even a press that is refused in step 1 shows the Maker has moved on from the link.
  await u.moves.fill('29');
  await u.generate.click();
  await expect(page.getByText("Moves can't be below 30")).toBeVisible();
  await expect(notice).toBeHidden();

  await fixRandomStart(page, 71);
  await u.preset('Normal').click();
  await run(u);
  await expect(page).toHaveURL('/?seed=72&label=binary');
  await expect(notice).toBeHidden();
});

test('a link with a good seed opens whatever else is in it', async ({ page }) => {
  const u = ui(page);
  for (const [query, style] of [
    ['seed=70', 'Binary dots'],
    ['seed=70&label=braille', 'Binary dots'],
    ['seed=70&label=hex&fbclid=abc123', 'Hex'], // chat apps add their own tags to links
    ['utm_source=chat&seed=0070&label=decimal', 'Decimal'],
  ] as const) {
    await test.step(query, async () => {
      await page.goto(`/?${query}`);
      await expectSeedFilledIn(u, '70');
      await expectStyle(u, style);
      await expectNothingMade(u);
      await expect(u.alert).toBeHidden();
    });
  }
});

test('making mazes adds nothing to the browser history', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  const before = await page.evaluate(() => history.length);
  await make(u, 70);
  await make(u, 72);
  await expect(page).toHaveURL('/?seed=72&label=binary');
  expect(await page.evaluate(() => history.length), 'so Back leaves the page').toBe(before);
});

for (const reload of [false, true]) {
  test(`going back after using the step nav keeps the last maze in the address${reload ? ', also after a reload' : ''}`, async ({ page }) => {
    await page.goto('/');
    const u = ui(page);
    await make(u, 70);
    await u.steps.nth(2).click(); // the browser now remembers an address with seed 70
    await expect(page).toHaveURL('/?seed=70&label=binary#step-box');
    await make(u, 72);
    await expect(page).toHaveURL('/?seed=72&label=binary');
    if (reload) await page.reload();
    await page.goBack();
    await expect(page).toHaveURL('/?seed=72&label=binary');
    await expect(u.seed).toHaveValue('72');
    if (!reload) await expect(u.seedUsed).toHaveText('72');
  });
}
