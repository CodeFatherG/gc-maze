// The Maker chooses how hard the maze is by its level: Easy, Normal or Hard. Or they type a seed instead, and see how hard
// that maze is before it is made: the level and the seed clear each other.
import { test, expect, type Locator, type Page } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { generateSeed, makerPage, openSection, pressGenerate, type MakerPage } from '../support/maker-page.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { PHONE } from '../support/screens.ts';
import { stlToManifold, readMaze, routeStats, isOpenIn, readBinaryStl, meshReport, DRAWER_MIN } from '../support/stl-check.ts';
import { blockWorkers } from '../support/worker-failures.ts';

/** Which levels show as chosen. */
const pressed = (u: MakerPage): Promise<string[]> =>
  u.difficulty.getByRole('button').evaluateAll((buttons) =>
    buttons.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent.trim()));

/** Open the page where mazes can't be made at all, so whatever it says comes from the page alone. */
async function openWithoutWorker(page: Page): Promise<void> {
  await blockWorkers(page);
  await page.goto('/');
}

/** The text in an error or hint that a field points to with aria-describedby. */
async function describedBy(page: Page, field: Locator): Promise<string> {
  const ids = (await field.getAttribute('aria-describedby')) ?? '';
  const texts = await Promise.all(ids.split(/\s+/).filter(Boolean).map((id) => page.locator(`[id="${id}"]`).innerText()));
  return texts.join(' ');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(makerPage(page).h1).toHaveText('Hide a gift card behind a maze');
});

test('the level pressed is the one that shows as chosen', async ({ page }) => {
  const u = makerPage(page);
  await expect(u.difficulty.getByRole('button')).toHaveText(['Easy', 'Normal', 'Hard']);
  for (const name of ['Easy', 'Hard', 'Normal'] as const) {
    await u.preset(name).click();
    expect(await pressed(u)).toEqual([name]);
  }
});

test('each level makes a maze of that level, and the result says so', async ({ page }) => {
  const u = makerPage(page);
  await fixRandomStart(page, 0);
  for (const [name, seed, moves] of [['Easy', '0', '13'], ['Normal', '1', '24'], ['Hard', '3', '18']] as const) {
    await openSection(page, 'Your maze');
    await u.preset(name).click();
    await pressGenerate(page);
    await expect(u.seedUsed).toHaveText(seed);
    await expect(u.stat('difficulty')).toHaveText(name);
    await expect(u.stat('moves')).toHaveText(moves);
    await expect(u.stepToggle('3 Download')).toBeEnabled();
  }
});

test('a typed seed shows its difficulty at once, for the kind of maze chosen', async ({ page }) => {
  await openWithoutWorker(page);
  const u = makerPage(page);
  await expect(u.seedDifficulty).toHaveText('');
  for (const [seed, sparse, dense] of [
    ['70', 'Between Easy and Normal', 'Normal'],
    ['71', 'Hard', 'Expert'],
    ['0', 'Easy', 'Easy'],
  ]) {
    await u.seed.fill(seed);
    await expect(u.seedDifficulty).toHaveText(`Difficulty: ${sparse}`);
    expect(await describedBy(page, u.seed)).toContain(`Difficulty: ${sparse}`);
    await u.kind('Dense').click();
    await expect(u.seedDifficulty).toHaveText(`Difficulty: ${dense}`);
    await u.kind('Sparse').click();
  }
  for (const notASeed of ['abc', '65536', '-1', '1.5', '']) {
    await u.seed.fill(notASeed);
    await expect(u.seedDifficulty).toHaveText('');
  }
});

test('the seed box names the three ways to type a seed, and a phone offers the keys for all of them', async ({ page }) => {
  const { seed } = makerPage(page);
  const hint = await describedBy(page, seed);
  for (const way of ['0 to 65535', 'sixteen ones and zeros', 'hex marked with an h', '11893', '0010 1110 0111 0101', '2E75h']) {
    expect(hint).toContain(way);
  }
  await expect(seed, 'a number pad has no letters').toHaveAttribute('inputmode', 'text');
});

