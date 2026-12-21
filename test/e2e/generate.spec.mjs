// AC-2 … AC-10: the Maker turns a seed into an accepted maze (Normal difficulty).
import { test, expect } from '@playwright/test';

const FIRST_PULL = (seed) =>
  `Seed ${seed}'s first move isn't a pull, so its number couldn't be seen. Turn on search or pick another seed.`;
const TOO_EASY = (seed) => `Seed ${seed} is too easy. Turn on search or pick another seed.`;
const INVALID = 'Seed must be a whole number from 0 to 65535.';

const ui = (page) => ({
  seed: page.getByLabel('Seed', { exact: true }),
  search: page.getByLabel('Find the next seed if this one is too easy'),
  generate: page.getByRole('button', { name: 'Generate' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
  note: page.getByTestId('search-note'),
  stat: (name) => page.getByTestId(`stat-${name}`),
});

/** Enter a seed, set search, press Generate and wait until the run is over. */
async function generate(page, seed, { search }) {
  const u = ui(page);
  await u.seed.fill(String(seed));
  await u.search.setChecked(search);
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
  return u;
}

async function expectNoAlert(u) {
  await expect(u.alert.filter({ hasText: /\S/ })).toHaveCount(0);
}

async function expectStats(u, { moves, pushes, turns, deadEnds }) {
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
  const u = await generate(page, 11893, { search: false });
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('11893');
  await expectStats(u, { moves: 58, pushes: 11, turns: 33, deadEnds: 9 });
  await expectNoAlert(u);
  await expect(u.note).toBeHidden();
});

test('seed 70 is accepted', async ({ page }) => {
  const u = await generate(page, 70, { search: false });
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('70');
  await expectStats(u, { moves: 46, pushes: 6, turns: 28, deadEnds: 13 });
  await expectNoAlert(u);
});

test("seed 2 is rejected because its first move isn't a pull", async ({ page }) => {
  const u = await generate(page, 2, { search: false });
  await expect(u.alert).toHaveText(FIRST_PULL(2));
  await expect(u.result).toBeHidden();
});

test("seed 22 is rejected because its first move isn't a pull", async ({ page }) => {
  const u = await generate(page, 22, { search: false });
  await expect(u.alert).toHaveText(FIRST_PULL(22));
  await expect(u.result).toBeHidden();
});

test('seed 42 is rejected as too easy', async ({ page }) => {
  const u = await generate(page, 42, { search: false });
  await expect(u.alert).toHaveText(TOO_EASY(42));
  await expect(u.result).toBeHidden();
});

test('search is on by default', async ({ page }) => {
  await expect(ui(page).search).toBeChecked();
});

test('search from seed 2 uses seed 70 and says so', async ({ page }) => {
  const u = await generate(page, 2, { search: true });
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.note).toBeVisible();
  await expect(u.note).toHaveText("Seed 2 didn't pass, so I used seed 70");
  await expectStats(u, { moves: 46, pushes: 6, turns: 28, deadEnds: 13 });
  await expectNoAlert(u);
});

test('search from an accepted seed shows no note', async ({ page }) => {
  const u = await generate(page, 70, { search: true });
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.note).toBeHidden();
});

test('search stops at 65535 without wrapping', async ({ page }) => {
  const u = await generate(page, 65482, { search: true });
  await expect(u.alert).toHaveText('No seed from 65482 to 65535 passed. Pick a lower seed.');
  await expect(u.result).toBeHidden();
});

test('search can land on the last acceptable seed', async ({ page }) => {
  const u = await generate(page, 65481, { search: true });
  await expect(u.result).toBeVisible();
  await expect(u.seedUsed).toHaveText('65481');
  await expect(u.note).toBeHidden();
});

for (const input of ['-1', '65536', '12.5', 'abc', '']) {
  for (const search of [false, true]) {
    test(`out-of-range or non-whole seed "${input}" is refused (search ${search ? 'on' : 'off'})`, async ({ page }) => {
      const u = await generate(page, input, { search });
      await expect(u.alert).toHaveText(INVALID);
      await expect(u.result).toBeHidden();
    });
  }
}

test('boundary seeds 0 and 65535 are allowed', async ({ page }) => {
  let u = await generate(page, 0, { search: false });
  await expect(u.alert).toHaveText(TOO_EASY(0));
  u = await generate(page, 65535, { search: false });
  await expect(u.alert).toHaveText(TOO_EASY(65535));
});

test('Generate is disabled with progress text while a run is in progress', async ({ page }) => {
  const u = ui(page);
  await u.seed.fill('2');
  await u.search.setChecked(true);

  const seen = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === 'Generate maze',
    );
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
  await expect(u.seedUsed).toHaveText('70');
  await expectNoAlert(u);
});
