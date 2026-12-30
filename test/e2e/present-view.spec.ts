// The Maker sees the whole present put together in 3D beside the full download: the box with the base and bow they picked,
// and their own drawer in it. It is extra: a Maker who never gets there downloads nothing for it, and when it can't be shown
// the full download works as before.
import { test, expect, type Page, type Route } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { drag, middleOf, scrollY, touchScreen } from '../support/gestures.ts';
import { holdWorker } from '../support/held-worker.ts';
import { customise, makeMaze, makerPage, openPresentView, openSection, PRESENT_TURNS, pressGenerate, showPresent } from '../support/maker-page.ts';
import { colourShares, expectChanged, expectSame, reachesEdge } from '../support/picture.ts';
import { askedFor } from '../support/requests.ts';
import { DESKTOP, PHONE } from '../support/screens.ts';
import { failNextRun } from '../support/worker-failures.ts';

const NOT_SUPPORTED = "Your browser can't show your present in 3D. The download works as usual.";
const NOT_LOADED = "Your present couldn't be shown in 3D. Check your connection and try again. If it still doesn't work, reload the page.";

const present = (seed: number, bow = 'rosette', base = 'hidden floor') => `3D view of your present for seed ${seed}: ${bow} bow, ${base} base`;

/** Open the page, make this seed's maze and go to Your gift box, where its present shows. */
async function viewPresent(page: Page, seed: number) {
  await page.goto('/');
  const u = await makeMaze(page, seed);
  await showPresent(page);
  return u;
}

test.use({ viewport: DESKTOP });

test('the present shows in 3D once Your gift box is opened, and its files load only then', async ({ page, context }) => {
  const files = askedFor(context, '.stl');
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await expect(u.drawerPicture, 'the 3D code is there already').toBeVisible();
  expect(files, 'box and bow files asked for before then').toEqual([]);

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
    await openSection(page, 'Your gift box');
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
    await openSection(page, 'Your gift box');
    await expect(u.presentPicture).toHaveAccessibleName(present(11893));
  });
});

