// The Maker chooses how hard the maze is: Easy, Normal or Hard, or their own moves and push-backs (never below Easy),
// with or without a first pull; or types a seed instead. Each way clears the other.
import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { fixRandomStart } from '../support/random-start.ts';
import { stlToManifold, readMaze, routeStats, isOpenIn, readBinaryStl, meshReport, DRAWER_MIN } from '../support/stl-check.ts';

const PHONE = { width: 390, height: 844 };
const SUMMARY_NO_PULL = "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push";

const ui = (page: Page) => ({
  seed: page.getByRole('textbox', { name: 'Seed', exact: true }),
  preset: (name: 'Easy' | 'Normal' | 'Hard') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  moves: page.getByRole('textbox', { name: 'Moves', exact: true }),
  pushes: page.getByRole('textbox', { name: 'Push-backs', exact: true }),
  firstPull: page.getByRole('checkbox', { name: 'The first move is a pull' }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
  summary: page.getByTestId('fit-summary'),
  stl: page.getByRole('button', { name: 'Download drawer only (.stl)' }),
  // The phone's Generate bar repeats what Generate will use.
  echo: page.locator('.generate-bar > span[aria-hidden="true"]'),
});
type Ui = ReturnType<typeof ui>;

/** Which presets show as chosen, in the order Easy, Normal, Hard. */
async function pressed(u: Ui): Promise<string[]> {
  const out: string[] = [];
  for (const name of ['Easy', 'Normal', 'Hard'] as const) {
    if ((await u.preset(name).getAttribute('aria-pressed')) === 'true') out.push(name);
  }
  return out;
}

async function run(u: Ui): Promise<void> {
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
}

/** The text in an error or hint that a field points to with aria-describedby. */
async function describedBy(page: Page, field: Locator): Promise<string> {
  const ids = (await field.getAttribute('aria-describedby')) ?? '';
  const texts = await Promise.all(ids.split(/\s+/).filter(Boolean).map((id) => page.locator(`[id="${id}"]`).innerText()));
  return texts.join(' ');
}

async function download(page: Page, button: Locator): Promise<Buffer> {
  const [dl] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return fs.readFileSync(await dl.path());
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hide a gift card behind a maze');
});

test('each preset fills in its moves and push-backs and shows as chosen', async ({ page }) => {
  const u = ui(page);
  for (const [name, moves, pushes] of [['Easy', '30', '0'], ['Hard', '50', '7'], ['Normal', '45', '5']] as const) {
    await u.preset(name).click();
    await expect(u.moves).toHaveValue(moves);
    await expect(u.pushes).toHaveValue(pushes);
    expect(await pressed(u)).toEqual([name]);
  }
});

test('changing the numbers shows no preset unless they match one', async ({ page }) => {
  const u = ui(page);
  await u.moves.fill('60');
  expect(await pressed(u)).toEqual([]);
  await u.moves.fill('50');
  await u.pushes.fill('7');
  expect(await pressed(u)).toEqual(['Hard']);
  await u.pushes.fill('8');
  expect(await pressed(u)).toEqual([]);
  await u.moves.fill('30');
  await u.pushes.fill('0');
  expect(await pressed(u)).toEqual(['Easy']);
});

test('typing a seed clears the difficulty, and using the difficulty clears the seed', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const u = ui(page);
  await u.preset('Hard').click();
  await expect(u.echo).toHaveText('Hard');

  await u.seed.fill('70');
  expect(await pressed(u)).toEqual([]);
  await expect(u.moves).toHaveValue('');
  await expect(u.pushes).toHaveValue('');
  await expect(page.getByText('Difficulty cleared.', { exact: true })).toBeAttached();
  await expect(u.echo).toHaveText('Seed 70');

  await u.preset('Easy').click();
  await expect(u.seed).toHaveValue('');
  await expect(page.getByText('Seed cleared.', { exact: true })).toBeAttached();
  await expect(u.echo).toHaveText('Easy');

  await u.moves.fill('60');
  await expect(u.echo).toHaveText('Custom');

  await u.seed.fill('70');
  await u.moves.fill('45');
  await expect(u.seed).toHaveValue('');

  await u.seed.fill('70');
  await u.firstPull.uncheck();
  await expect(u.seed).toHaveValue('');
});

