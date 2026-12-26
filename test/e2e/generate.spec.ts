// The Maker gets a maze from a typed seed, used as it is, or by difficulty, which picks a random seed that fits.
import { test, expect, type Page } from '@playwright/test';
import { generateSeed, makerPage, pressGenerate, type MakerPage, type Preset } from '../support/maker-page.ts';
import { fixRandomStart } from '../support/random-start.ts';

const INVALID = 'Seed must be a whole number from 0 to 65535.';
const SEED_NOTE = "To make this maze again, save this page's link, or note your seed and whether it is sparse or dense.";
const SUMMARY = "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear";

/** Pick by a preset, starting the search at `start`, and wait until the run is over. */
async function pick(page: Page, preset: Preset, start: number): Promise<MakerPage> {
  const u = makerPage(page);
  await fixRandomStart(page, start);
  await u.preset(preset).click();
  await pressGenerate(page);
  return u;
}

async function expectNoAlert(u: MakerPage): Promise<void> {
  await expect(u.alert.filter({ hasText: /\S/ })).toHaveCount(0);
}

async function expectStats(
  u: MakerPage,
  { moves, pushes, wrongTurns, deadEnds }: { moves: number; pushes: number; wrongTurns: number; deadEnds: number },
): Promise<void> {
  await expect(u.stat('moves')).toHaveText(String(moves));
  await expect(u.stat('pushes')).toHaveText(String(pushes));
  await expect(u.stat('wrong-turns')).toHaveText(String(wrongTurns));
  await expect(u.stat('dead-ends')).toHaveText(String(deadEnds));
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
  await expectStats(u, { moves: 21, pushes: 0, wrongTurns: 4, deadEnds: 11 });
  await expectNoAlert(u);
});

test('seed 70 is accepted', async ({ page }) => {
  const u = await generateSeed(page, 70);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('70');
  await expectStats(u, { moves: 23, pushes: 1, wrongTurns: 4, deadEnds: 10 });
  await expectNoAlert(u);
});

test('seed 2 is used as is, and its first move is a pull', async ({ page }) => {
  const u = await generateSeed(page, 2);
  await expect(u.seedUsed).toHaveText('2');
  await expectStats(u, { moves: 22, pushes: 0, wrongTurns: 4, deadEnds: 8 });
  await expect(u.summary).toHaveText(SUMMARY);
  await expectNoAlert(u);
});

test('seed 42 is used as is', async ({ page }) => {
  const u = await generateSeed(page, 42);
  await expect(u.seedUsed).toHaveText('42');
  await expectStats(u, { moves: 46, pushes: 7, wrongTurns: 8, deadEnds: 10 });
  await expectNoAlert(u);
});

test('close to Normal is chosen when the page opens, and there is no checkbox', async ({ page }) => {
  const u = makerPage(page);
  await expect(u.preset('Normal')).toHaveAttribute('aria-pressed', 'true');
  await expect(u.preset('Easy')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.preset('Hard')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.meaning('Close to')).toHaveAttribute('aria-pressed', 'true');
  await expect(u.meaning('At least')).toHaveAttribute('aria-pressed', 'false');
  await expect(u.moves).toHaveValue('30');
  await expect(u.seed).toHaveValue('');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
});

test('picking Hard uses a random seed that is close to Hard', async ({ page }) => {
  // From a start of 70, the first seed within 2 moves of 40 is 71.
  const u = await pick(page, 'Hard', 70);
  await expect(u.seedUsed).toHaveText('71');
  await expectStats(u, { moves: 42, pushes: 5, wrongTurns: 8, deadEnds: 10 });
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
  // The last seed has too few moves for Hard, so a pick starting there carries on from 0 and reaches 3.
  const u = await pick(page, 'Hard', 65535);
  await expect(u.seedUsed).toHaveText('3');
  await expectNoAlert(u);
});

test('a pick that starts on a fitting seed uses it', async ({ page }) => {
  const u = await pick(page, 'Hard', 65500);
  await expect(u.seedUsed).toHaveText('65500');
  await expectNoAlert(u);
});

for (const input of ['-1', '65536', '12.5', 'abc']) {
  test(`out-of-range or non-whole seed "${input}" is refused`, async ({ page }) => {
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

  await expect(u.generate).toBeEnabled();
  await expect(u.result).toHaveCount(1);
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('2');
  await expectNoAlert(u);
});