test('typing a seed clears the level, and choosing a level clears the seed', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const u = makerPage(page);
  await u.preset('Hard').click();
  await expect(u.echo).toHaveText('Hard');

  await u.seed.fill('70');
  expect(await pressed(u)).toEqual([]);
  await expect(page.getByText('Difficulty cleared.', { exact: true })).toBeAttached();
  await expect(u.echo).toHaveText('Seed 70');

  await u.preset('Easy').click();
  expect(await pressed(u)).toEqual(['Easy']);
  await expect(u.seed).toHaveValue('');
  await expect(u.seedDifficulty).toHaveText('');
  await expect(page.getByText('Seed cleared.', { exact: true })).toBeAttached();
  await expect(u.echo).toHaveText('Easy');

  // With neither chosen the bar says nothing, never a bare "Seed".
  await u.seed.fill('70');
  await u.seed.fill('');
  await expect(u.echo).toHaveText('');
});

test('with neither a difficulty nor a seed, Generate asks for one and nothing runs', async ({ page }) => {
  const u = makerPage(page);
  await u.seed.fill('70');
  await u.seed.fill('');
  expect(await pressed(u)).toEqual([]);
  await u.generate.click();
  await expect(u.alert).toHaveText('Choose a difficulty or enter a seed.');
  await openSection(page, 'Check your maze');
  await expect(u.result).toBeHidden();
  await expect(u.generate).toBeEnabled();
});

test('a refused request clears the last maze and its downloads', async ({ page }) => {
  const u = makerPage(page);
  await generateSeed(page, 70);
  await expect(u.stepToggle('3 Download')).toBeEnabled();
  await openSection(page, 'Your maze');
  await u.seed.fill('70000');
  await u.generate.click();
  await expect(u.alert).toHaveText('Seed must be a whole number from 0 to 65535.');
  await openSection(page, 'Check your maze');
  await expect(u.result).toBeHidden();
  await expect(u.stepToggle('3 Download')).toBeDisabled();
  await expect(u.status).toHaveText('');
});

test('an Easy drawer read back from its file is the published Easy maze', async ({ page }) => {
  // Seed 0 is Easy, so a start of 0 takes it.
  const u = makerPage(page);
  await fixRandomStart(page, 0);
  await u.preset('Easy').click();
  await pressGenerate(page);
  await expect(u.seedUsed).toHaveText('0');
  const drawer = await stlToManifold((await download(page, u.stl)).bytes, DRAWER_MIN);
  const { open, exits } = await readMaze(drawer);
  expect(open.size, 'a perfect 5 x 15 maze has 74 openings').toBe(74);
  expect(exits).toHaveLength(1);
  expect(exits[0]).not.toBe(2);
  expect(isOpenIn(open, [2, 0], [2, 1]), 'the first move is a pull').toBe(true);
  expect(routeStats(open, exits[0])).toEqual({ moves: 13, pushes: 1 });
});

test("a typed seed's drawer reads back as a sound maze that starts with a pull", async ({ page }) => {
  const u = makerPage(page);
  await generateSeed(page, 2);
  await expect(u.seedUsed).toHaveText('2');
  const { bytes } = await download(page, u.stl);
  const report = meshReport(readBinaryStl(bytes));
  expect(report.edgesNotSharedByTwo).toBe(0);
  expect(report.bodies).toBe(1);
  const { open, exits } = await readMaze(await stlToManifold(bytes, DRAWER_MIN));
  expect(open.size).toBe(74);
  expect(exits).toHaveLength(1);
  expect(exits[0]).not.toBe(2);
  expect(isOpenIn(open, [2, 0], [2, 1]), 'the first move is a pull').toBe(true);
  expect(routeStats(open, exits[0])).toEqual({ moves: 12, pushes: 0 });
});
