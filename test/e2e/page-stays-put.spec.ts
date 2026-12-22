// Generate maze moves the page only when that helps: never on a desktop or tablet, and on a phone not away from a number the
// Maker has to correct in step 1.
import { test, expect, type Page } from '@playwright/test';

// On a tablet the steps stack as on a phone, but Generate sits in step 1, right above step 2.
const WIDER = { desktop: { width: 1280, height: 720 }, tablet: { width: 800, height: 1000 } };
const PHONE = { width: 390, height: 844 };

const ui = (page: Page) => ({
  seed: page.getByRole('textbox', { name: 'Seed', exact: true }),
  moves: page.getByRole('textbox', { name: 'Moves', exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  alert: page.getByRole('alert'),
  seedUsed: page.getByTestId('seed-used'),
});

for (const [where, viewport] of Object.entries(WIDER)) {
  test(`on a ${where}, Generate maze doesn't move the page`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const u = ui(page);
    const scrollY = () => page.evaluate(() => window.scrollY);

    for (const [seed, outcome] of [['70', u.seedUsed], ['abc', u.alert]] as const) {
      await u.seed.fill(seed);
      await u.generate.scrollIntoViewIfNeeded();
      const before = await scrollY();
      expect(before, 'scrolled down to the button').toBeGreaterThan(0);
      await u.generate.click();
      await expect(outcome).toHaveText(/\S/);
      await expect(u.generate).toBeEnabled();
      expect(await scrollY(), `after seed ${seed}`).toBe(before);
    }
  });
}

test('on a phone, a refused number is on screen after Generate maze', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const u = ui(page);
  await u.moves.fill('29');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(u.moves).not.toBeInViewport();
  const button = (await u.generate.boundingBox())!; // the phone bar is always shown
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);

  await expect(u.moves).toBeFocused();
  await expect(u.moves).toBeInViewport({ ratio: 1 });
  const error = page.getByText("Moves can't be below 30");
  await expect(error).toBeInViewport({ ratio: 1 });
  const box = (await error.boundingBox())!; // in view (checked above)
  expect(box.y + box.height, 'clear of the Generate bar').toBeLessThanOrEqual(button.y);
});
