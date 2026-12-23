// The Maker sees the whole present put together in 3D beside the full download: the box with the base and bow they picked,
// and their own drawer in it. It is extra: a Maker who never gets there downloads nothing for it, and when it can't be shown
// the full download works as before.
import { test, expect, type Page, type Route } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { drag, middleOf, scrollY, touchScreen } from '../support/gestures.ts';
import { holdWorker } from '../support/held-worker.ts';
import { makeMaze, makerPage, openPresentView, PRESENT_TURNS, showPresent } from '../support/maker-page.ts';
import { colourShares, expectChanged, expectSame } from '../support/picture.ts';
import { askedFor } from '../support/requests.ts';
import { DESKTOP, PHONE } from '../support/screens.ts';
import { failNextRun } from '../support/worker-failures.ts';

const NOT_SUPPORTED = "Your browser can't show your present in 3D. The download works as usual.";
const NOT_LOADED = "Your present couldn't be shown in 3D. Check your connection and try again. If it still doesn't work, reload the page.";

const present = (seed: number, bow = 'rosette', base = 'hidden floor') => `3D view of your present for seed ${seed}: ${bow} bow, ${base} base`;

/** Open the page, make this seed's maze and go to step 4, where its present shows. */
async function viewPresent(page: Page, seed: number) {
  await page.goto('/');
  const u = await makeMaze(page, seed);
  await showPresent(page);
  return u;
}

test.use({ viewport: DESKTOP });

test('the present shows in 3D once step 4 comes on screen, and its files load only then', async ({ page, context }) => {
  const files = askedFor(context, '.stl');
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await expect(u.drawerPicture, 'the 3D code is there already').toBeVisible();
  await expect(u.everything).not.toBeInViewport();
  expect(files, 'box and bow files asked for before step 4').toEqual([]);

  await showPresent(page);
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await expect(u.openPresentView, 'nothing to press').toHaveCount(0);
  await expect(u.closePresentView).toHaveCount(0);
  expect(files.length).toBeGreaterThan(0);

  await makeMaze(page, 11893);
  await showPresent(page);
  await expect(u.presentPicture, 'the next drawer is in the next present').toHaveAccessibleName(present(11893));
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('the present waits to be opened, and stays open for the next drawer', async ({ page, context }) => {
    const files = askedFor(context, '.stl');
    await page.goto('/');
    const u = await makeMaze(page, 70);
    await u.openPresentView.scrollIntoViewIfNeeded();
    await expect(u.openPresentView).toBeInViewport();
    await expect(u.presentPicture).toHaveCount(0);
    expect(files, 'box and bow files asked for before the press').toEqual([]);

    await u.openPresentView.focus();
    await page.keyboard.press('Enter');
    await expect(u.presentPicture).toHaveAccessibleName(present(70));
    await expect(u.presentView, 'focus moves to the view').toBeFocused();
    await page.keyboard.press('Tab');
    await expect(u.turnPresent(PRESENT_TURNS[0]), 'its buttons come next').toBeFocused();
    await u.closePresentView.focus();
    await page.keyboard.press('Enter');
    await expect(u.presentPicture).toHaveCount(0);
    await expect(u.openPresentView, 'focus goes back to the button that opened it').toBeFocused();

    await openPresentView(page);
    await makeMaze(page, 11893);
    await expect(u.presentPicture).toHaveAccessibleName(present(11893));
  });
});

test('another bow or base shows in the present at the angle the Maker turned it to', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const start = await u.presentPicture.screenshot();
  await u.turnPresent('Turn present left').click();
  await u.turnPresent('Turn present left').click();
  const turned = await expectChanged(u.presentPicture, start, 'turned');

  await u.bow(/^Pom-pom/).check();
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'pom-pom'));
  await expectChanged(u.presentPicture, turned, 'another bow, another picture');
  await u.bow(/^Rosette/).check();
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await expectSame(u.presentPicture, turned, 'the first bow again, at the same angle');

  // The bases differ only from below.
  for (let i = 0; i < 8; i++) await u.turnPresent('Tilt present up').click();
  const below = await expectChanged(u.presentPicture, turned, 'seen from below');
  await u.base(/^Open floor/).check();
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'rosette', 'open floor'));
  await expectChanged(u.presentPicture, below, 'the open floor shows the maze');
});

