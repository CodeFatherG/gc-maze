// The Maker gets a maze from a typed seed, used as it is, or by difficulty, which picks a random seed of that level.
import { test, expect, type Page } from '@playwright/test';
import { generateSeed, makerPage, openSection, pressGenerate, waitForRun, type MakerPage, type Preset } from '../support/maker-page.ts';
import { fixRandomStart } from '../support/random-start.ts';

const INVALID = 'Seed must be a whole number from 0 to 65535.';
const SEED_NOTE = "To make this maze again, save this page's link, or note your seed and whether it is sparse or dense.";
const SUMMARY = "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear";

/** Pick by level, starting the search at `start`, and wait until the run is over. */
async function pick(page: Page, preset: Preset, start: number): Promise<MakerPage> {
  const u = makerPage(page);
  await fixRandomStart(page, start);
  await openSection(page, 'Your maze');
  await u.preset(preset).click();
  await pressGenerate(page);
  return u;
}

async function expectNoAlert(u: MakerPage): Promise<void> {
  await expect(u.alert.filter({ hasText: /\S/ })).toHaveCount(0);
}

async function expectStats(u: MakerPage, difficulty: string, moves: number, pushes: number, wrongSlides: number): Promise<void> {
  await expect(u.stat('difficulty')).toHaveText(difficulty);
  await expect(u.stat('moves')).toHaveText(String(moves));
  await expect(u.stat('pushes')).toHaveText(String(pushes));
  await expect(u.stat('wrong-slides')).toHaveText(String(wrongSlides));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(makerPage(page).h1).toHaveText(
    'Hide a gift card behind a maze',
  );
});

test('seed 11893 is accepted with its stats', async ({ page }) => {
  const u = await generateSeed(page, 11893);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('11893');
  await expectStats(u, 'Easy', 14, 0, 10);
  await expectNoAlert(u);
});

test('a seed typed as a drawer shows it, in binary or hex, makes the same maze as in decimal', async ({ page }) => {
  for (const typed of ['0010 1110 0111 0101', '2E75h', '0x2E75']) {
    await test.step(typed, async () => {
      await page.goto('/');
      const u = makerPage(page);
      await u.seed.fill(typed);
      await expect(u.seedDifficulty).toHaveText('Difficulty: Easy');
      await pressGenerate(page);
      await expect(u.seedUsed).toHaveText('11893');
      await expectStats(u, 'Easy', 14, 0, 10);
      await expect(page).toHaveURL('/?seed=11893&label=binary');
      await expectNoAlert(u);
    });
  }
});

test('seed 70, between two levels, is accepted', async ({ page }) => {
  const u = await generateSeed(page, 70);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('70');
  await expectStats(u, 'Between Easy and Normal', 12, 1, 14);
  await expectNoAlert(u);
});

test('seed 2 is used as is, and its first move is a pull', async ({ page }) => {
  const u = await generateSeed(page, 2);
  await expect(u.seedUsed).toHaveText('2');
  await expectStats(u, 'Easy', 12, 0, 8);
  await expect(u.summary).toHaveText(SUMMARY);
  await expectNoAlert(u);
});

test('seed 42 is used as is', async ({ page }) => {
  const u = await generateSeed(page, 42);
  await expect(u.seedUsed).toHaveText('42');
  await expectStats(u, 'Hard', 30, 4, 19);
  await expectNoAlert(u);
});

test('Normal is chosen when the page opens, and there is no number of moves to set', async ({ page }) => {
  const u = makerPage(page);
  await expect(u.preset('Normal')).toHaveAttribute('aria-pressed', 'true');
  await expect(u.preset('Easy')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.preset('Hard')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.seed).toHaveValue('');
  await expect(page.locator('input[type="text"]'), 'only the seed').toHaveCount(1);
  await expect(page.getByRole('button', { name: /close to|at least/i })).toHaveCount(0);
  await expect(page.getByRole('checkbox'), 'the extras come with the downloads').toHaveCount(0);
});

test('picking Hard uses a random seed that is Hard', async ({ page }) => {
  // From a start of 70, the first Hard seed is 71.
  const u = await pick(page, 'Hard', 70);
  await expect(u.seedUsed).toHaveText('71');
  await expectStats(u, 'Hard', 14, 2, 32);
  await expectNoAlert(u);
});

test('every result says how to make the maze again', async ({ page }) => {
  let u = await generateSeed(page, 70);
  await expect(u.seedNote).toHaveText(SEED_NOTE);
  await expect(u.seedNote).toBeVisible();
  u = await pick(page, 'Normal', 71);
  await expect(u.seedUsed).toHaveText('72');
  await expect(u.seedNote).toHaveText(SEED_NOTE);
  await expect(u.seedNote).toBeVisible();
});

test('picking by difficulty wraps past 65535 to 0', async ({ page }) => {
  // The last seed is Normal, so a pick starting there carries on from 0 and reaches 3.
  const u = await pick(page, 'Hard', 65535);
  await expect(u.seedUsed).toHaveText('3');
  await expectNoAlert(u);
});

test('a pick that starts on a seed of its level uses it', async ({ page }) => {
  const u = await pick(page, 'Hard', 65500);
  await expect(u.seedUsed).toHaveText('65500');
  await expectNoAlert(u);
});

for (const input of ['-1', '65536', '12.5', 'abc', '2E75']) {
  test(`seed that can't be read "${input}" is refused`, async ({ page }) => {
    const u = await generateSeed(page, input);
    await expect(u.alert).toHaveText(INVALID);
    await expect(u.result).toBeHidden();
  });
}

test('boundary seeds 0 and 65535 are used as is', async ({ page }) => {
  let u = await generateSeed(page, 0);
  await expect(u.seedUsed).toHaveText('0');
  u = await generateSeed(page, 65535);
  await expect(u.seedUsed).toHaveText('65535');
});

test('Generate is disabled with progress text while a run is in progress', async ({ page }) => {
  const u = makerPage(page);
  await u.seed.fill('2');

  const seen = await u.generate.evaluate((button: HTMLButtonElement) => {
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

  await waitForRun(page);
  await openSection(page, 'Check your maze');
  await expect(u.result).toHaveCount(1);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('2');
  await expectNoAlert(u);
});
