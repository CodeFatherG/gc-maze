// The Maker sees the gift box page in four clear steps, readable and usable on a phone and a desktop,
// in light and dark.
import { test, expect, type Locator, type Page, type ViewportSize } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { LABEL_STYLES, chooseOwnColours, generateSeed, makeMaze, makerPage, openDrawerView, openPresentView, pickPrinter, printersOffered, showPresent, waitForRun, type Preset } from '../support/maker-page.ts';
import { DESKTOP, PHONE, SMALL_PHONE } from '../support/screens.ts';
import { failNextRun } from '../support/worker-failures.ts';

const VIEWPORTS = { desktop: DESKTOP, phone: PHONE };

const STEPS = ['1 Your maze', '2 Check your maze', '3 Box & bow', '4 Download your gift box'];
const SECTIONS = ['Colours', 'Base', 'Fixed parts', 'Extras', 'Bow', 'Gift tag', 'Print notes'];

// Pine & Ribbon tokens from the agreed wireframes (Theme artboard).
type Mode = 'light' | 'dark';
const MODES: Record<Mode, Record<'bg' | 'surface' | 'text' | 'primary' | 'notice' | 'problem', string>> = {
  light: { bg: '#FAF8F3', surface: '#FFFFFF', text: '#1E1B16', primary: '#1F6A46', notice: '#FDF5E1', problem: '#FCECEA' },
  dark: { bg: '#14130F', surface: '#1E1C17', text: '#F3EFE6', primary: '#4FAE7E', notice: '#33290F', problem: '#3A1D1A' },
};
const MODE_NAMES = Object.keys(MODES) as Mode[];
const rgb = (hex: string) =>
  `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;

const step = (page: Page, i: number) => page.getByRole('region', { name: STEPS[i], exact: true });

/** Colour and contrast helpers installed in the page (WCAG 2.2 relative luminance). */
function installHelpers() {
  const parse = (c: string): Rgba => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return { r: 0, g: 0, b: 0, a: 0 };
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }: Rgba) => {
    const f = (v: number) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a: Rgba, b: Rgba) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const blend = (fg: Rgba, bg: Rgba) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  /** The nearest opaque background at or above el (the page canvas is white if none). */
  const bgOf = (el: Element) => {
    for (let e: Element | null = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c.a > 0.5) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  window.__wc = { parse, ratio, blend, bgOf, visible };
}

async function open(page: Page, viewport: ViewportSize = DESKTOP) {
  await page.setViewportSize(viewport);
  await page.goto('/');
  await page.evaluate(installHelpers);
}

/** Emulate the device's colour mode and check the page follows it. */
async function useMode(page: Page, mode: Mode) {
  await page.emulateMedia({ colorScheme: mode });
  await expect
    .poll(() => page.evaluate(() => {
      const body = getComputedStyle(document.body).backgroundColor;
      return /rgba\(0, 0, 0, 0\)|transparent/.test(body)
        ? getComputedStyle(document.documentElement).backgroundColor
        : body;
    }), { message: `page ground in ${mode} mode` })
    .toBe(rgb(MODES[mode].bg));
}

/** Make the next run break, so the page shows a problem. */
async function breakARun(page: Page) {
  await failNextRun(page, 'crash');
  await generateSeed(page, 70);
}

/** Type a seed and take it away again, so neither a difficulty nor a seed is chosen, then press Generate. */
async function chooseNothing(page: Page) {
  await makerPage(page).seed.fill('70');
  await generateSeed(page, '');
}

async function openAllSections(page: Page) {
  for (const name of SECTIONS) {
    const t = makerPage(page).sectionToggle(name);
    if ((await t.getAttribute('aria-expanded')) !== 'true') await t.click();
    await expect(t).toHaveAttribute('aria-expanded', 'true');
  }
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const [where, viewport] of Object.entries(VIEWPORTS)) {
  test(`four numbered steps in order (${where})`, async ({ page }) => {
    await open(page, viewport);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(STEPS);
  });

  test(`the step nav at the top reaches each step (${where})`, async ({ page }) => {
    await open(page, viewport);
    const { steps: nav, stepLinks: links } = makerPage(page);
    await expect(links).toHaveCount(4);
    const navBox = await nav.boundingBox();
    const h1Box = await makerPage(page).h1.boundingBox();
    expect(navBox!.y, 'nav sits above the headline').toBeLessThan(h1Box!.y); // both are on screen
    for (let i = 0; i < 4; i++) {
      const id = await step(page, i).getAttribute('id');
      await expect(links.nth(i)).toHaveAttribute('href', `#${id}`);
      await links.nth(i).click();
      const heading = step(page, i).getByRole('heading', { level: 2 });
      await expect(heading).toBeInViewport();
      const box = (await heading.boundingBox())!; // in view (checked above)
      expect(box.y, `${STEPS[i]} heading not above the screen`).toBeGreaterThanOrEqual(0);
      if (where === 'phone') {
        const bar = (await makerPage(page).generate.boundingBox())!; // the phone bar is always shown
        expect(box.y + box.height, `${STEPS[i]} heading above the Generate bar`).toBeLessThanOrEqual(bar.y);
      }
    }
  });
}