test('the present shows the bow picked last, whichever loads first', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const held: Route[] = [];
  await page.route('**/6_Bow_pompom.stl', (route) => void held.push(route));
  await u.bow(/^Pom-pom/).check();
  await expect.poll(() => held.length).toBe(1);
  await expect(u.presentPicture, 'the present on show is still the last one').toHaveAccessibleName(present(70));
  await u.bow(/^Star/).check();
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'star'));
  const star = await u.presentPicture.screenshot();

  const late = page.waitForResponse('**/6_Bow_pompom.stl');
  await held[0].continue();
  await (await late).finished();
  await u.turnPresent('Turn present left').click();
  await u.resetPresentView.click(); // anything the late file changed would be drawn by now
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'star'));
  await expectSame(u.presentPicture, star, 'still the star');
});

test('the present shows in its print colours, in light and dark', async ({ page, context }) => {
  // White parts can't be told from the page in light mode.
  await page.emulateMedia({ colorScheme: 'dark' });
  const u = await viewPresent(page, 70);
  const rosette = await colourShares(u.presentPicture);
  expect(rosette.green, 'a green box').toBeGreaterThan(0.05);
  expect(rosette.red, 'a red ribbon and bow').toBeGreaterThan(0.02);
  expect(rosette.white, 'nothing white').toBeLessThan(0.001);

  await u.bow(/^Snowflake/).check();
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'snowflake'));
  const snowflake = await colourShares(u.presentPicture);
  expect(snowflake.white, 'a white snowflake').toBeGreaterThan(0.005);
  expect(snowflake.red, 'only the ribbon is red').toBeLessThan(rosette.red);
  expect(snowflake.red).toBeGreaterThan(0);

  const dark = await u.presentPicture.screenshot();
  await page.emulateMedia({ colorScheme: 'light' });
  await expectChanged(u.presentPicture, dark, 'light looks different');
  const other = await context.newPage();
  await other.emulateMedia({ colorScheme: 'light' });
  const opened = await viewPresent(other, 70);
  await opened.bow(/^Snowflake/).check();
  await expect(opened.presentPicture).toHaveAccessibleName(present(70, 'snowflake'));
  await expectSame(u.presentPicture, await opened.presentPicture.screenshot(), 'the same as when opened in light');
});

test('the Maker turns, zooms and moves the present with a mouse', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const middle = await middleOf(u.presentPicture);
  const start = await u.presentPicture.screenshot();
  const scrolled = await scrollY(page);
  const changesPicture = async (why: string) => {
    await expectChanged(u.presentPicture, start, why);
    expect(await scrollY(page), `${why}, and the page stays where it is`).toBe(scrolled);
    await u.resetPresentView.click();
    await expectSame(u.presentPicture, start, 'Reset present view puts it back');
    await middleOf(u.presentPicture);
  };
  await drag(page, middle, 'left');
  await changesPicture('a drag turns it');
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.wheel(0, -300);
  await changesPicture('the wheel zooms it');
  await drag(page, middle, 'right');
  await changesPicture('a drag with the right button moves it');
});

test.describe('on a touch screen', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('the Maker turns, zooms and moves the present by touch', async ({ page, context }) => {
    await page.goto('/');
    const u = await makeMaze(page, 70);
    await openPresentView(page);
    const { x, y } = await middleOf(u.presentPicture);
    const start = await u.presentPicture.screenshot();
    const scrolled = await scrollY(page);
    const slide = await touchScreen(context, page);
    const changesPicture = async (why: string) => {
      await expectChanged(u.presentPicture, start, why);
      expect(await scrollY(page), `${why}, and the page stays where it is`).toBe(scrolled);
      await u.resetPresentView.click();
      await middleOf(u.presentPicture);
      await expectSame(u.presentPicture, start, 'Reset present view puts it back');
    };
    await slide([{ from: [x, y], to: [x + 40, y + 60] }]);
    await changesPicture('one finger turns it');
    await slide([{ from: [x - 20, y], to: [x - 70, y] }, { from: [x + 20, y], to: [x + 70, y] }]);
    await changesPicture('a pinch zooms it');
    await slide([{ from: [x - 30, y], to: [x - 30, y + 60] }, { from: [x + 30, y], to: [x + 30, y + 60] }]);
    await changesPicture('two fingers together move it');
  });
});

test('the Maker turns and zooms the present from the keyboard', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const start = await u.presentPicture.screenshot();
  for (const name of PRESENT_TURNS) {
    await u.turnPresent(name).focus();
    await page.keyboard.press('Enter');
    await expectChanged(u.presentPicture, start, name);
    await u.resetPresentView.focus();
    await page.keyboard.press('Enter');
    await expectSame(u.presentPicture, start, `Reset present view after ${name}`);
  }
});