test('moves or push-backs below Easy are refused under the field and nothing runs', async ({ page }) => {
  const u = ui(page);
  await u.seed.fill('70');
  await run(u);
  await expect(u.seedUsed).toHaveText('70');
  const status = await u.status.innerText();

  await u.preset('Normal').click();
  await u.moves.fill('29');
  await u.generate.click();
  await expect(u.moves).toHaveAttribute('aria-invalid', 'true');
  expect(await describedBy(page, u.moves)).toContain("Moves can't be below 30, Easy's lowest.");
  await expect(u.moves).toBeFocused();
  // Nothing ran: the last result and status stay as they were.
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.status).toHaveText(status);
  await expect(u.generate).toBeEnabled();

  await u.moves.fill('30');
  await expect(u.moves).not.toHaveAttribute('aria-invalid', 'true');
  expect(await describedBy(page, u.moves)).not.toContain("can't be below");

  await u.pushes.fill('-1');
  await u.generate.click();
  await expect(u.pushes).toHaveAttribute('aria-invalid', 'true');
  expect(await describedBy(page, u.pushes)).toContain("Push-backs can't be below 0, Easy's lowest.");
  await expect(u.seedUsed).toHaveText('70');

  await u.pushes.fill('5');
  await u.moves.fill('12.5');
  await u.generate.click();
  await expect(u.moves).toHaveAttribute('aria-invalid', 'true');
  expect(await describedBy(page, u.moves)).toContain('Moves must be a whole number, 30 or more.');
  await expect(u.seedUsed).toHaveText('70');
});

test('with neither a difficulty nor a seed, Generate asks for one and nothing runs', async ({ page }) => {
  const u = ui(page);
  await u.seed.fill('70');
  await u.seed.fill('');
  expect(await pressed(u)).toEqual([]);
  await u.generate.click();
  await expect(u.alert).toHaveText('Choose a difficulty or enter a seed.');
  await expect(u.result).toBeHidden();
  await expect(u.generate).toBeEnabled();
});

test('a demand no seed meets ends saying so', async ({ page }) => {
  // No seed has more than 64 moves.
  const u = ui(page);
  await u.moves.fill('65');
  await run(u);
  await expect(u.alert).toHaveText('No seed has at least 65 moves and 5 push-backs with a first pull. Lower the minimums.');
  await expect(u.result).toBeHidden();
});

test('with the first pull unticked, a maze without one can be picked and its drawer released', async ({ page }) => {
  // From a start of 2, Normal without a first pull takes seed 2 itself (48 moves, 8 push-backs, first move a slide).
  const u = ui(page);
  await fixRandomStart(page, 2);
  await u.firstPull.uncheck();
  await run(u);
  await expect(u.seedUsed).toHaveText('2');
  await expect(u.summary).toHaveText(SUMMARY_NO_PULL);
  await expect(u.stl).toBeEnabled();
});

test('an Easy drawer read back from its file meets Easy, not Normal', async ({ page }) => {
  // From a start of 10, Easy takes seed 10: 32 moves and no push-backs, too few for Normal's 45 and 5.
  const u = ui(page);
  await fixRandomStart(page, 10);
  await u.preset('Easy').click();
  await run(u);
  await expect(u.seedUsed).toHaveText('10');
  const drawer = await stlToManifold(await download(page, u.stl), DRAWER_MIN);
  const { open, exits } = await readMaze(drawer);
  expect(open.size, 'a perfect 5 x 15 maze has 74 openings').toBe(74);
  expect(exits).toHaveLength(1);
  expect(exits[0]).not.toBe(2);
  expect(isOpenIn(open, [2, 0], [2, 1]), 'the first move is a pull').toBe(true);
  const stats = routeStats(open, exits[0]);
  expect(stats).toEqual({ moves: 32, pushes: 0 });
  expect(stats.moves >= 30 && stats.pushes >= 0, "meets Easy's 30 and 0").toBe(true);
  expect(stats.moves >= 45 && stats.pushes >= 5, "would fail Normal's 45 and 5").toBe(false);
});

test('a typed seed without a first pull reads back as a sound maze with no first pull', async ({ page }) => {
  const u = ui(page);
  await u.seed.fill('2');
  await run(u);
  await expect(u.seedUsed).toHaveText('2');
  const bytes = await download(page, u.stl);
  const report = meshReport(readBinaryStl(bytes));
  expect(report.edgesNotSharedByTwo).toBe(0);
  expect(report.bodies).toBe(1);
  const { open, exits } = await readMaze(await stlToManifold(bytes, DRAWER_MIN));
  expect(open.size).toBe(74);
  expect(exits).toHaveLength(1);
  expect(exits[0]).not.toBe(2);
  expect(isOpenIn(open, [2, 0], [2, 1]), 'the first move is not a pull').toBe(false);
  expect(routeStats(open, exits[0])).toEqual({ moves: 48, pushes: 8 });
});