test('the page is called Gift Card Slide & Seek', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Gift Card Slide & Seek');
  await expect(page.getByRole('banner')).toContainText('Gift Card Slide & Seek');
  await expect(makerPage(page).h1).toHaveCount(1);
  await expect(makerPage(page).h1).toHaveText('Hide a gift card behind a maze');
});

test('each step holds what works today', async ({ page }) => {
  await open(page);
  const maze = makerPage(step(page, 0));
  await expect(maze.seed).toBeVisible();
  await expect(maze.difficulty).toBeVisible();
  await expect(maze.labelStyles).toHaveCount(0);
  await expect(maze.generate).toBeVisible();

  const check = step(page, 1);
  await expect(check.locator('[role="status"]')).toHaveCount(1);
  await expect(check.locator('[role="alert"]')).toHaveCount(1);
  await expect(makerPage(check).result).toHaveCount(1);
  await expect(makerPage(check).labelStyles, 'there before any maze is made').toBeVisible();

  const box = makerPage(step(page, 2));
  await expect(box.bases).toBeVisible();
  await expect(box.fixedParts).toBeVisible();
  await expect(box.bows).toBeVisible();
  await expect(box.tags).toBeVisible();
  await expect(box.printNotes).toBeVisible();

  const { everything } = makerPage(step(page, 3));
  await expect(step(page, 3).locator('a, button, input, select, textarea')).toHaveCount(1);
  await expect(everything).toBeVisible();
  await expect(everything).toBeDisabled();

  await generateSeed(page, 70);
  await expect(everything).toBeEnabled();
  await expect(page.getByRole('button', { name: /everything/i }), 'offered in one place only').toHaveCount(1);
  const { stl, sheet, print } = makerPage(check);
  for (const button of [stl, sheet, print]) await expect(button).toBeEnabled();
  await expect(check).toContainText("They're also in the full download in step 4.");
});

test('the only controls are the ones that work (desktop)', async ({ page }) => {
  await open(page, DESKTOP);
  expect(await page.getByRole('button').allInnerTexts()).toEqual(
    ['Sparse', 'Dense', 'Easy', 'Normal', 'Hard', 'Generate maze', 'Binary dots', 'Hex', 'Decimal', 'Download everything (.zip)'],
  );
  await expect(page.getByRole('link')).toHaveCount(12);
  await expect(makerPage(page).stepLinks).toHaveCount(4);
  await expect(page.getByRole('contentinfo').getByRole('link')).toHaveCount(1);
  await expect(makerPage(page).fixedParts.getByRole('link')).toHaveCount(5);
  await expect(makerPage(page).extras.getByRole('link')).toHaveCount(1);
  await expect(makerPage(page).bowFiles.getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('textbox'), 'the seed and the two colours, which Playwright counts too').toHaveCount(3);
  await expect(makerPage(page).seed).toHaveCount(1);
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await expect(makerPage(page).extra('Cash cover')).toHaveCount(1);
  await expect(makerPage(page).bases.getByRole('radio')).toHaveCount(3);
  await expect(makerPage(page).bows.getByRole('radio')).toHaveCount(10);
  await expect(makerPage(page).tags.getByRole('radio')).toHaveCount(3);
  await expect(makerPage(page).occasions.getByRole('radio')).toHaveCount(8);
  await expect(page.locator('input[type="color"]'), 'one for the box, and one for the ribbon and bow').toHaveCount(2);
  await expect(makerPage(page).askFavourite, 'asked for a birthday only').toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(24);
});

test('the only controls are the ones that work (phone)', async ({ page }) => {
  await open(page, PHONE);
  expect((await page.getByRole('button').allInnerTexts()).map((t) => t.trim()).sort()).toEqual(
    ['Base', 'Binary dots', 'Bow', 'Colours', 'Decimal', 'Dense', 'Download everything (.zip)', 'Easy', 'Extras', 'Fixed parts', 'Generate maze', 'Gift tag', 'Hard', 'Hex', 'Normal', 'Print notes', 'Sparse'],
  );
  await expect(page.getByRole('link')).toHaveCount(5);
  await expect(makerPage(page).stepLinks).toHaveCount(4);
  await expect(page.getByRole('contentinfo').getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('textbox')).toHaveCount(1);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
});

