// The Maker gets a maze from a typed seed, used as it is, or by difficulty, which picks a random seed that fits.
import { test, expect, type Page } from '@playwright/test';
import { fixRandomStart } from '../support/random-start.ts';

const INVALID = 'Seed must be a whole number from 0 to 65535.';
const SEED_NOTE = "To make this maze again, save this page's link or note your seed.";
const SUMMARY = "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear";

const ui = (page: Page) => ({
  seed: page.getByLabel('Seed', { exact: true }),
  difficulty: page.getByRole('group', { name: 'Difficulty' }),
  preset: (name: 'Easy' | 'Normal' | 'Hard') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  meaning: (name: 'Close to' | 'At least') => page.getByRole('button', { name, exact: true }),
  moves: page.getByRole('textbox', { name: 'Moves', exact: true }),
  pushes: page.getByRole('textbox', { name: 'Push-backs', exact: true }),
  generate: page.getByRole('button', { name: 'Generate' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
  seedNote: page.getByTestId('seed-note'),
  summary: page.getByTestId('fit-summary'),
  stat: (name: string) => page.getByTestId(`stat-${name}`),
});
type Ui = ReturnType<typeof ui>;

/** Enter a seed, press Generate and wait until the run is over. */
async function generate(page: Page, seed: number | string): Promise<Ui> {
  const u = ui(page);
  await u.seed.fill(String(seed));
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
  return u;
}

/** Pick by a preset, starting the search at `start`, and wait until the run is over. */
async function pick(page: Page, preset: 'Easy' | 'Normal' | 'Hard', start: number): Promise<Ui> {
  const u = ui(page);
  await fixRandomStart(page, start);
  await u.preset(preset).click();
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
  return u;
}

async function expectNoAlert(u: Ui): Promise<void> {
  await expect(u.alert.filter({ hasText: /\S/ })).toHaveCount(0);
}

async function expectStats(
  u: Ui,
  { moves, pushes, turns, deadEnds }: { moves: number; pushes: number; turns: number; deadEnds: number },
): Promise<void> {
  await expect(u.stat('moves')).toHaveText(String(moves));
  await expect(u.stat('pushes')).toHaveText(String(pushes));
  await expect(u.stat('turns')).toHaveText(String(turns));
  await expect(u.stat('dead-ends')).toHaveText(String(deadEnds));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Hide a gift card behind a maze',
  );
});

test('seed 11893 is accepted with its stats', async ({ page }) => {
  const u = await generate(page, 11893);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('11893');
  await expectStats(u, { moves: 43, pushes: 4, turns: 30, deadEnds: 10 });
  await expectNoAlert(u);
});

test('seed 70 is accepted', async ({ page }) => {
  const u = await generate(page, 70);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('70');
  await expectStats(u, { moves: 44, pushes: 5, turns: 29, deadEnds: 11 });
  await expectNoAlert(u);
});

test('seed 2 is used as is, and its first move is a pull', async ({ page }) => {
  const u = await generate(page, 2);
  await expect(u.seedUsed).toHaveText('2');
  await expectStats(u, { moves: 43, pushes: 6, turns: 28, deadEnds: 11 });
  await expect(u.summary).toHaveText(SUMMARY);
  await expectNoAlert(u);
});

test('seed 42 is used as is', async ({ page }) => {
  const u = await generate(page, 42);
  await expect(u.seedUsed).toHaveText('42');
  await expectStats(u, { moves: 68, pushes: 19, turns: 29, deadEnds: 4 });
  await expectNoAlert(u);
});

test('close to Normal is chosen when the page opens, and there is no checkbox', async ({ page }) => {
  const u = ui(page);
  await expect(u.preset('Normal')).toHaveAttribute('aria-pressed', 'true');
  await expect(u.preset('Easy')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.preset('Hard')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.meaning('Close to')).toHaveAttribute('aria-pressed', 'true');
  await expect(u.meaning('At least')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.moves).toHaveValue('45');
  await expect(u.pushes).toHaveValue('5');
  await expect(u.seed).toHaveValue('');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});

test('picking Hard uses a random seed that is close to Hard', async ({ page }) => {
  // From a start of 70, the first seed within 2 moves and 1 push-back of 50 and 7 is 74.
  const u = await pick(page, 'Hard', 70);
  await expect(u.seedUsed).toHaveText('74');
  await expectStats(u, { moves: 51, pushes: 6, turns: 33, deadEnds: 9 });
  await expectNoAlert(u);
});

test('every result says how to make the maze again', async ({ page }) => {
  let u = await generate(page, 70);
  await expect(u.seedNote).toHaveText(SEED_NOTE);
  await expect(u.seedNote).toBeVisible();
  u = await pick(page, 'Normal', 71);
  await expect(u.seedUsed).toHaveText('72');
  await expect(u.seedNote).toHaveText(SEED_NOTE);
  await expect(u.seedNote).toBeVisible();
});

test('picking by difficulty wraps past 65535 to 0', async ({ page }) => {
  // The last seed has too few push-backs for Hard, so a pick starting there carries on from 0 and reaches 1.
  const u = await pick(page, 'Hard', 65535);
  await expect(u.seedUsed).toHaveText('1');
  await expectNoAlert(u);
});

test('a pick that starts on a fitting seed uses it', async ({ page }) => {
  const u = await pick(page, 'Hard', 65500);
  await expect(u.seedUsed).toHaveText('65500');
  await expectNoAlert(u);
});

for (const input of ['-1', '65536', '12.5', 'abc']) {
  test(`out-of-range or non-whole seed "${input}" is refused`, async ({ page }) => {
    const u = await generate(page, input);
    await expect(u.alert).toHaveText(INVALID);
    await expect(u.result).toBeHidden();
  });
}

test('boundary seeds 0 and 65535 are used as is', async ({ page }) => {
  let u = await generate(page, 0);
  await expect(u.seedUsed).toHaveText('0');
  u = await generate(page, 65535);
  await expect(u.seedUsed).toHaveText('65535');
});

test('Generate is disabled with progress text while a run is in progress', async ({ page }) => {
  const u = ui(page);
  await u.seed.fill('2');

  const seen = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === 'Generate maze',
    )!; // the page always has its Generate button
    const status = document.querySelector('[role="status"]');
    const snap = () => ({ disabled: button.disabled, status: status ? status.textContent : null });
    button.click();
    const afterFirst = snap();
    button.click();
    const afterSecond = snap();
    return { afterFirst, afterSecond };
  });

  for (const s of [seen.afterFirst, seen.afterSecond]) {
    expect(s.disabled).toBe(true);
    expect(s.status).toContain('Building maze…');
  }

  await expect(u.generate).toBeEnabled();
  await expect(u.result).toHaveCount(1);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('2');
  await expectNoAlert(u);
});
