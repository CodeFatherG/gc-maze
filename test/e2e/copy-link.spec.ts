// The Maker sends the maze shown to someone in one action, because a phone's browser often shortens or hides the page
// address. The page must never say a link was copied when it wasn't, and must never hand over another maze's link.
import { test, expect, type Page } from '@playwright/test';
import { BUTTON, generateSeed, makeMaze, makerPage, openSection, pressGenerate, waitForRun } from '../support/maker-page.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { PHONE, SMALL_PHONE } from '../support/screens.ts';
import { failNextRun } from '../support/worker-failures.ts';

const COPIED = 'Link copied.';
const NOT_COPIED = "Your browser didn't let us copy the link. Here it is to copy yourself:";
const NOTHING_COPIED_YET = 'whatever the Maker copied before';

/** The page, with what only sending the link uses. */
const linkPage = (page: Page) => ({
  ...makerPage(page),
  share: page.getByRole('button', { name: 'Share link', exact: true }),
  // Announced to screen readers as it appears.
  copied: page.locator('[aria-live="polite"]').getByText(COPIED, { exact: true }),
  notCopied: page.locator('[aria-live="polite"]').getByText(NOT_COPIED),
});

/**
 * Give the browser a share menu, or none. The test browser has no menu of its own, so this stands in for the device's: it
 * records what it was given, then fails with the named error, or succeeds.
 */
async function shareMenu(page: Page, menu: 'none' | 'works' | 'AbortError' | 'InvalidStateError' | 'NotAllowedError'): Promise<void> {
  await page.addInitScript((outcome) => {
    window.__shared = [];
    const share = async (data?: ShareData) => {
      window.__shared.push(data ?? {});
      if (outcome !== 'works') throw new DOMException('from the test share menu', outcome);
    };
    Object.defineProperty(navigator, 'share', { configurable: true, value: outcome === 'none' ? undefined : share });
  }, menu);
}
const shared = (page: Page) => page.evaluate(() => window.__shared);

/** Wait until the share menu was used once and the page has dealt with how it ended. */
async function expectSharedOnce(page: Page, link: string): Promise<void> {
  await expect.poll(() => shared(page)).toEqual([{ url: link }]);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
}