test('the extras are right under the fixed parts', async ({ page }) => {
  for (const viewport of Object.values(VIEWPORTS)) {
    await open(page, viewport);
    const { fixedParts, extras, bows, sectionToggle } = makerPage(page);
    if (viewport === PHONE) await sectionToggle('Bow').click();
    const [parts, list, bow] = await Promise.all([fixedParts, extras, bows].map(async (part) => (await part.boundingBox())!)); // all three are on the page
    expect(list.y, 'below them').toBeGreaterThanOrEqual(parts.y + parts.height);
    expect(list.y - parts.y - parts.height, 'with nothing between').toBeLessThan(40);
    expect([list.x, list.width], 'in the same column').toEqual([parts.x, parts.width]);
    if (viewport === PHONE) expect(bow.y, 'the bows come after').toBeGreaterThan(list.y);
    else expect(bow.x, 'the bows are beside them').toBeGreaterThan(list.x + list.width);
  }
});

test('step 2 says to press Generate maze before a run', async ({ page }) => {
  await open(page);
  await expect(step(page, 1).getByText(/press generate maze/i)).toBeVisible();
});

const bgColour = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor);

test('messages are styled by what they mean (light)', async ({ page }) => {
  await open(page);
  await useMode(page, 'light');
  const alert = makerPage(page).alert;
  const notice = rgb(MODES.light.notice);
  const problem = rgb(MODES.light.problem);

  await generateSeed(page, 'abc');
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'invalid seed').toBe(notice);
  await chooseNothing(page);
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'nothing chosen').toBe(notice);

  await breakARun(page);
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'failed run').toBe(problem);
});

test('messages are styled by what they mean (dark)', async ({ page }) => {
  await open(page);
  await useMode(page, 'dark');
  const alert = makerPage(page).alert;
  await generateSeed(page, 'abc');
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'invalid seed').toBe(rgb(MODES.dark.notice));
  await breakARun(page);
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'failed run').toBe(rgb(MODES.dark.problem));
});

test('no sideways scrolling on a phone', async ({ page }) => {
  await open(page, PHONE);
  expect(await noSidewaysScroll(page), 'before a run').toBe(true);
  await makerPage(page).kind('Dense').click();
  await expect(makerPage(page).preset('Expert')).toBeInViewport({ ratio: 1 });
  expect(await noSidewaysScroll(page), 'with four levels').toBe(true);
  await generateSeed(page, 70);
  await expect(makerPage(page).seedUsed).toHaveText('70');
  expect(await noSidewaysScroll(page), 'after a run').toBe(true);
  await openDrawerView(page);
  await openPresentView(page);
  expect(await noSidewaysScroll(page), 'with both 3D views open').toBe(true);
  await openAllSections(page);
  expect(await noSidewaysScroll(page), 'with every section open').toBe(true);
});

/**
 * The browser's own text size, as a Maker sets it, for the next page opened. A page style would leave the phone layout's
 * breakpoint behind.
 */
async function setBrowserText(page: Page, percent: number) {
  const browser = await page.context().newCDPSession(page);
  await browser.send('Page.enable');
  await browser.send('Page.setFontSizes', { fontSizes: { standard: (16 * percent) / 100 } });
}

const textSize = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);

/** Choose this button, and check it is then chosen, on screen and big enough to press. */
async function expectUsable(choice: Locator, name: string) {
  await choice.click();
  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  await expect(choice).toBeInViewport({ ratio: 1 });
  const box = (await choice.boundingBox())!; // on screen (checked above)
  expect(Math.min(box.width, box.height), `${name} is easy to press`).toBeGreaterThanOrEqual(44);
}

/** Words that run past the edge of a box they are in, such as a button, a card or the page. */
const pastTheirBox = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let text = texts.nextNode(); text; text = texts.nextNode()) {
      const boxes: Element[] = [];
      for (let el = text.parentElement; el && el !== document.documentElement; el = el.parentElement) boxes.push(el);
      // Words only a screen reader gets are clipped away, so they have no edge to keep to.
      if (!text.textContent!.trim() || !boxes[0].checkVisibility() || boxes.some((el) => getComputedStyle(el).clipPath !== 'none')) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      const right = range.getBoundingClientRect().right;
      const edge = Math.min(...boxes.filter((el) => el.clientWidth).map((el) => el.getBoundingClientRect().right));
      if (right > edge + 1) out.push(`"${text.textContent!.trim().slice(0, 40)}" by ${Math.round(right - edge)} px`);
    }
    return out;
  });