test('another bow or base shows in the present at the angle and as far apart as the Maker left it', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const start = await u.presentPicture.screenshot();
  await u.turnPresent('Turn present left').click();
  await u.turnPresent('Turn present left').click();
  const turned = await expectChanged(u.presentPicture, start, 'turned');

  await customise(page, 'Bow', u.bow(/^Pom-pom/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'pom-pom'));
  await expectChanged(u.presentPicture, turned, 'another bow, another picture');
  await customise(page, 'Bow', u.bow(/^Rosette/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await expectSame(u.presentPicture, turned, 'the first bow again, at the same angle');

  // The bases differ only from below.
  for (let i = 0; i < 8; i++) await u.turnPresent('Tilt present up').click();
  const below = await expectChanged(u.presentPicture, turned, 'seen from below');
  await customise(page, 'Base', u.base(/^Open floor/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'rosette', 'open floor'));
  await expectChanged(u.presentPicture, below, 'the open floor shows the maze');

  await u.resetPresentView.click();
  await customise(page, 'Base', u.base(/^Hidden floor/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await u.turnPresent('Turn present left').click();
  await u.turnPresent('Turn present left').click();
  await expectSame(u.presentPicture, turned, 'put together again, at the same angle');
  await u.presentSlider.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('PageUp');
  await expect(u.presentSlider).toHaveValue('80');
  for (let i = 0; i < 3; i++) await u.turnPresent('Zoom out from present').click(); // or the bow is above the picture
  const apart = await expectChanged(u.presentPicture, turned, 'the drawer, the bow, the disc and the ribbon are off');
  await customise(page, 'Bow', u.bow(/^Big floppy/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'big floppy'));
  await expectChanged(u.presentPicture, apart, 'another bow');
  await expect(u.presentSlider).toHaveValue('80');
  await customise(page, 'Bow', u.bow(/^Rosette/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await expectSame(u.presentPicture, apart, 'the first bow again, as far apart');
  await customise(page, 'Base', u.base(/^Open floor/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'rosette', 'open floor'));
  await expect(u.presentSlider).toHaveValue('80');
  await expectChanged(u.presentPicture, turned, 'another base leaves the parts apart');
});

test('the present shows the bow picked last, whichever loads first', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const held: Route[] = [];
  await page.route('**/6_Bow_pompom.stl', (route) => void held.push(route));
  await customise(page, 'Bow', u.bow(/^Pom-pom/));
  await expect.poll(() => held.length).toBe(1);
  await expect(u.presentPicture, 'the present on show is still the last one').toHaveAccessibleName(present(70));
  await customise(page, 'Bow', u.bow(/^Star/));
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

  await customise(page, 'Bow', u.bow(/^Snowflake/));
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
  await customise(other, 'Bow', opened.bow(/^Snowflake/));
  await expect(opened.presentPicture).toHaveAccessibleName(present(70, 'snowflake'));
  await expectSame(u.presentPicture, await opened.presentPicture.screenshot(), 'the same as when opened in light');
});

test('the present takes new colours at the same angle and as far apart, and loads nothing for them', async ({ page, context }) => {
  const files = askedFor(context, '.stl');
  const u = await viewPresent(page, 70);
  const start = await u.presentPicture.screenshot();
  await u.turnPresent('Turn present left').click();
  await u.presentSlider.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('PageUp');
  await expect(u.presentSlider).toHaveValue('60');
  const apart = await expectChanged(u.presentPicture, start, 'turned and taken apart');
  const loaded = files.length;

  await customise(page, 'Colour', u.occasion('Birthday')); // blue and gold
  await expectChanged(u.presentPicture, apart, 'other colours');
  const birthday = await colourShares(u.presentPicture);
  expect(birthday.blue, 'a blue box').toBeGreaterThan(0.03);
  expect(birthday.yellow, 'a gold ribbon and bow').toBeGreaterThan(0.005);
  expect(birthday.green + birthday.red, 'nothing green or red').toBeLessThan(0.001);
  await expect(u.presentSlider).toHaveValue('60');
  await customise(page, 'Colour', u.occasion('Christmas'));
  await expectSame(u.presentPicture, apart, 'the first colours again, at the same angle and as far apart');
  expect(files, 'nothing loaded for a colour').toHaveLength(loaded);
});

test('holly keeps its green leaves and red berries on a present of other colours', async ({ page }) => {
  const u = await viewPresent(page, 70);
  await customise(page, 'Colour', u.occasion('Birthday')); // blue and gold
  await customise(page, 'Bow', u.bow(/^Holly/));
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'holly'));
  const seen = await colourShares(u.presentPicture);
  expect(seen.green, 'green leaves').toBeGreaterThan(0.002);
  expect(seen.red, 'red berries').toBeGreaterThan(0.001);
  expect(seen.blue, 'a blue box').toBeGreaterThan(0.05);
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

test('the Maker takes the present apart and puts it back together from the keyboard', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const said = (text: string) => expect(u.presentSlider).toHaveAttribute('aria-valuetext', text);
  await expect(u.presentSlider).toHaveValue('0');
  await said('Put together');
  const start = await u.presentPicture.screenshot();

  await u.presentSlider.focus();
  await page.keyboard.press('ArrowRight');
  await said('Drawer');
  await page.keyboard.press('Home');
  await said('Put together');

  let last = start;
  for (const part of ['Drawer', 'Bow']) {
    await page.keyboard.press('PageUp');
    await said(part);
    last = await expectChanged(u.presentPicture, last, `${part} is off`);
  }
  // The disc and the pin are so small that only a closer look shows them move.
  for (let i = 0; i < 7; i++) await u.turnPresent('Zoom in on present').click();
  let close = await expectChanged(u.presentPicture, last, 'closer');
  await u.presentSlider.focus();
  for (const part of ['Disc', 'Ribbon', 'Twist pin']) {
    await page.keyboard.press('PageUp');
    await said(part);
    close = await expectChanged(u.presentPicture, close, `${part} is off`);
  }
  for (let i = 0; i < 7; i++) await u.turnPresent('Zoom out from present').click();
  await u.presentSlider.focus();
  await page.keyboard.press('ArrowRight');
  await said('Box top');
  await page.keyboard.press('PageUp');
  await said('All apart');
  await expectChanged(u.presentPicture, last, 'the box top is off');
  await expect(u.presentView, 'the part is only said, not shown').not.toContainText(/Put together|Drawer|Bow|Disc|Ribbon|Twist pin|Box top|All apart/i);

  await page.keyboard.press('PageDown');
  await said('Twist pin');
  await page.keyboard.press('Home');
  await said('Put together');
  await expectSame(u.presentPicture, start, 'put together again');
});

test('the Maker takes the present apart with a mouse, turns it, and Reset puts it all back', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const start = await u.presentPicture.screenshot();
  const thumb = await middleOf(u.presentSlider, u.presentView);
  const scrolled = await scrollY(page);
  await drag(page, thumb, 'left');
  const apart = await expectChanged(u.presentPicture, start, 'the drawer comes out');
  expect(await scrollY(page), 'the page stays where it is').toBe(scrolled);
  const value = await u.presentSlider.inputValue();
  expect(Number(value)).toBeGreaterThan(0);

  await u.turnPresent('Turn present left').click();
  await u.turnPresent('Zoom in on present').click();
  await expectChanged(u.presentPicture, apart, 'turned and closer');
  await expect(u.presentSlider).toHaveValue(value);
  await u.turnPresent('Zoom out from present').click();
  await u.turnPresent('Turn present right').click();
  await expectSame(u.presentPicture, apart, 'turned back, still as far apart');

  await u.turnPresent('Turn present left').click();
  await u.resetPresentView.click();
  await expect(u.presentSlider).toHaveValue('0');
  await expectSame(u.presentPicture, start, 'Reset puts back the angle and the parts');
});

test('zoomed out, every part of the present is in the picture when it is all apart', async ({ page }) => {
  const u = await viewPresent(page, 70);
  await customise(page, 'Bow', u.bow(/^Big floppy/)); // the tallest
  await expect(u.presentPicture).toHaveAccessibleName(present(70, 'big floppy'));
  await u.presentSlider.focus();
  await page.keyboard.press('End');
  await expect.poll(() => reachesEdge(u.presentPicture), 'too big for the picture at first').toBe(true);
  for (let i = 0; i < 10; i++) await u.turnPresent('Zoom out from present').click(); // more than it goes
  await expect.poll(() => reachesEdge(u.presentPicture), 'all of it is in the picture').toBe(false);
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

  test('the Maker takes the present apart by touch', async ({ page, context }) => {
    await page.goto('/');
    const u = await makeMaze(page, 70);
    await openPresentView(page);
    const { x, y } = await middleOf(u.presentSlider, u.presentView);
    const start = await u.presentPicture.screenshot();
    const scrolled = await scrollY(page);
    const slide = await touchScreen(context, page);
    await slide([{ from: [x, y], to: [x + 80, y + 10] }]);
    await expectChanged(u.presentPicture, start, 'the parts come off');
    expect(Number(await u.presentSlider.inputValue())).toBeGreaterThan(0);
    expect(await scrollY(page), 'the page stays where it is').toBe(scrolled);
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
    await expect(u.stepToggle('3 Download'), why).toBeDisabled();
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
  await pressGenerate(page);
  await expect(u.alert).toHaveText(/Something went wrong/);
  await expectNone('the run failed');
});

test('re-engraving takes the present away until the new drawer passes, and it comes back put together', async ({ page }) => {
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
  await u.presentSlider.focus();
  await page.keyboard.press('End');
  await expect(u.presentSlider).toHaveValue('120');

  await openSection(page, 'Check your maze');
  await u.style('Hex').click();
  await expect(u.stepToggle('3 Download'), 'the present is out of reach').toBeDisabled();
  await finishRun();
  await expect(u.label).toHaveText('0046h');
  await showPresent(page);
  await expect(u.presentSlider).toHaveValue('0');
});

test('a browser without 3D says so and the full download still works', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await openSection(page, 'Your gift box');
  await u.printer.scrollIntoViewIfNeeded(); // level with the 3D view
  await expect(page.getByText(NOT_SUPPORTED)).toBeVisible();
  await expect(u.presentPicture).toHaveCount(0);
  expect((await download(page, u.everything)).name).toBe('Gift_Card_Slide_and_Seek_sparse_seed70.zip');
});

test("a present whose 3D code doesn't load says so, can be tried again, and never stops the full download", async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await page.route('**/build/**', (route) => route.abort());
  await makeMaze(page, 70);
  await openSection(page, 'Your gift box');
  await u.printer.scrollIntoViewIfNeeded(); // level with the 3D view
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  expect((await download(page, u.everything)).name).toBe('Gift_Card_Slide_and_Seek_sparse_seed70.zip');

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
  await customise(page, 'Bow', u.bow(/^Classic/));
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  await expect(u.presentPicture).toHaveCount(0);

  await customise(page, 'Bow', u.bow(/^Rosette/));
  await expect(page.getByText(NOT_LOADED)).toHaveCount(0);
  await expect(u.presentPicture).toHaveAccessibleName(present(70));
  await expectSame(u.presentPicture, turned, 'the bow that did load, at the same angle');

  // This time the file is there, but it isn't a part.
  await page.unroute(file);
  await page.route(file, (route) => route.fulfill({ status: 200, contentType: 'model/stl', body: 'not a part' }));
  await customise(page, 'Bow', u.bow(/^Classic/));
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  await expect(u.presentPicture).toHaveCount(0);
  await page.unroute(file);
  await u.retryPresentView.click();
  await expect(u.presentPicture, 'the file is fetched again').toHaveAccessibleName(present(70, 'classic'));
});

test('the present sits right of the list, and between it and the download button on a phone', async ({ page }) => {
  const u = await viewPresent(page, 70);
  const boxes = async () => {
    const [picture, contents, button] = await Promise.all([u.presentPicture, u.files, u.everything].map(async (what) => (await what.boundingBox())!)); // all shown
    return { picture, contents, button };
  };
  const desktop = await boxes();
  expect(desktop.picture.x, 'right of the list').toBeGreaterThan(desktop.contents.x + desktop.contents.width);
  expect(desktop.contents.y, 'the list is level with the picture').toBeLessThan(desktop.picture.y + desktop.picture.height);
  expect(desktop.button.y, 'the button is below the list').toBeGreaterThan(desktop.contents.y + desktop.contents.height);
  expect(desktop.button.y, 'and below the picture').toBeGreaterThan(desktop.picture.y + desktop.picture.height);

  await page.setViewportSize(PHONE); // a view on show stays open
  await expect(u.closePresentView).toBeVisible();
  const phone = await boxes();
  expect(phone.picture.y, 'below the list').toBeGreaterThan(phone.contents.y + phone.contents.height);
  expect(phone.button.y, 'above the button').toBeGreaterThan(phone.picture.y + phone.picture.height);
});
