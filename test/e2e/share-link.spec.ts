// The page address is the Maker's link: it rebuilds the same maze days later, or for someone else with a printer.
// Nothing is stored anywhere, so the address must hold the seed used and the label style, and opening it must not
// generate anything by itself.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { LABEL_STYLES, makeMaze, makerPage, openSection, pressGenerate, waitForRun, type LabelStyle, type MakerPage } from '../support/maker-page.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { PHONE } from '../support/screens.ts';
import { failNextRun } from '../support/worker-failures.ts';
import { runs, watchRuns } from '../support/worker-runs.ts';
import { DRAWER_MIN, decodeSeedLabel, stlToManifold } from '../support/stl-check.ts';

const UNUSABLE = "This link doesn't hold a maze we can rebuild. Check the link, or enter the seed.";
const FAILED = 'Something went wrong while building the maze. Please try again.';

async function expectStyle(u: MakerPage, chosen: LabelStyle): Promise<void> {
  for (const name of LABEL_STYLES) await expect(u.style(name)).toHaveAttribute('aria-pressed', String(name === chosen));
}

/** The form holds this seed, says how hard it is, and has no level chosen. */
async function expectSeedFilledIn(u: MakerPage, seed: string, difficulty: string): Promise<void> {
  await expect(u.seed).toHaveValue(seed);
  await expect(u.seedDifficulty).toHaveText(`Difficulty: ${difficulty}`);
  for (const name of ['Easy', 'Normal', 'Hard'] as const) await expect(u.preset(name)).toHaveAttribute('aria-pressed', 'false');
}

async function expectNothingMade(u: MakerPage): Promise<void> {
  await expect(u.generate).toBeEnabled();
  await expect(u.status).toHaveText('');
  await expect(u.result).toBeHidden();
}

/** What the Maker takes away from the maze shown. */
async function takeAway(page: Page) {
  const u = makerPage(page);
  const stats = await Promise.all(['difficulty', 'moves', 'pushes', 'wrong-slides'].map((s) => u.stat(s).innerText()));
  return { seed: await u.seedUsed.innerText(), stats, stl: (await download(page, u.stl)).bytes, sheet: (await download(page, u.sheet)).bytes };
}

test('a maze from a typed seed puts its seed and label style in the address', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await openSection(page, 'Check your maze');
  await u.style('Hex').click();
  await makeMaze(page, 70);
  await expect(page).toHaveURL('/?seed=70&label=hex');
});

test('a maze picked by difficulty puts the seed it settled on in the address', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await fixRandomStart(page, 71); // from 71, Normal takes seed 72
  await pressGenerate(page);
  await expect(u.seedUsed).toHaveText('72');
  await expect(page).toHaveURL('/?seed=72&label=binary');
});

test('the address keeps the last maze made until another is made', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await makeMaze(page, 70);
  await expect(page).toHaveURL('/?seed=70&label=binary');

  await u.style('Hex').click(); // the same maze, re-engraved
  await waitForRun(page);
  const seed70 = '/?seed=70&label=hex';
  await expect(page).toHaveURL(seed70);
  await openSection(page, 'Your maze');
  await u.seed.fill('abc');
  await expect(page).toHaveURL(seed70);
  await pressGenerate(page);
  await expect(u.alert).toHaveText('Seed must be a whole number from 0 to 65535.');
  await expect(page).toHaveURL(seed70);

  await openSection(page, 'Your maze');
  await u.seed.fill('');
  await pressGenerate(page);
  await expect(u.alert).toHaveText('Choose a difficulty or enter a seed.');
  await expect(page).toHaveURL(seed70);

  await failNextRun(page, 'crash');
  await openSection(page, 'Your maze');
  await u.seed.fill('11893');
  await pressGenerate(page);
  await expect(u.alert).toHaveText(FAILED);
  await expect(page).toHaveURL(seed70);

  await makeMaze(page, 2);
  await expect(page).toHaveURL('/?seed=2&label=hex');
});

test('a maze whose drawer fails a fit test still goes in the address', async ({ page }) => {
  await page.goto('/');
  await failNextRun(page, 'fit test');
  const u = makerPage(page);
  await makeMaze(page, 70);
  await expect(u.alert).toContainText("failed the fit test 'Walls block'");
  await expect(page).toHaveURL('/?seed=70&label=binary');
});

test('showing the solution leaves the address alone', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await makeMaze(page, 70);
  await u.stepLinks.nth(0).click();
  await expect(page).toHaveURL('/?seed=70&label=binary#step-maze');
  await openSection(page, 'Check your maze');
  await u.showSolution.click();
  await expect(u.hideSolution).toBeVisible();
  await expect(page).toHaveURL('/?seed=70&label=binary#step-maze');
});