/** How many rows a group's buttons take. */
const rowsOf = async (group: Locator) =>
  new Set(await group.getByRole('button').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top))).size;

/** The levels a dense maze offers: the most the page ever shows. */
const DENSE_LEVELS: Preset[] = ['Easy', 'Normal', 'Hard', 'Expert'];

/** Choose Dense, and check every level is on screen, big enough to press and can be chosen. */
async function expectEveryLevelUsable(page: Page) {
  const u = makerPage(page);
  await u.kind('Dense').click();
  await expect(u.difficulty.getByRole('button')).toHaveText(DENSE_LEVELS);
  expect(await noSidewaysScroll(page), 'no sideways scrolling').toBe(true);
  for (const name of DENSE_LEVELS) await expectUsable(u.preset(name), name);
}

test('the four levels fit on the smallest phone, and share one row where there is room', async ({ page }) => {
  await open(page, SMALL_PHONE);
  await expectEveryLevelUsable(page);
  for (const [where, viewport] of Object.entries(VIEWPORTS)) {
    await page.setViewportSize(viewport);
    expect(await rowsOf(makerPage(page).difficulty), `rows of levels (${where})`).toBe(1);
  }
});

test('the four levels fit on a phone with larger text', async ({ page }) => {
  await setBrowserText(page, 150);
  await open(page, PHONE);
  expect(await textSize(page), 'the text is larger').toBe('24px');
  await expectEveryLevelUsable(page);
});

test('the page fits small phones with larger text, and the seed labels share one row with normal text', async ({ page }) => {
  const u = makerPage(page);
  for (const [width, percent, size] of [[320, 125, '20px'], [360, 150, '24px'], [320, 150, '24px']] as const) {
    const where = `${width} px wide, text at ${percent}%`;
    await setBrowserText(page, percent);
    await open(page, { ...SMALL_PHONE, width });
    expect(await textSize(page), `the text is larger (${where})`).toBe(size);
    expect(await noSidewaysScroll(page), `no sideways scrolling (${where})`).toBe(true);
    await expect(u.generate, where).toBeInViewport({ ratio: 1 });
    for (const name of LABEL_STYLES) await expectUsable(u.style(name), `${name} (${where})`);
    await makeMaze(page, 70);
    expect(await noSidewaysScroll(page), `no sideways scrolling with a maze (${where})`).toBe(true);
  }
  await setBrowserText(page, 100);
  await open(page, SMALL_PHONE);
  expect(await textSize(page), 'the text is back to normal').toBe('16px');
  expect(await rowsOf(u.labelStyles), 'rows of seed labels').toBe(1);
});

test('every part of the page fits a phone with text at double size', async ({ page }) => {
  const u = makerPage(page);
  for (const width of [320, 360, 412]) {
    const expectFits = async (when: string) => {
      expect(await noSidewaysScroll(page), `no sideways scrolling (${width} px wide, ${when})`).toBe(true);
      expect(await pastTheirBox(page), `words past their box (${width} px wide, ${when})`).toEqual([]);
    };
    await setBrowserText(page, 200);
    await open(page, { ...SMALL_PHONE, width });
    expect(await textSize(page), 'the text is double size').toBe('32px');
    await expectFits('on opening');
    await expect(u.generate).toBeInViewport({ ratio: 1 });
    await expectEveryLevelUsable(page);
    for (const name of LABEL_STYLES) await expectUsable(u.style(name), name);
    await u.style('Binary dots').click(); // the longest label
    await makeMaze(page, 60470);
    await expectFits('with a dense maze');
    await u.showSolution.click();
    await openAllSections(page);
    await openDrawerView(page);
    await openPresentView(page);
    await chooseOwnColours(page);
    await pickPrinter(page, 'Flashforge Adventurer 4 Series'); // a long name, with more to say about its slicer
    await expectFits('with everything open');
  }
});

test('the reminder beside Generate shows only where it can be read', async ({ page }) => {
  const { echo, generate } = makerPage(page);
  for (const [width, percent] of [[320, 100], [390, 125]] as const) {
    await setBrowserText(page, percent);
    await open(page, { ...SMALL_PHONE, width });
    await expect(echo).toHaveText('Normal');
    await expect(echo).toBeInViewport({ ratio: 1 });
    expect(await echo.evaluate((el) => el.scrollWidth <= el.clientWidth), `not cut short (${width} px wide, text at ${percent}%)`).toBe(true);
  }
  await setBrowserText(page, 125);
  await open(page, SMALL_PHONE);
  await expect(generate).toBeInViewport({ ratio: 1 });
  await expect(echo, 'no room for it').toBeHidden();
});

