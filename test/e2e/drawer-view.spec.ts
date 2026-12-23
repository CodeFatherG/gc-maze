// The Maker can turn the drawer around in 3D before downloading it, to check what they are about to print. On a phone
// a finger on it turns the drawer instead of scrolling the page, so there it waits to be opened. The view is extra: opening
// the page never loads it, and when it can't be shown the rest of the page works as before.
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { holdWorker } from '../support/held-worker.ts';
import { expectChanged, expectSame } from '../support/picture.ts';
import { failNextRun } from '../support/worker-failures.ts';

const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };
const MIRRORED = "This is the drawer's underside, where the maze is, so it looks like a mirror image of the map.";
const WAITING = 'Your drawer shows here in 3D once it passes its fit tests.';
const NOT_SUPPORTED = "Your browser can't show the drawer in 3D. Everything else works as usual.";
const NOT_LOADED = "The 3D view didn't load. Check your connection and try again. If it still doesn't load, reload the page.";
const TURNS = ['Turn left', 'Turn right', 'Tilt up', 'Tilt down', 'Zoom in', 'Zoom out'];

const ui = (page: Page) => ({
  seed: page.getByLabel('Seed', { exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  seedUsed: page.getByTestId('seed-used'),
  label: page.getByTestId('seed-label'),
  map: page.getByRole('img', { name: /^Maze map for seed/ }),
  stl: page.getByRole('button', { name: 'Download drawer only (.stl)' }),
  open: page.getByRole('button', { name: 'View drawer in 3D' }),
  view: page.getByRole('group', { name: '3D view of the drawer' }),
  picture: page.getByRole('img', { name: /^3D view of the drawer for seed/ }),
  button: (name: string) => page.getByRole('button', { name, exact: true }),
});

async function makeMaze(page: Page, seed: number) {
  const u = ui(page);
  await u.seed.fill(String(seed));
  await u.generate.click();
  await expect(u.seedUsed).toHaveText(String(seed));
  await expect(u.stl).toBeEnabled();
  return u;
}

/** Open the page and make this seed's maze, whose drawer then shows in 3D. */
async function viewDrawer(page: Page, seed: number) {
  await page.goto('/');
  const u = await makeMaze(page, seed);
  await expect(u.picture).toBeVisible();
  return u;
}

/** The same on a phone, where the Maker opens the view. */
async function openDrawer(page: Page, seed: number) {
  await page.goto('/');
  const u = await makeMaze(page, seed);
  await u.open.click();
  await expect(u.picture).toBeVisible();
  return u;
}

/** The middle of the picture, once it is in the middle of the screen, clear of the phone's Generate bar. */
async function middleOfPicture(page: Page) {
  const { picture } = ui(page);
  await picture.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const box = (await picture.boundingBox())!; // the callers have it on show
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Every script asked for from now on, by the page or its worker. */
function scriptsAskedFor(context: BrowserContext): string[] {
  const scripts: string[] = [];
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith('.js')) scripts.push(request.url());
  });
  return scripts;
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

test.use({ viewport: DESKTOP });

test('the 3D view starts on the maze side of the drawer on screen', async ({ page, context }) => {
  const u = await viewDrawer(page, 70);
  await expect(u.picture).toHaveAccessibleName('3D view of the drawer for seed 70');
  await expect(page.getByText(MIRRORED)).toBeVisible();
  await expect(u.open, 'nothing to press').toHaveCount(0);
  await expect(u.button('Close 3D view')).toHaveCount(0);
  const seed70 = await u.picture.screenshot();

  // It then shows the next drawer. Two drawers differ this much only on the side with the maze.
  await makeMaze(page, 11893);
  await expect(u.picture).toHaveAccessibleName('3D view of the drawer for seed 11893');
  const seed11893 = await expectChanged(u.picture, seed70, 'another maze, another picture');

  const fresh = await viewDrawer(await context.newPage(), 11893);
  await expectSame(fresh.picture, seed11893, 'the same drawer looks the same on a freshly opened page');
});

test('the Maker turns, zooms and moves the drawer with a mouse', async ({ page }) => {
  const u = await viewDrawer(page, 70);
  const { x, y } = await middleOfPicture(page);
  const start = await u.picture.screenshot();
  const scrolled = await scrollY(page);
  const reset = async () => {
    await u.button('Reset view').click();
    await expectSame(u.picture, start, 'Reset view puts the drawer back');
  };

  const drag = async (button: 'left' | 'right') => {
    await page.mouse.move(x, y);
    await page.mouse.down({ button });
    await page.mouse.move(x + 60, y + 30, { steps: 5 });
    await page.mouse.up({ button });
  };
  await drag('left');
  await expectChanged(u.picture, start, 'a drag turns it');
  await reset();

  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -300);
  await expectChanged(u.picture, start, 'the wheel zooms it');
  expect(await scrollY(page), 'the wheel over the drawer leaves the page where it is').toBe(scrolled);
  await reset();

  await drag('right');
  await expectChanged(u.picture, start, 'a drag with the right button moves it');
  await reset();
});