test('opening a link fills in its seed and style, and waits for Generate', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/?seed=72&label=hex');
  const u = makerPage(page);
  await expectSeedFilledIn(u, '72', 'Normal');
  await openSection(page, 'Check your maze');
  await expectStyle(u, 'Hex');
  await expectNothingMade(u);
  await expect(u.alert).toBeHidden();

  // The first thing the worker is ever asked for is the Maker's own press of Generate.
  await pressGenerate(page);
  await expect(u.seedUsed).toHaveText('72');
  await expect.poll(() => runs(page)).toEqual([{ by: 'seed', seed: 72, mazeKind: 'sparse', labelStyle: 'hex' }]);
});

test('the same link gives the same maze, drawer and solution sheet every time', async ({ page, browser, baseURL }) => {
  await page.goto('/');
  const u = makerPage(page);
  await fixRandomStart(page, 71);
  await openSection(page, 'Check your maze');
  await u.style('Decimal').click();
  await pressGenerate(page);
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
    await pressGenerate(page);
    return await takeAway(page);
  } finally {
    await context.close();
  }
}

test('a link with a bad seed says so and opens with the defaults', async ({ page }) => {
  const u = makerPage(page);
  for (const query of ['seed=abc', 'seed=70000&label=hex', 'seed=-1', 'seed=1.5', 'seed=', 'label=hex']) {
    await test.step(query, async () => {
      await page.goto(`/?${query}`);
      await expect(u.alert).toHaveText(UNUSABLE);
      await expect(u.seed).toHaveValue('');
      await expect(u.preset('Normal')).toHaveAttribute('aria-pressed', 'true');
      await expect(u.seedDifficulty).toHaveText('');
      await openSection(page, 'Check your maze');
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
  const u = makerPage(page);
  const notice = page.getByText(UNUSABLE);
  await expect(notice).toBeInViewport({ ratio: 1 });
  const text = (await notice.boundingBox())!; // in view (checked above)
  const button = (await u.generate.boundingBox())!; // the phone bar shows while Your maze is open
  expect(text.y + text.height, 'the notice is clear of the Generate bar').toBeLessThan(button.y);

  // Even a press that is refused shows the Maker has moved on from the link.
  await u.seed.fill('70000');
  await u.generate.click();
  await expect(u.alert).toHaveText('Seed must be a whole number from 0 to 65535.');
  await expect(notice).toBeHidden();

  await fixRandomStart(page, 71);
  await openSection(page, 'Your maze');
  await u.preset('Normal').click();
  await pressGenerate(page);
  await expect(page).toHaveURL('/?seed=72&label=binary');
  await expect(notice).toBeHidden();
});

test('a link with a good seed opens whatever else is in it', async ({ page }) => {
  const u = makerPage(page);
  for (const [query, style] of [
    ['seed=70', 'Binary dots'],
    ['seed=70&label=braille', 'Binary dots'],
    ['seed=70&label=hex&fbclid=abc123', 'Hex'], // chat apps add their own tags to links
    ['utm_source=chat&seed=0070&label=decimal', 'Decimal'],
  ] as const) {
    await test.step(query, async () => {
      await page.goto(`/?${query}`);
      await expectSeedFilledIn(u, '70', 'Between Easy and Normal');
      await openSection(page, 'Check your maze');
      await expectStyle(u, style);
      await expectNothingMade(u);
      await expect(u.alert).toBeHidden();
    });
  }
});

test('making mazes adds nothing to the browser history', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  const before = await page.evaluate(() => history.length);
  await makeMaze(page, 70);
  await makeMaze(page, 72);
  await expect(page).toHaveURL('/?seed=72&label=binary');
  expect(await page.evaluate(() => history.length), 'so Back leaves the page').toBe(before);
});

for (const reload of [false, true]) {
  test(`going back after using the step nav keeps the last maze in the address${reload ? ', also after a reload' : ''}`, async ({ page }) => {
    await page.goto('/');
    const u = makerPage(page);
    await makeMaze(page, 70);
    await u.stepLinks.nth(1).click(); // the browser now remembers an address with seed 70
    await expect(page).toHaveURL('/?seed=70&label=binary#step-customise');
    await makeMaze(page, 72);
    await expect(page).toHaveURL('/?seed=72&label=binary');
    if (reload) await page.reload();
    await page.goBack();
    await expect(page).toHaveURL('/?seed=72&label=binary');
    if (!reload) await expect(u.seedUsed).toHaveText('72');
    await openSection(page, 'Your maze');
    await expect(u.seed).toHaveValue('72');
  });
}