test('the present shows only with a drawer that passed its fit tests', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  const expectNone = async (why: string) => {
    await u.everything.scrollIntoViewIfNeeded();
    await expect(u.presentPicture, why).toHaveCount(0);
    await expect(u.presentView, why).toHaveCount(0);
    await expect(u.openPresentView, why).toHaveCount(0);
  };
  await expectNone('no maze yet');

  await failNextRun(page, 'fit test');
  await makeMaze(page, 70);
  await expect(u.alert).toContainText('failed the fit test');
  await expectNone('its drawer failed a fit test');

  await makeMaze(page, 70);
  await showPresent(page);
  await failNextRun(page, 'crash');
  await u.generate.click();
  await expect(u.alert).toHaveText(/Something went wrong/);
  await expectNone('the run failed');
});

test('re-engraving takes the present away until the new drawer passes', async ({ page }) => {
  const worker = await holdWorker(page);
  const finishRun = async () => {
    for (let i = 0; i < 3; i++) await worker.next(); // modelling, testing, done
  };
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('70');
  await u.generate.click();
  await finishRun();
  await showPresent(page);

  await u.style('Hex').click();
  await expect(u.presentPicture).toHaveCount(0);
  await finishRun();
  await expect(u.label).toHaveText('0046h');
  await showPresent(page);
});

test('a browser without 3D says so and the full download still works', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await u.everything.scrollIntoViewIfNeeded();
  await expect(page.getByText(NOT_SUPPORTED)).toBeVisible();
  await expect(u.presentPicture).toHaveCount(0);
  expect((await download(page, u.everything)).name).toBe('Gift_Card_Slide_and_Seek_seed70.zip');
});

test("a present whose 3D code doesn't load says so, can be tried again, and never stops the full download", async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await page.route('**/build/**', (route) => route.abort());
  await makeMaze(page, 70);
  await u.everything.scrollIntoViewIfNeeded();
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  expect((await download(page, u.everything)).name).toBe('Gift_Card_Slide_and_Seek_seed70.zip');

  await u.retryPresentView.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  await expect(u.retryPresentView, 'a keyboard user keeps their place').toBeFocused();
  await page.unroute('**/build/**');
  await page.keyboard.press('Enter');
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await expect(page.getByText(NOT_LOADED)).toHaveCount(0);
  await expect(u.presentView, 'and goes on to the view').toBeFocused();
});

test("a bow that doesn't load never leaves another bow on show", async ({ page }) => {
  const u = await viewPresent(page, 70);
  const start = await u.presentPicture.screenshot();
  await u.turnPresent('Turn present left').click();
  const turned = await expectChanged(u.presentPicture, start, 'turned');

  const file = '**/6_Bow_classic.stl';
  await page.route(file, (route) => route.abort());
  await u.bow(/^Classic/).check();
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  await expect(u.presentPicture).toHaveCount(0);

  await u.bow(/^Rosette/).check();
  await expect(page.getByText(NOT_LOADED)).toHaveCount(0);
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await expectSame(u.presentPicture, turned, 'the bow that did load, at the same angle');

  // This time the file is there, but it isn't a part.
  await page.unroute(file);
  await page.route(file, (route) => route.fulfill({ status: 200, contentType: 'model/stl', body: 'not a part' }));
  await u.bow(/^Classic/).check();
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  await expect(u.presentPicture).toHaveCount(0);
  await page.unroute(file);
  await u.retryPresentView.click();
  await expect(u.presentPicture, 'the file is fetched again').toHaveAccessibleName(present(70, 'classic'));
});

test('the present sits right of the list and the download button, and below them on a phone', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const boxes = async () => {
    const list = page.getByRole('list', { name: 'In this download' });
    const [picture, contents, button] = await Promise.all([u.presentPicture, list, u.everything].map(async (what) => (await what.boundingBox())!)); // all shown
    return { picture, contents, button };
  };
  const desktop = await boxes();
  expect(desktop.picture.x, 'right of the list').toBeGreaterThan(desktop.contents.x + desktop.contents.width);
  expect(desktop.picture.x, 'right of the button').toBeGreaterThan(desktop.button.x + desktop.button.width);
  expect(desktop.contents.y, 'the list is level with the picture').toBeLessThan(desktop.picture.y + desktop.picture.height);

  await page.setViewportSize(PHONE); // a view on show stays open
  await expect(u.closePresentView).toBeVisible();
  const phone = await boxes();
  expect(phone.button.y).toBeGreaterThan(phone.contents.y);
  expect(phone.picture.y, 'below the button').toBeGreaterThan(phone.button.y + phone.button.height);
});