/** Let the page use the clipboard, and put something else on it first. */
async function fillClipboard(page: Page): Promise<void> {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate((text) => navigator.clipboard.writeText(text), NOTHING_COPIED_YET);
}
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test("on a computer, Copy link copies the maze's full link and says so", async ({ page, baseURL }) => {
  await shareMenu(page, 'works'); // some computers have one too, but there a copied link is what the Maker wants
  await page.goto('/');
  await fillClipboard(page);
  const u = linkPage(page);
  await openSection(page, 'Check your maze');
  await u.style('Hex').click();
  await makeMaze(page, 70);
  await expect(u.copied).toBeHidden();
  await u.copyLink.focus();
  await page.keyboard.press('Enter');
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=hex`);
  expect(await shared(page)).toEqual([]);
  await expect(u.share).toHaveCount(0);
});

test('the button copies the link of the maze shown, not of the inputs', async ({ page, baseURL }) => {
  await page.goto('/');
  await fillClipboard(page);
  const u = linkPage(page);
  await makeMaze(page, 70);
  await openSection(page, 'Your maze');
  await u.seed.fill('11893');
  await u.stepLinks.nth(0).click(); // leaves #step-maze in the address
  await openSection(page, 'Check your maze');
  await u.copyLink.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);

  await u.style('Hex').click(); // re-engraves the maze shown
  await waitForRun(page);
  await expect(u.copied, "the re-engraved maze's link isn't copied yet").toBeHidden();
  await u.copyLink.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=hex`);

  await fixRandomStart(page, 71); // from 71, Normal takes seed 72
  await openSection(page, 'Your maze');
  await u.preset('Normal').click();
  await pressGenerate(page);
  await expect(u.seedUsed).toHaveText('72');
  await expect(u.copied, "the new maze's link isn't copied yet").toBeHidden();
  await u.copyLink.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=72&label=hex`);
});

test('the button is there only while a maze is shown', async ({ page }) => {
  await page.goto('/?seed=70&label=binary');
  const u = linkPage(page);
  await expect(u.seed).toHaveValue('70');
  await openSection(page, 'Check your maze');
  await expect(u.copyLink, 'a link was opened, but no maze made').toBeHidden();
  await pressGenerate(page);
  await expect(u.copyLink).toBeVisible();

  // Looked at in the same moment as the press, so the run can't end in between.
  const duringRun = await u.generate.evaluate((button) => {
    (button as HTMLButtonElement).click();
    return {
      status: document.querySelector('[role="status"]')?.textContent,
      buttons: [...document.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => b.textContent.trim()),
    };
  });
  expect(duringRun.status).toBe('Building maze…');
  expect(duringRun.buttons).not.toContain(BUTTON.copyLink);
  await waitForRun(page);
  await expect(u.copyLink).toBeVisible();

  await generateSeed(page, 'abc');
  await expect(u.alert).toContainText('whole number');
  await expect(u.copyLink, 'the request was refused').toBeHidden();

  await makeMaze(page, 70);
  await expect(u.copyLink).toBeVisible();
  await failNextRun(page, 'crash');
  await pressGenerate(page);
  await expect(u.alert).toContainText('Something went wrong');
  await expect(u.copyLink, 'the run failed').toBeHidden();
});

test('a maze whose drawer failed a fit test can still be sent', async ({ page, baseURL }) => {
  await page.goto('/');
  await failNextRun(page, 'fit test');
  await fillClipboard(page);
  const u = linkPage(page);
  await makeMaze(page, 70);
  await expect(u.alert).toContainText('failed the fit test');
  await u.copyLink.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);
});

for (const [why, noClipboard] of [['the browser refuses', false], ['the browser has no clipboard', true]] as const) {
  test(`when the link can't be copied, the page shows it in full (${why})`, async ({ page, baseURL }) => {
    // Without the clipboard permission, the test browser refuses to copy.
    if (noClipboard) await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.setViewportSize(SMALL_PHONE);
    await page.goto('/');
    const u = linkPage(page);
    await makeMaze(page, 70);
    await u.copyLink.click();
    await expect(u.notCopied).toBeVisible();
    await expect(page.getByText(`${baseURL}/?seed=70&label=binary`, { exact: true })).toBeVisible();
    await expect(u.copied).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
}

test.describe('on a touch device', () => {
  test.use({ hasTouch: true, viewport: PHONE });

  test("Share link opens the share menu with the maze's link", async ({ page, baseURL }) => {
    await shareMenu(page, 'works');
    await page.goto('/');
    await fillClipboard(page);
    const u = linkPage(page);
    await makeMaze(page, 70);
    await expect(u.copyLink).toHaveCount(0);
    await u.share.tap();
    await expectSharedOnce(page, `${baseURL}/?seed=70&label=binary`);
    expect(await clipboard(page)).toBe(NOTHING_COPIED_YET);
    await expect(u.copied).toBeHidden();
  });

  test('without a share menu, Copy link copies the link', async ({ page, baseURL }) => {
    await shareMenu(page, 'none');
    await page.goto('/');
    await fillClipboard(page);
    const u = linkPage(page);
    await makeMaze(page, 70);
    await expect(u.share).toHaveCount(0);
    await u.copyLink.tap();
    await expect(u.copied).toBeVisible();
    expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);
  });

  for (const [what, error] of [['closing the share menu', 'AbortError'], ['pressing again while the share menu is open', 'InvalidStateError']] as const) {
    test(`${what} copies nothing and says nothing`, async ({ page, baseURL }) => {
      await shareMenu(page, error);
      await page.goto('/');
      await fillClipboard(page);
      const u = linkPage(page);
      await makeMaze(page, 70);
      await u.share.tap();
      await expectSharedOnce(page, `${baseURL}/?seed=70&label=binary`);
      expect(await clipboard(page)).toBe(NOTHING_COPIED_YET);
      await expect(u.copied).toBeHidden();
      await expect(u.notCopied).toBeHidden();
    });
  }

  test('a share that fails copies the link instead', async ({ page, baseURL }) => {
    await shareMenu(page, 'NotAllowedError');
    await page.goto('/');
    await fillClipboard(page);
    const u = linkPage(page);
    await makeMaze(page, 70);
    await u.share.tap();
    await expect(u.copied).toBeVisible();
    expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);
  });
});
