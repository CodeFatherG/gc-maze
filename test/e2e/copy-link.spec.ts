// The Maker sends the maze shown to someone in one action, because a phone's browser often shortens or hides the page
// address. The page must never say a link was copied when it wasn't, and must never hand over another maze's link.
import { test, expect, type Page } from '@playwright/test';
import { fixRandomStart } from '../support/random-start.ts';

const COPIED = 'Link copied.';
const NOT_COPIED = "Your browser didn't let us copy the link. Here it is to copy yourself:";
const NOTHING_COPIED_YET = 'whatever the Maker copied before';
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 640 };

const ui = (page: Page) => ({
  seed: page.getByRole('textbox', { name: 'Seed', exact: true }),
  hex: page.getByRole('button', { name: 'Hex', exact: true }),
  normal: page.getByRole('button', { name: 'Normal', exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  alert: page.getByRole('alert'),
  seedUsed: page.getByTestId('seed-used'),
  steps: page.getByRole('navigation', { name: 'Steps' }).getByRole('link'),
  copy: page.getByRole('button', { name: 'Copy link', exact: true }),
  share: page.getByRole('button', { name: 'Share link', exact: true }),
  // Announced to screen readers as it appears.
  copied: page.locator('[aria-live="polite"]').getByText(COPIED, { exact: true }),
  notCopied: page.locator('[aria-live="polite"]').getByText(NOT_COPIED),
});
type Ui = ReturnType<typeof ui>;

/** Press Generate and wait until the run is over. */
async function run(u: Ui): Promise<void> {
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
}

/** Make the maze of a typed seed. */
async function make(u: Ui, seed: number): Promise<void> {
  await u.seed.fill(String(seed));
  await run(u);
  await expect(u.seedUsed).toHaveText(String(seed));
}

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
  const u = ui(page);
  await u.hex.click();
  await make(u, 70);
  await expect(u.copied).toBeHidden();
  await u.copy.focus();
  await page.keyboard.press('Enter');
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=hex`);
  expect(await shared(page)).toEqual([]);
  await expect(u.share).toHaveCount(0);
});

test('the button copies the link of the maze shown, not of the inputs', async ({ page, baseURL }) => {
  await page.goto('/');
  await fillClipboard(page);
  const u = ui(page);
  await make(u, 70);
  await u.seed.fill('11893');
  await u.steps.nth(1).click(); // leaves #step-check in the address
  await u.copy.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);

  await u.hex.click(); // re-engraves the maze shown
  await expect(u.generate).toBeEnabled();
  await expect(u.copied, "the re-engraved maze's link isn't copied yet").toBeHidden();
  await u.copy.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=hex`);

  await fixRandomStart(page, 71); // from 71, Normal takes seed 72
  await u.normal.click();
  await run(u);
  await expect(u.seedUsed).toHaveText('72');
  await expect(u.copied, "the new maze's link isn't copied yet").toBeHidden();
  await u.copy.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=72&label=hex`);
});

test('the button is there only while a maze is shown', async ({ page }) => {
  // Test-only: once armed, the next run fails as if the worker had crashed.
  await page.addInitScript(() => {
    window.__crashNextRun = false;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      if (window.__crashNextRun) {
        window.__crashNextRun = false;
        this.terminate();
        // A stand-in for the browser's error event: the page reads only these.
        setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'crashed' } as ErrorEvent), 20);
        return undefined;
      }
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/?seed=70&label=binary');
  const u = ui(page);
  await expect(u.seed).toHaveValue('70');
  await expect(u.copy, 'a link was opened, but no maze made').toBeHidden();
  await run(u);
  await expect(u.copy).toBeVisible();

  // Looked at in the same moment as the press, so the run can't end in between.
  const duringRun = await u.generate.evaluate((button) => {
    (button as HTMLButtonElement).click();
    return {
      status: document.querySelector('[role="status"]')?.textContent,
      buttons: [...document.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => b.textContent.trim()),
    };
  });
  expect(duringRun.status).toBe('Building maze…');
  expect(duringRun.buttons).not.toContain('Copy link');
  await expect(u.copy).toBeVisible();

  await u.seed.fill('abc');
  await run(u);
  await expect(u.alert).toContainText('whole number');
  await expect(u.copy, 'the request was refused').toBeHidden();

  await make(u, 70);
  await expect(u.copy).toBeVisible();
  await page.evaluate(() => {
    window.__crashNextRun = true;
  });
  await run(u);
  await expect(u.alert).toContainText('Something went wrong');
  await expect(u.copy, 'the run failed').toBeHidden();
});

test('a maze whose drawer failed a fit test can still be sent', async ({ page, baseURL }) => {
  // Test-only: ask the worker to test the drawer in a box without its pin. The page never sends this.
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      if (message && typeof message === 'object' && 'seed' in message) message = { ...message, fault: 'no-pin' };
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/');
  await fillClipboard(page);
  const u = ui(page);
  await make(u, 70);
  await expect(u.alert).toContainText('failed the fit test');
  await u.copy.click();
  await expect(u.copied).toBeVisible();
  expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);
});

for (const [why, noClipboard] of [['the browser refuses', false], ['the browser has no clipboard', true]] as const) {
  test(`when the link can't be copied, the page shows it in full (${why})`, async ({ page, baseURL }) => {
    // Without the clipboard permission, the test browser refuses to copy.
    if (noClipboard) await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.setViewportSize(SMALL_PHONE);
    await page.goto('/');
    const u = ui(page);
    await make(u, 70);
    await u.copy.click();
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
    const u = ui(page);
    await make(u, 70);
    await expect(u.copy).toHaveCount(0);
    await u.share.tap();
    await expectSharedOnce(page, `${baseURL}/?seed=70&label=binary`);
    expect(await clipboard(page)).toBe(NOTHING_COPIED_YET);
    await expect(u.copied).toBeHidden();
  });

  test('without a share menu, Copy link copies the link', async ({ page, baseURL }) => {
    await shareMenu(page, 'none');
    await page.goto('/');
    await fillClipboard(page);
    const u = ui(page);
    await make(u, 70);
    await expect(u.share).toHaveCount(0);
    await u.copy.tap();
    await expect(u.copied).toBeVisible();
    expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);
  });

  for (const [what, error] of [['closing the share menu', 'AbortError'], ['pressing again while the share menu is open', 'InvalidStateError']] as const) {
    test(`${what} copies nothing and says nothing`, async ({ page, baseURL }) => {
      await shareMenu(page, error);
      await page.goto('/');
      await fillClipboard(page);
      const u = ui(page);
      await make(u, 70);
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
    const u = ui(page);
    await make(u, 70);
    await u.share.tap();
    await expect(u.copied).toBeVisible();
    expect(await clipboard(page)).toBe(`${baseURL}/?seed=70&label=binary`);
  });
});