test.describe('on a touch screen', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('the Maker turns, zooms and moves the drawer by touch', async ({ page, context }) => {
    const u = await openDrawer(page, 70);
    const { x, y } = await middleOfPicture(page);
    const start = await u.picture.screenshot();
    const scrolled = await scrollY(page);
    const touch = await context.newCDPSession(page);

    /** Move fingers in a straight line, each from its first point to its second. */
    const slide = async (fingers: Array<{ from: [number, number]; to: [number, number] }>) => {
      const at = (share: number) => fingers.map(({ from, to }, id) => ({
        id, x: from[0] + (to[0] - from[0]) * share, y: from[1] + (to[1] - from[1]) * share,
      }));
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
      for (const share of [0.25, 0.5, 0.75, 1]) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(share) });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const changesPicture = async (why: string) => {
      await expectChanged(u.picture, start, why);
      expect(await scrollY(page), `${why}, and the page stays where it is`).toBe(scrolled);
      await u.button('Reset view').click();
      await middleOfPicture(page);
      await expectSame(u.picture, start, 'Reset view puts the drawer back');
    };

    await slide([{ from: [x, y], to: [x + 40, y + 60] }]);
    await changesPicture('one finger turns it');
    await slide([{ from: [x - 20, y], to: [x - 70, y] }, { from: [x + 20, y], to: [x + 70, y] }]);
    await changesPicture('a pinch zooms it');
    await slide([{ from: [x - 30, y], to: [x - 30, y + 60] }, { from: [x + 30, y], to: [x + 30, y + 60] }]);
    await changesPicture('two fingers together move it');
  });
});