test('every control is at least 44 by 44 on a phone', async ({ page }) => {
  await open(page, PHONE);
  await openAllSections(page);
  await makerPage(page).kind('Dense').click(); // the kind with the most levels, side by side
  await generateSeed(page, 70);
  await expect(makerPage(page).seedUsed).toHaveText('70');
  await openDrawerView(page);
  await openPresentView(page);
  await expect(page.getByRole('slider'), 'one of the controls measured').toHaveCount(1);
  const { printer, clearPrinter } = makerPage(page);
  await printer.fill('Creality');
  await expect(printersOffered(page).first()).toBeVisible();
  for (const option of (await printersOffered(page).all()).slice(0, 5)) {
    expect((await option.boundingBox())!.height, await option.innerText()).toBeGreaterThanOrEqual(43.5);
  }
  await pickPrinter(page, 'Bambu Lab A1 mini');
  await expect(printer, 'one of the controls measured').toBeVisible();
  await expect(clearPrinter, 'one of the controls measured').toBeVisible();
  await chooseOwnColours(page);
  for (const colour of ['favouriteColour', 'boxColour', 'ribbonColour'] as const) {
    await expect(makerPage(page)[colour], 'one of the controls measured').toBeVisible();
  }
  const small = await page.evaluate(() => {
    const out: string[] = [];
    // Inputs, buttons and links: label and value are read where the control has them.
    const controls = document.querySelectorAll<HTMLInputElement>(
      'button, a[href], input[type="text"], input:not([type]), input[type="checkbox"], input[type="radio"], input[type="range"], input[type="color"]',
    );
    for (const el of controls) {
      // A slider can be pressed anywhere along its track.
      const target = el.matches('[type="range"]') ? el.closest('.MuiSlider-root') ?? el
        : el.matches('[type="checkbox"], [type="radio"]') ? el.labels?.[0] ?? el : el;
      if (!window.__wc.visible(target)) continue;
      const r = target.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) {
        out.push(`${el.tagName.toLowerCase()} "${(target.textContent || el.value || '').trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    return out;
  });
  expect(small).toEqual([]);
});

test('Generate maze can be pressed from anywhere on a phone', async ({ page }) => {
  await open(page, PHONE);
  await openAllSections(page);
  const button = makerPage(page).generate;

  await makerPage(page).seed.fill('123');
  await expect(page.getByText('Seed 123', { exact: true })).toBeVisible();
  await makerPage(page).seed.fill('70');

  const reachable = async (where: string) => {
    await expect(button, where).toBeInViewport();
    const hit = await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    expect(hit, `Generate maze is on top at ${where}`).toBe(true);
  };

  await page.evaluate(() => window.scrollTo(0, 0));
  await reachable('the top');
  for (let i = 0; i < 4; i++) {
    await step(page, i).getByRole('heading', { level: 2 }).evaluate((el) => el.scrollIntoView());
    await reachable(STEPS[i]);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await reachable('the bottom');
  const box = (await button.boundingBox())!; // in view (checked above)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await waitForRun(page);
  await expect(makerPage(page).seedUsed).toHaveText('70');
});

test('a phone can generate, download a part and pick a bow by keyboard', async ({ page }) => {
  await open(page, PHONE);
  await generateSeed(page, 70);
  await expect(makerPage(page).seedUsed).toHaveText('70');

  await makerPage(page).sectionToggle('Fixed parts').click();
  expect((await download(page, makerPage(page).part('Box top'))).name).toBe('1_Box_top.stl');

  await makerPage(page).sectionToggle('Bow').click();
  const u = makerPage(page);
  const a = u.bow(/^Rosette/);
  await a.focus();
  await page.keyboard.press('ArrowRight');
  const b = u.bow(/^Classic/);
  await expect(b).toBeChecked();
  await expect(b).toBeFocused();
  await expect(makerPage(page).bowFiles.locator('a[href$="6_Bow_classic.stl"]')).toBeVisible();
});

const sectionContent: Record<string, (page: Page) => Locator> = {
  Colours: (page) => makerPage(page).occasions,
  Base: (page) => makerPage(page).bases,
  'Fixed parts': (page) => makerPage(page).part('Box top'),
  Extras: (page) => makerPage(page).extra('Cash cover'),
  Bow: (page) => makerPage(page).bows,
  'Gift tag': (page) => makerPage(page).tags,
  'Print notes': (page) => makerPage(page).assemblyOrder,
};

test('Box & bow sections are accordions on a phone', async ({ page }) => {
  await open(page, PHONE);
  for (const name of SECTIONS) {
    const t = makerPage(page).sectionToggle(name);
    const content = sectionContent[name](page);
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toBeHidden();
    await t.click();
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await expect(content).toBeVisible();
    await t.click();
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toBeHidden();
    await t.focus();
    await page.keyboard.press('Enter');
    await expect(t).toHaveAttribute('aria-expanded', 'true');
    await expect(content).toBeVisible();
    await page.keyboard.press('Space');
    await expect(t).toHaveAttribute('aria-expanded', 'false');
    await expect(content).toBeHidden();
  }
  await expect(makerPage(page).fixedParts).toBeVisible();
  await expect(makerPage(page).printNotes).toBeVisible();
});

// Empty space below the last line looks like a part of the page that didn't load.
test('the page ends just below its last line on a phone, whichever sections are open', async ({ page }) => {
  await open(page, PHONE);
  const footer = page.getByRole('contentinfo');
  const pageLength = () => page.evaluate(() => document.documentElement.scrollHeight);
  const pastFoot = () => footer.evaluate((el) =>
    Math.abs(document.documentElement.scrollHeight - (el.getBoundingClientRect().bottom + window.scrollY)));
  await expect.poll(pastFoot, { message: 'every section closed' }).toBeLessThanOrEqual(1);

  const closedLength = await pageLength();
  for (const name of SECTIONS) {
    const toggle = makerPage(page).sectionToggle(name);
    const section = page.getByRole('region', { name, exact: true });
    const sectionHeight = async () => (await section.boundingBox())!.height; // a closed section still shows its toggle
    const closedHeight = await sectionHeight();
    await toggle.click();
    await expect(sectionContent[name](page)).toBeVisible();
    if (name === 'Colours') await chooseOwnColours(page); // the most it ever shows
    await expect.poll(pastFoot, { message: `${name} open` }).toBeLessThanOrEqual(1);
    const shown = (await sectionHeight()) - closedHeight;
    expect(shown, `${name} shows something`).toBeGreaterThan(0);
    expect(Math.abs((await pageLength()) - closedLength - shown), `${name} adds what it shows`).toBeLessThanOrEqual(1);
    await toggle.click();
    await expect(sectionContent[name](page)).toBeHidden();
    await expect.poll(pageLength, { message: `${name} closed again` }).toBe(closedLength);
  }

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const lastLine = (await footer.getByRole('link').boundingBox())!; // the foot is always shown
  const bar = (await makerPage(page).generate.boundingBox())!; // so is the phone bar
  const gap = bar.y - (lastLine.y + lastLine.height);
  expect(gap, 'the last line is clear of the Generate bar').toBeGreaterThanOrEqual(0);
  expect(gap, 'the last line is just above the Generate bar').toBeLessThanOrEqual(40);
});

test('Box & bow sections are always open on desktop', async ({ page }) => {
  await open(page, DESKTOP);
  const box = step(page, 2);
  for (const name of SECTIONS) {
    await expect(box.getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
    await expect(sectionContent[name](page)).toBeVisible();
    await expect(makerPage(page).sectionToggle(name)).toHaveCount(0);
  }
});

test('resizing switches between accordions and open sections', async ({ page }) => {
  await open(page, DESKTOP);
  for (const name of SECTIONS) await expect(makerPage(page).sectionToggle(name)).toHaveCount(0);
  await page.setViewportSize(PHONE);
  for (const name of SECTIONS) {
    await expect(makerPage(page).sectionToggle(name)).toHaveAttribute('aria-expanded', 'false');
    await expect(sectionContent[name](page)).toBeHidden();
  }
  await page.setViewportSize(DESKTOP);
  for (const name of SECTIONS) {
    await expect(makerPage(page).sectionToggle(name)).toHaveCount(0);
    await expect(sectionContent[name](page)).toBeVisible();
  }
});

for (const mode of MODE_NAMES) {
  test(`the page follows light and dark (${mode})`, async ({ page }) => {
    await open(page);
    await useMode(page, mode);
    expect(await bgColour(step(page, 0)), 'step card').toBe(rgb(MODES[mode].surface));
    expect(
      await makerPage(page).h1.evaluate((el) => getComputedStyle(el).color),
      'headline text',
    ).toBe(rgb(MODES[mode].text));
    expect(await bgColour(makerPage(page).generate), 'Generate maze').toBe(rgb(MODES[mode].primary));
  });
}

/** Every visible piece of text (and the Seed field's value) that fails WCAG AA contrast. */
const lowContrast = (page: Page) =>
  page.evaluate(() => {
    const { parse, ratio, blend, bgOf, visible } = window.__wc;
    const out: string[] = [];
    const check = (el: Element, text: string) => {
      const s = getComputedStyle(el);
      const bg = bgOf(el);
      const fg = blend(parse(s.color), bg);
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      const r = ratio(fg, bg);
      if (r < (large ? 3 : 4.5)) out.push(`${el.tagName.toLowerCase()} "${text.slice(0, 40)}" ${r.toFixed(2)}`);
    };
    for (const el of document.body.querySelectorAll('*')) {
      if (el.matches('script, style, option') || el.closest(':disabled') || !visible(el)) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('').trim();
      if (own) check(el, own);
      const field = el as HTMLInputElement; // read only when it matches a text input
      if (el.matches('input[type="text"]') && field.value) check(el, field.value);
    }
    return out;
  });

const STATES: Record<string, (page: Page) => Promise<void>> = {
  start: async () => {},
  accepted: async (page) => {
    await generateSeed(page, 70);
    await expect(makerPage(page).seedNote).toBeVisible();
  },
  'unusable link': async (page) => {
    await page.goto('/?seed=abc');
    await page.evaluate(installHelpers); // a new page load
    await expect(makerPage(page).alert).toBeVisible();
  },
  refused: async (page) => {
    await generateSeed(page, 'abc');
    await expect(makerPage(page).alert).toBeVisible();
  },
  'part not loaded': async (page) => {
    await page.route('**/6_Bow_rosette.stl', (route) => route.abort());
    await generateSeed(page, 70);
    await makerPage(page).everything.click();
    await expect(step(page, 3).getByText(/didn't load/)).toBeVisible();
  },
  'failed run': async (page) => {
    await breakARun(page);
    await expect(makerPage(page).alert).toBeVisible();
  },
};

for (const mode of MODE_NAMES) {
  for (const [state, reach] of Object.entries(STATES)) {
    test(`all text meets AA contrast (${mode}, ${state})`, async ({ page }) => {
      await open(page);
      await useMode(page, mode);
      await reach(page);
      expect(await lowContrast(page)).toEqual([]);
    });
  }

  test(`all text meets AA contrast (${mode}, phone with every section open)`, async ({ page }) => {
    await open(page, PHONE);
    await useMode(page, mode);
    await openAllSections(page);
    await chooseOwnColours(page);
    expect(await lowContrast(page)).toEqual([]);
  });

  for (const [where, viewport] of Object.entries(VIEWPORTS)) {
    test(`every control is reachable by Tab with a visible focus ring (${mode}, ${where})`, async ({ page }) => {
      await open(page, viewport);
      await makeMaze(page, 70); // more controls show once there is a drawer
      await useMode(page, mode);
      if (where === 'phone') await openAllSections(page);
      else await showPresent(page); // it loads once it is on screen
      await expect(page.getByRole('slider')).toHaveCount(where === 'phone' ? 0 : 1);
      await chooseOwnColours(page);
      const expected = await page.evaluate(() => {
        const names: string[] = [];
        // Label, value and checked are read where the control has them.
        const controls = document.querySelectorAll<HTMLInputElement>('a[href], button, input');
        let n = 0;
        // A checkbox or radio drawn by its label (input at opacity 0) counts as shown when its label is.
        const shown = (el: HTMLInputElement) =>
          window.__wc.visible(el) ||
          (el.matches('[type="checkbox"], [type="radio"]') && getComputedStyle(el).opacity === '0' &&
            !!el.labels?.[0] && window.__wc.visible(el.labels[0]));
        for (const el of controls) {
          if (!shown(el) && !(el.matches('[type="radio"]') && el.checked)) continue;
          if (el.matches('[type="radio"]') && !el.checked) continue;
          el.dataset.tabProbe = String(n++);
          names.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.labels?.[0]?.textContent || el.value || '').trim().slice(0, 30)}"`);
        }
        return names;
      });
      expect(expected.length).toBeGreaterThan(3);
      expect(expected.filter((name) => /^input "(Their favourite|Box|Ribbon and bow) colour"$/.test(name)), 'the three colours').toHaveLength(3);
      expect(expected, 'the printer').toContain('input "Your printer (optional)"');

      const seen = new Set<string>();
      const failures: string[] = [];
      for (let i = 0; i < 200; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement as HTMLInputElement | null; // label and value read where it has them
          if (!el || el === document.body) return null;
          const { parse, ratio, bgOf, visible } = window.__wc;
          // A slider's input is hidden inside its knob, so only the knob can show a ring.
          const knob = el.closest<HTMLElement>('.MuiSlider-thumb');
          const candidates = (knob ? [knob] : [el, el.closest('label')]).filter((c): c is HTMLElement => c !== null);
          // A ring only counts where it can be seen, so an invisible input must ring its label.
          const ringed = candidates.find((c) => {
            const s = getComputedStyle(c);
            return visible(c) && s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2;
          });
          const name = `${el.tagName.toLowerCase()} "${(el.textContent || el.labels?.[0]?.textContent || el.value || '').trim().slice(0, 30)}"`;
          if (!ringed) return { probe: el.dataset.tabProbe ?? null, problem: `${name}: no focus ring` };
          const r = ratio(parse(getComputedStyle(ringed).outlineColor), bgOf(ringed.parentElement!));
          return { probe: el.dataset.tabProbe ?? null, problem: r < 3 ? `${name}: focus ring ${r.toFixed(2)}:1` : null };
        });
        if (!info) continue;
        if (info.probe !== null && seen.has(info.probe)) break;
        if (info.probe !== null) seen.add(info.probe);
        if (info.problem) failures.push(info.problem);
      }
      const missed = expected.filter((_, idx) => !seen.has(String(idx)));
      expect(missed, 'controls Tab never reached').toEqual([]);
      expect(failures).toEqual([]);
    });
  }

  for (const [choice, picker] of [
    ['occasion', 'occasions'], ['base', 'bases'], ['bow', 'bows'], ['gift tag', 'tags'],
  ] as const) test(`the chosen ${choice} is shown by more than colour (${mode})`, async ({ page }) => {
    await open(page);
    await useMode(page, mode);
    const chosen = makerPage(page)[picker].getByRole('radio', { checked: true });
    await expect(chosen).toHaveCount(1);
    const found = await chosen.evaluate((el: HTMLInputElement) => {
      const { parse, ratio, bgOf } = window.__wc;
      const box = (n: Element) => {
        const r = n.getBoundingClientRect();
        const s = getComputedStyle(n);
        return { w: r.width, h: r.height, on: s.opacity === '1' && s.visibility === 'visible' };
      };
      let markVisible: boolean;
      if (getComputedStyle(el).opacity !== '0') {
        const m = box(el);
        markVisible = m.w >= 10 && m.h >= 10 && m.on;
      } else {
        // The input is drawn by its wrapper. The wrapper must hold a mark that shows only when
        // checked: shown here, and zero-size or invisible in the same place on an unchecked one.
        // The radios sit in one group with the unchecked others, each in its own wrapper.
        const group = el.closest('[role="radiogroup"], fieldset')!;
        const other = [...group.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find((r) => !r.checked)!;
        const mine = [...el.parentElement!.querySelectorAll('*')].filter((n) => n !== el);
        const theirs = [...other.parentElement!.querySelectorAll('*')].filter((n) => n !== other);
        markVisible = mine.some((n, i) => {
          const a = box(n);
          if (!(a.w >= 6 && a.h >= 6 && a.on)) return false;
          const b = theirs[i] ? box(theirs[i]) : { w: 0, h: 0, on: false };
          return b.w < 1 || b.h < 1 || !b.on;
        });
      }
      const card = el.closest('label')!; // every radio has its card
      const border = parse(getComputedStyle(card).borderTopColor);
      return {
        markVisible,
        vsCard: ratio(border, bgOf(card)),
        vsBehind: ratio(border, bgOf(card.parentElement!)),
      };
    });
    expect(found.markVisible, 'checked mark visible').toBe(true);
    expect(found.vsCard, 'chosen ring vs card').toBeGreaterThanOrEqual(3);
    expect(found.vsBehind, 'chosen ring vs what the card sits on').toBeGreaterThanOrEqual(3);
  });

  test(`control borders stand out (${mode})`, async ({ page }) => {
    await open(page);
    await useMode(page, mode);
    const found = await makerPage(page).seed.evaluate((el) => {
      const { parse, ratio, bgOf } = window.__wc;
      // The field's edge is the input's own border, or the outline drawn around it if it has none.
      const drawn = (n: Element | null) => n && parseFloat(getComputedStyle(n).borderTopWidth) > 0;
      const outline = el.parentElement!.querySelector('fieldset');
      const edge = drawn(el) ? el : drawn(outline) ? outline : null;
      if (!edge) return { vsCard: 0, vsPage: 0 };
      const border = parse(getComputedStyle(edge).borderTopColor);
      return {
        vsCard: ratio(border, bgOf(el.parentElement!)),
        vsPage: ratio(border, bgOf(document.body)),
      };
    });
    expect(found.vsCard, 'Seed border vs its card').toBeGreaterThanOrEqual(3);
    expect(found.vsPage, 'Seed border vs the page').toBeGreaterThanOrEqual(3);
  });
}

test("a phone in dark mode stays on the site's own origin", async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  context.on('request', (req) => requests.push(req.url()));
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await open(page, PHONE);
  await useMode(page, 'dark');
  await openAllSections(page);
  await generateSeed(page, 2);
  await expect(makerPage(page).seedUsed).toHaveText('2');

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});
