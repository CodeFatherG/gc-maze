// Changing the label style gives the maze shown a new link while Copy link stays on screen, so the button must keep the
// Maker's place and must not go on saying that an earlier link was copied.
import { test, expect, type Page } from '@playwright/test';
import { makeMaze, makerPage, waitForRun } from '../support/maker-page.ts';

/** The page, with the message that a link was copied. */
const linkPage = (page: Page) => ({
  ...makerPage(page),
  copied: page.getByText('Link copied.', { exact: true }),
});

async function makeSeed70(page: Page) {
  await page.goto('/');
  await makeMaze(page, 70);
  const u = linkPage(page);
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  return u;
}

test('a keyboard user on Copy link keeps their place when the new link arrives', async ({ page }) => {
  const u = await makeSeed70(page);
  // Pressed and moved in one go, so the button has focus before the run ends.
  await u.copyLink.evaluate((copy, hex) => {
    (hex as HTMLButtonElement).click();
    (copy as HTMLButtonElement).focus();
  }, await u.style('Hex').elementHandle());
  await waitForRun(page);
  await expect(u.label).toHaveText('0046h');
  await expect(u.copyLink).toBeFocused();
});

test('going back to an earlier style does not say its link was just copied', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const u = await makeSeed70(page);
  await u.copyLink.click();
  await expect(u.copied).toBeVisible();
  await u.style('Hex').click();
  await waitForRun(page);
  await expect(u.label).toHaveText('0046h');
  await expect(u.copied).toBeHidden();
  await u.style('Binary dots').click();
  await waitForRun(page);
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expect(u.copied).toBeHidden();
});