test('the 3D view works from the keyboard', async ({ page }) => {
  const u = await viewDrawer(page, 70);
  const start = await u.picture.screenshot();
  for (const name of TURNS) {
    await u.button(name).focus();
    await page.keyboard.press('Enter');
    await expectChanged(u.picture, start, name);
    await u.button('Reset view').focus();
    await page.keyboard.press('Enter');
    await expectSame(u.picture, start, `Reset view after ${name}`);
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('focus follows the 3D view as it opens and closes', async ({ page }) => {
    await page.goto('/');
    const u = await makeMaze(page, 70);
    await u.open.focus();
    await page.keyboard.press('Enter');
    await expect(u.view, 'focus moves to the view').toBeFocused();
    await page.keyboard.press('Tab');
    await expect(u.button(TURNS[0]), 'its buttons come next').toBeFocused();

    await u.button('Close 3D view').focus();
    await page.keyboard.press('Enter');
    await expect(u.picture).toHaveCount(0);
    await expect(u.open, 'focus goes back to the button that opened it').toBeFocused();
  });

  test('a 3D view left open shows the next drawer, and only one that passed its fit tests', async ({ page }) => {
    const u = await openDrawer(page, 70);
    await makeMaze(page, 11893);
    await expect(u.picture).toHaveAccessibleName('3D view of the drawer for seed 11893');
    await failNextRun(page, 'fit test');
    await u.seed.fill('70');
    await u.generate.click();
    await expect(u.seedUsed).toHaveText('70');
    await expect(u.picture).toHaveCount(0);
    await expect(u.open).toBeDisabled();
  });
});

for (const [held, viewport] of Object.entries({ upright: PHONE, 'on its side': { width: 844, height: 390 } })) {
  test.describe(`on a phone held ${held}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('the 3D view waits to be opened, and its code with it', async ({ page, context }) => {
      const scripts = scriptsAskedFor(context);
      await page.goto('/');
      const u = await makeMaze(page, 70);
      await expect(u.open).toBeEnabled();
      await expect(u.picture).toHaveCount(0);
      const before = [...scripts];
      await u.open.click();
      await expect(u.picture).toBeVisible();
      expect(scripts.filter((url) => !before.includes(url)), 'scripts not asked for until the press').not.toEqual([]);
    });
  });
}

test('only a drawer that passed its fit tests is shown', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await failNextRun(page, 'fit test');
  await u.seed.fill('70');
  await u.generate.click();
  await expect(u.seedUsed).toHaveText('70');
  await expect(page.getByText(WAITING), 'its drawer failed a fit test').toBeVisible();
  await expect(u.picture).toHaveCount(0);

  await makeMaze(page, 70);
  await expect(u.picture).toBeVisible();
  await expect(page.getByText(WAITING)).toHaveCount(0);
  await failNextRun(page, 'crash');
  await u.generate.click();
  await expect(page.getByRole('alert')).toHaveText(/Something went wrong/);
  await expect(u.picture, 'the run failed').toHaveCount(0);
});

test('re-engraving takes the old drawer out of the 3D view until the new one passes', async ({ page }) => {
  const worker = await holdWorker(page);
  const finishRun = async () => {
    for (let i = 0; i < 3; i++) await worker.next(); // modelling, testing, done
  };
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  await u.generate.click();
  await finishRun();
  await expect(u.picture).toBeVisible();

  await u.button('Hex').click();
  await expect(u.picture).toHaveCount(0);
  await expect(page.getByText(WAITING)).toBeVisible();

  await finishRun();
  await expect(u.label).toHaveText('0046h');
  await expect(u.picture).toBeVisible();
  await expect(u.button('Hex'), 'a keyboard user keeps their place').toBeFocused();
});

test('the 3D code is asked for only once there is a drawer to show', async ({ page, context }) => {
  const worker = await holdWorker(page);
  const scripts = scriptsAskedFor(context);
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  await u.generate.click();
  await worker.next(); // modelling
  await worker.next(); // testing
  const before = [...scripts];
  await worker.next(); // done
  await expect(u.picture).toBeVisible();
  expect(scripts.filter((url) => !before.includes(url)), 'scripts not asked for until the drawer passed').not.toEqual([]);
});

test('a browser without 3D says so and everything else works', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : Reflect.apply(getContext, this, [kind, ...rest]);
    } as typeof getContext;
  });
  await page.goto('/');
  const u = await makeMaze(page, 70);
  await expect(page.getByText(NOT_SUPPORTED)).toBeVisible();
  await expect(u.picture).toHaveCount(0);

  const [file] = await Promise.all([page.waitForEvent('download'), u.stl.click()]);
  expect(file.suggestedFilename()).toBe('3_Card_drawer_seed70.stl');
  await makeMaze(page, 11893);
});

test("a 3D view that doesn't load says so and can be tried again", async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await page.route('**/build/**', (route) => route.abort());
  await makeMaze(page, 70);
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  await expect(u.stl).toBeEnabled();

  const again = u.button('Try again');
  await again.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(NOT_LOADED)).toBeVisible();
  await expect(again, 'a keyboard user keeps their place').toBeFocused();

  await page.unroute('**/build/**');
  await page.keyboard.press('Enter');
  await expect(u.picture).toBeVisible();
  await expect(page.getByText(NOT_LOADED)).toHaveCount(0);
  await expect(u.view, 'and goes on to the view').toBeFocused();
});

for (const [density, drawn] of [[1, 1], [2, 2], [3, 2]]) {
  test.describe(`on a screen of density ${density}`, () => {
    test.use({ deviceScaleFactor: density });

    // Any more than twice costs a phone a lot of drawing for a difference nobody sees.
    test(`the 3D view is drawn at ${drawn} times its size`, async ({ page }) => {
      const { picture } = await viewDrawer(page, 70);
      const size = await picture.evaluate((el) => {
        const canvas = el as HTMLCanvasElement;
        return { drawn: [canvas.width, canvas.height], shown: [canvas.clientWidth, canvas.clientHeight] };
      });
      for (const side of [0, 1]) {
        expect(size.shown[side]).toBeGreaterThan(200);
        expect(Math.abs(size.drawn[side] - size.shown[side] * drawn)).toBeLessThanOrEqual(drawn);
      }
    });
  });
}

test('the 3D view stays sharp when its window moves to a sharper screen', async ({ page, context }) => {
  const { picture } = await viewDrawer(page, 70);
  const drawn = () => picture.evaluate((el) => (el as HTMLCanvasElement).width / el.clientWidth);
  expect(await drawn()).toBeCloseTo(1, 1);
  const size = await picture.evaluate((el) => el.clientWidth);
  const screen = await context.newCDPSession(page);
  for (const density of [2, 1]) {
    // The browser tells the page of a new density only when the window's size changes too. The page has room to spare, so
    // the picture keeps its size.
    const width = DESKTOP.width + density;
    await screen.send('Emulation.setDeviceMetricsOverride', { ...DESKTOP, width, deviceScaleFactor: density, mobile: false });
    await expect.poll(drawn, `on a screen of density ${density}`).toBeCloseTo(density, 1);
    expect(await picture.evaluate((el) => el.clientWidth), 'the same size on the page').toBe(size);
  }
});

test('the 3D view follows light and dark while open', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const u = await viewDrawer(page, 70);
  const light = await u.picture.screenshot();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectChanged(u.picture, light, 'dark looks different');

  const other = await context.newPage();
  await other.emulateMedia({ colorScheme: 'dark' });
  const opened = await viewDrawer(other, 70);
  await expectSame(u.picture, await opened.picture.screenshot(), 'the same as when opened in dark');
});

test('the 3D view still works after being opened many times', async ({ page }) => {
  // Browsers keep only about 16 of these pictures alive in a page and blank the oldest, so a closed one must be let go.
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (/too many active webgl contexts/i.test(message.text())) warnings.push(message.text());
  });
  await page.setViewportSize(PHONE);
  const u = await openDrawer(page, 70);
  await middleOfPicture(page);
  const first = await u.picture.screenshot();
  for (let i = 0; i < 20; i++) {
    await u.button('Close 3D view').click();
    await u.open.click();
    await expect(u.picture).toBeVisible();
  }
  await middleOfPicture(page);
  await expectSame(u.picture, first, 'still the drawer');
  expect(warnings).toEqual([]);
});

test('the 3D view sits beside the map, and above it on a phone', async ({ page }) => {
  const u = await viewDrawer(page, 70);
  const boxes = async () => {
    const [picture, label, map] = await Promise.all([u.picture, u.label, u.map].map(async (what) => (await what.boundingBox())!)); // all shown
    return { picture, label, map };
  };
  const desktop = await boxes();
  const right = desktop.picture.x + desktop.picture.width;
  expect(desktop.label.x, 'the label is on its right').toBeGreaterThan(right);
  expect(desktop.map.x, 'the map is on its right').toBeGreaterThan(right);
  expect(desktop.map.y, 'the map is under the label').toBeGreaterThan(desktop.label.y);
  expect(desktop.map.y, 'the map is level with the picture').toBeLessThan(desktop.picture.y + desktop.picture.height);

  await page.setViewportSize(PHONE);
  await expect.poll(async () => {
    const phone = await boxes();
    return phone.label.y - (phone.picture.y + phone.picture.height);
  }, 'on a phone the label and map come below it').toBeGreaterThan(0);
});
