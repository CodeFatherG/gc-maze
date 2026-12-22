// The Maker chooses how hard the maze is: Easy, Normal or Hard, or their own moves and push-backs (never below Easy),
// and whether the maze should be close to those numbers or have at least that many. Or they type a seed instead: the
// numbers and the seed clear each other.
import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { fixRandomStart } from '../support/random-start.ts';
import { stlToManifold, readMaze, routeStats, isOpenIn, readBinaryStl, meshReport, DRAWER_MIN } from '../support/stl-check.ts';

const PHONE = { width: 390, height: 844 };

const ui = (page: Page) => ({
  seed: page.getByRole('textbox', { name: 'Seed', exact: true }),
  preset: (name: 'Easy' | 'Normal' | 'Hard') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  moves: page.getByRole('textbox', { name: 'Moves', exact: true }),
  pushes: page.getByRole('textbox', { name: 'Push-backs', exact: true }),
  meaning: (name: 'Close to' | 'At least') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  range: page.getByTestId('difficulty-range'),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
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

async function expectMeaning(u: Ui, chosen: 'Close to' | 'At least'): Promise<void> {
  for (const name of ['Close to', 'At least'] as const) {
    await expect(u.meaning(name)).toHaveAttribute('aria-pressed', String(name === chosen));
  }
}

/** Open the page where mazes can't be made at all, so whatever it says comes from the page alone. */
async function openWithoutWorker(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // A stand-in that can't be created: it needs none of Worker's members.
    window.Worker = function () {
      throw new DOMException('Workers are blocked', 'SecurityError');
    } as unknown as typeof Worker;
  });
  await page.goto('/');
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

test('close to or at least applies to presets and own numbers alike', async ({ page }) => {
  const u = ui(page);
  await expectMeaning(u, 'Close to');
  await u.meaning('At least').click();
  await expectMeaning(u, 'At least');
  expect(await pressed(u), 'the preset stays chosen').toEqual(['Normal']);
  for (const [name, moves, pushes] of [['Easy', '30', '0'], ['Normal', '45', '5'], ['Hard', '50', '7']] as const) {
    await u.preset(name).click();
    expect(await pressed(u)).toEqual([name]);
    await expect(u.moves).toHaveValue(moves);
    await expect(u.pushes).toHaveValue(pushes);
    await expectMeaning(u, 'At least');
  }
  await u.meaning('Close to').click();
  await expectMeaning(u, 'Close to');
  expect(await pressed(u)).toEqual(['Hard']);
  await expect(u.moves).toHaveValue('50');
  await expect(u.pushes).toHaveValue('7');
  await u.meaning('Close to').click();
  await expectMeaning(u, 'Close to');

  await u.meaning('At least').click();
  await u.moves.fill('60');
  await expectMeaning(u, 'At least');
  expect(await pressed(u)).toEqual([]);
});

test('the page shows the moves and push-backs the maze will have before it is made', async ({ page }) => {
  await openWithoutWorker(page);
  const u = ui(page);
  await expect(u.range).toHaveText("You'll get 43 to 47 moves and 4 to 6 push-backs.");
  await u.preset('Easy').click();
  await expect(u.range).toHaveText("You'll get 30 to 32 moves and 0 to 1 push-backs.");
  await u.preset('Hard').click();
  await expect(u.range).toHaveText("You'll get 48 to 52 moves and 6 to 8 push-backs.");
  for (const field of [u.moves, u.pushes]) expect(await describedBy(page, field)).toContain("You'll get 48 to 52 moves");

  await u.moves.fill('76');
  await u.pushes.fill('5');
  await expect(u.range).toHaveText("You'll get 74 moves and 5 push-backs.");
  await u.meaning('At least').click();
  await u.moves.fill('60');
  await expect(u.range).toHaveText("You'll get 60 to 74 moves and 5 to 27 push-backs.");

  // Numbers that are refused under their field promise nothing.
  await u.moves.fill('29');
  await expect(u.range).toHaveText('');
  await u.moves.fill('');
  await expect(u.range).toHaveText('');
});

test('typing a seed clears the difficulty, and using the difficulty clears the seed', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const u = ui(page);
  await u.preset('Hard').click();
  await expect(u.echo).toHaveText('Hard');
  await u.meaning('At least').click();
  await expect(u.echo).toHaveText('Hard, at least');

  await u.seed.fill('70');
  expect(await pressed(u)).toEqual([]);
  await expect(u.moves).toHaveValue('');
  await expect(u.pushes).toHaveValue('');
  await expect(page.getByText('Difficulty cleared.', { exact: true })).toBeAttached();
  await expect(u.echo).toHaveText('Seed 70');
  await expect(u.range).toHaveText('');

  // Close to or at least is only a setting: a seed doesn't change it, and changing it doesn't clear the seed.
  await expectMeaning(u, 'At least');
  await u.meaning('Close to').click();
  await expectMeaning(u, 'Close to');
  await expect(u.seed).toHaveValue('70');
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

  // With neither chosen the bar says nothing, never a bare "Seed".
  await u.seed.fill('70');
  await u.seed.fill('');
  await expect(u.echo).toHaveText('');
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

test('numbers no maze has are refused at once, with numbers that work', async ({ page }) => {
  // The maze has 75 positions and a route never visits one twice, so no route is longer than 74 moves.
  const refusal = 'No maze has at least 75 moves and 5 push-backs. Try 74 moves and 5 push-backs.';
  await openWithoutWorker(page);
  const u = ui(page);
  await u.meaning('At least').click();
  await u.moves.fill('75');
  await expect(u.range).toHaveText(refusal);
  await u.generate.click();
  await expect(u.alert, 'refused by the page, without trying to make a maze').toHaveText(refusal);
  await expect(u.result).toBeHidden();
  await expect(u.generate).toBeEnabled();

  await u.moves.fill('74');
  await expect(u.range).toHaveText("You'll get 74 moves and 5 to 27 push-backs.");
});

test('a refused request clears the last maze and its downloads', async ({ page }) => {
  const u = ui(page);
  await u.seed.fill('70');
  await run(u);
  await expect(u.stl).toBeEnabled();
  await u.moves.fill('30');
  await u.pushes.fill('12');
  await u.generate.click();
  await expect(u.alert).toHaveText('No maze has close to 30 moves and 12 push-backs. Try 30 moves and 7 push-backs.');
  await expect(u.result).toBeHidden();
  await expect(u.stl).toBeHidden();
  await expect(u.status).toHaveText('');
});

test('at least picks a maze with the numbers or more', async ({ page }) => {
  const u = ui(page);
  await fixRandomStart(page, 0);
  await u.meaning('At least').click();
  await u.moves.fill('65');
  await run(u);
  await expect(u.seedUsed).toHaveText('21');
  await expect(page.getByTestId('stat-moves')).toHaveText('71');
  await expect(page.getByTestId('stat-pushes')).toHaveText('17');
  await expect(u.stl).toBeEnabled();
});

test('a demand near the longest possible maze is met closely', async ({ page }) => {
  const u = ui(page);
  await fixRandomStart(page, 0);
  await u.moves.fill('65');
  await run(u);
  await expect(u.seedUsed).toHaveText('207');
  await expect(page.getByTestId('stat-moves')).toHaveText('65');
  await expect(page.getByTestId('stat-pushes')).toHaveText('6');
  await expect(u.stl).toBeEnabled();
});

test('an Easy drawer read back from its file is close to Easy, not Normal', async ({ page }) => {
  // From a start of 0, Easy takes seed 0: 30 moves and no push-backs, too few for Normal's 45 and 5.
  const u = ui(page);
  await fixRandomStart(page, 0);
  await u.preset('Easy').click();
  await run(u);
  await expect(u.seedUsed).toHaveText('0');
  const drawer = await stlToManifold(await download(page, u.stl), DRAWER_MIN);
  const { open, exits } = await readMaze(drawer);
  expect(open.size, 'a perfect 5 x 15 maze has 74 openings').toBe(74);
  expect(exits).toHaveLength(1);
  expect(exits[0]).not.toBe(2);
  expect(isOpenIn(open, [2, 0], [2, 1]), 'the first move is a pull').toBe(true);
  const stats = routeStats(open, exits[0]);
  expect(stats).toEqual({ moves: 30, pushes: 0 });
  expect(stats.moves >= 30 && stats.moves <= 32 && stats.pushes <= 1, "close to Easy's 30 and 0").toBe(true);
  expect(stats.moves >= 43 && stats.pushes >= 4, "too easy to be close to Normal's 45 and 5").toBe(false);
});

test("a typed seed's drawer reads back as a sound maze that starts with a pull", async ({ page }) => {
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
  expect(isOpenIn(open, [2, 0], [2, 1]), 'the first move is a pull').toBe(true);
  expect(routeStats(open, exits[0])).toEqual({ moves: 43, pushes: 6 });
});
