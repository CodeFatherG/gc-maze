// On a phone, Generate maze can be pressed from anywhere on the page, so the page brings step 2 on screen at the
// press: the Maker always sees what happened.
import { test, expect, type Locator, type Page } from '@playwright/test';

const PHONE = { width: 390, height: 844 };

const ui = (page: Page) => ({
  seed: page.getByRole('textbox', { name: 'Seed', exact: true }),
  moves: page.getByRole('textbox', { name: 'Moves', exact: true }),
  pushes: page.getByRole('textbox', { name: 'Push-backs', exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  heading: page.getByRole('heading', { level: 2, name: 'Check your maze' }),
  alert: page.getByRole('alert'),
  seedUsed: page.getByTestId('seed-used'),
});
type Ui = ReturnType<typeof ui>;

const PLACES = ['top', 'bottom'] as const;
const scrollToThe = (page: Page, place: (typeof PLACES)[number]) =>
  page.evaluate((to) => window.scrollTo(0, to === 'top' ? 0 : document.documentElement.scrollHeight), place);

/** Fully on screen, and not behind the Generate bar. */
async function expectInView(u: Ui, what: Locator): Promise<void> {
  await expect(what).toBeInViewport({ ratio: 1 });
  const box = (await what.boundingBox())!; // in view (checked above)
  const bar = (await u.generate.boundingBox())!; // the phone bar is always shown
  expect(box.y + box.height, 'clear of the Generate bar').toBeLessThanOrEqual(bar.y);
}

/** Press Generate where the bar is, without the test itself scrolling the page. */
async function press(page: Page, u: Ui): Promise<void> {
  const box = (await u.generate.boundingBox())!; // the phone bar is always shown
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

for (const place of PLACES) {
  test(`on a phone, the result is on screen after Generate maze (from the ${place})`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/');
    const u = ui(page);
    await u.seed.fill('70');
    await scrollToThe(page, place);
    await press(page, u);
    await expect(u.seedUsed).toHaveText('70');
    await expectInView(u, u.heading);
    await expectInView(u, u.seedUsed);

    // A second run starts with the first result still on the page, and that result goes at the press.
    await u.seed.fill('71');
    await scrollToThe(page, place);
    await press(page, u);
    await expect(u.seedUsed).toHaveText('71');
    await expectInView(u, u.heading);
    await expectInView(u, u.seedUsed);
  });
}

const MESSAGES: Record<string, { ask: (u: Ui) => Promise<void>; says: RegExp; workersBlocked?: boolean }> = {
  'invalid seed': { ask: (u) => u.seed.fill('abc'), says: /whole number from 0 to 65535/ },
  'no maze fits': {
    ask: async (u) => {
      await u.moves.fill('80');
      await u.pushes.fill('5');
    },
    says: /No maze has/,
  },
  'nothing chosen': {
    ask: async (u) => {
      await u.seed.fill('70'); // clears the difficulty
      await u.seed.fill('');
    },
    says: /Choose a difficulty or enter a seed/,
  },
  'failed run': { ask: (u) => u.seed.fill('70'), says: /\S/, workersBlocked: true },
};

for (const [name, { ask, says, workersBlocked }] of Object.entries(MESSAGES)) {
  test(`on a phone, the message is on screen after Generate maze (${name})`, async ({ page }) => {
    if (workersBlocked) {
      await page.addInitScript(() => {
        // A stand-in that can't be created: it needs none of Worker's members.
        window.Worker = function () {
          throw new DOMException('Workers are blocked', 'SecurityError');
        } as unknown as typeof Worker;
      });
    }
    await page.setViewportSize(PHONE);
    await page.goto('/');
    const u = ui(page);
    await ask(u);
    for (const place of PLACES) {
      await scrollToThe(page, place);
      await press(page, u);
      await expect(u.alert).toHaveText(says);
      await expectInView(u, u.heading);
      await expectInView(u, u.alert);
    }
  });
}

test('on a phone, step 2 shows at once and the page then stays where the Maker scrolls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  await scrollToThe(page, 'bottom');
  // Pressed, measured and scrolled away in one go, so the run can't end in between and an animation would show.
  const heading = await u.heading.elementHandle();
  const top = await u.generate.evaluate((button, h) => {
    (button as HTMLButtonElement).click();
    const y = h!.getBoundingClientRect().top;
    window.scrollTo(0, 0);
    return y;
  }, heading);
  expect(top, 'step 2 not above the screen at the press').toBeGreaterThanOrEqual(0);
  expect(top, 'step 2 near the top of the screen at the press').toBeLessThan(PHONE.height / 4);

  await expect(u.seedUsed).toHaveText('70');
  await expect(u.generate).toBeEnabled();
  expect(await page.evaluate(() => window.scrollY), 'the page stays where the Maker went').toBe(0);
});
