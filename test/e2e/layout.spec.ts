// The Maker sees the gift box page in three clear steps, readable and usable on a phone and a desktop,
// in light and dark.
import { test, expect, type Locator, type Page, type ViewportSize } from '@playwright/test';
import { chooseOwnColours, DRAWER_TURNS, generateSeed, LABEL_STYLES, makeMaze, makerPage, nameTag, openDrawerView, openPresentView, openSection, pickPrinter, PRESENT_TURNS, printersOffered, showPresent, STEP_NAMES, STEPS, waitForRun, type Preset, type SectionName, type StepName } from '../support/maker-page.ts';
import { DESKTOP, PHONE, SMALL_PHONE } from '../support/screens.ts';
import { failNextRun } from '../support/worker-failures.ts';

const VIEWPORTS = { desktop: DESKTOP, phone: PHONE };

const SECTIONS = STEP_NAMES.flatMap((step) => [...STEPS[step]]);

// Pine & Ribbon tokens from the agreed wireframes (Theme artboard).
type Mode = 'light' | 'dark';
const MODES: Record<Mode, Record<'bg' | 'surface' | 'text' | 'primary' | 'notice' | 'problem', string>> = {
  light: { bg: '#FAF8F3', surface: '#FFFFFF', text: '#1E1B16', primary: '#1F6A46', notice: '#FDF5E1', problem: '#FCECEA' },
  dark: { bg: '#14130F', surface: '#1E1C17', text: '#F3EFE6', primary: '#4FAE7E', notice: '#33290F', problem: '#3A1D1A' },
};
const MODE_NAMES = Object.keys(MODES) as Mode[];
const rgb = (hex: string) =>
  `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;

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
  await openSection(page, 'Your maze');
  await makerPage(page).seed.fill('70');
  await generateSeed(page, '');
}

/** Ask for a name that is too long for the tag. */
async function refuseName(page: Page) {
  await nameTag(page, /^Hanging tag/, 'Charlotte');
  await expect(makerPage(page).tagName).toHaveAttribute('aria-invalid', 'true');
}

/** Something in each section that shows only while it is open. */
const sectionContent: Record<SectionName, (page: Page) => Locator> = {
  'Your maze': (page) => makerPage(page).seed,
  'Check your maze': (page) => makerPage(page).labelStyles,
  Colour: (page) => makerPage(page).occasions,
  Base: (page) => makerPage(page).bases,
  'Gift tag': (page) => makerPage(page).tags,
  Bow: (page) => makerPage(page).bows,
  'Your gift box': (page) => makerPage(page).files,
  'Print notes': (page) => makerPage(page).assemblyOrder,
};

/** Open each section in turn, with the most it ever shows, and check something in it. Make a maze first, or some are locked. */
async function inEachSection(page: Page, check: (name: SectionName) => Promise<void>) {
  for (const name of SECTIONS) {
    await openSection(page, name);
    await expect(sectionContent[name](page)).toBeVisible();
    if (name === 'Colour') await chooseOwnColours(page);
    if (name === 'Gift tag') {
      await nameTag(page, /^Tag under the bow/, 'Mum & Dad');
      await expect(makerPage(page).engraved('Mum & Dad')).toBeVisible();
    }
    await check(name);
  }
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const [where, viewport] of Object.entries(VIEWPORTS)) {
  test(`three numbered steps in order (${where})`, async ({ page }) => {
    await open(page, viewport);
    const headings = page.getByRole('heading', { level: 2 });
    await expect(headings).toHaveCount(3);
    for (const [i, name] of STEP_NAMES.entries()) await expect(headings.nth(i)).toHaveAccessibleName(name);
  });

  test(`the links at the top open each step and bring it on screen (${where})`, async ({ page }) => {
    await open(page, viewport);
    const u = makerPage(page);
    await expect(u.stepLinks).toHaveText(['1 · Maze', '2 · Customise', '3 · Download']);
    const navBox = await u.steps.boundingBox();
    const h1Box = await u.h1.boundingBox();
    expect(navBox!.y, 'nav sits above the headline').toBeLessThan(h1Box!.y); // both are on screen
    const follow = async (i: number, opens: boolean) => {
      const name = STEP_NAMES[i];
      await expect(u.stepLinks.nth(i)).toHaveAttribute('href', `#${await u.step(name).getAttribute('id')}`);
      await u.stepLinks.nth(i).click();
      const toggle = u.stepToggle(name);
      await expect(toggle).toHaveAttribute('aria-expanded', String(opens));
      await expect(toggle).toBeInViewport({ ratio: 1 });
      const box = (await toggle.boundingBox())!; // in view (checked above)
      if (where === 'phone' && (await u.generate.isVisible())) {
        const bar = (await u.generate.boundingBox())!; // visible (checked above)
        expect(box.y + box.height, `${name} heading above the Generate bar`).toBeLessThanOrEqual(bar.y);
      }
    };
    await follow(1, false); // locked
    await follow(2, false);
    await expect(u.sectionToggle('Your maze'), 'a locked step closes nothing').toHaveAttribute('aria-expanded', 'true');
    await follow(0, true);
    await makeMaze(page, 70);
    for (const i of [1, 2, 0, 0]) await follow(i, true); // pressing the open step's link leaves it open
  });

  test(`one step and one section open at a time, by mouse or keyboard (${where})`, async ({ page }) => {
    await open(page, viewport);
    const u = makerPage(page);
    const expectOpen = async (step: StepName | null, section: SectionName | null) => {
      for (const name of STEP_NAMES) await expect(u.stepToggle(name)).toHaveAttribute('aria-expanded', String(name === step));
      for (const name of SECTIONS) {
        const content = sectionContent[name](page);
        if (name === section) await expect(content, name).toBeVisible();
        else await expect(content, name).toBeHidden();
      }
      for (const name of step ? STEPS[step] : []) {
        await expect(u.sectionToggle(name)).toHaveAttribute('aria-expanded', String(name === section));
      }
    };
    await expectOpen('1 Maze', 'Your maze');
    await makeMaze(page, 70);
    await expectOpen('1 Maze', 'Check your maze');

    // By mouse: a step opens at its first section, and each section closes the one before.
    for (const step of STEP_NAMES.slice(1)) {
      await u.stepToggle(step).click();
      await expectOpen(step, STEPS[step][0]);
      for (const name of STEPS[step].slice(1)) {
        await u.sectionToggle(name).click();
        await expectOpen(step, name);
      }
    }

    // By keyboard: back to the section each step was left at, which can be closed on its own, and so can the step.
    for (const step of STEP_NAMES.slice(1)) {
      const last = STEPS[step].at(-1)!; // every step has sections
      await u.stepToggle(step).focus();
      await page.keyboard.press('Enter');
      await expectOpen(step, last);
      await u.sectionToggle(last).focus();
      await page.keyboard.press('Space');
      await expectOpen(step, null);
      await page.keyboard.press('Enter');
      await expectOpen(step, last);
      await u.stepToggle(step).focus();
      await page.keyboard.press('Space');
      await expectOpen(null, null);
    }
    await u.stepToggle('1 Maze').click();
    await expectOpen('1 Maze', 'Check your maze');
  });
}

test('the page is called Gift Card Slide & Seek', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Gift Card Slide & Seek');
  await expect(page.getByRole('banner')).toContainText('Gift Card Slide & Seek');
  await expect(makerPage(page).h1).toHaveCount(1);
  await expect(makerPage(page).h1).toHaveText('Hide a gift card behind a maze');
});

test('each step holds its sections, and the message about the run is between the two for the maze', async ({ page }) => {
  await open(page);
  const u = makerPage(page);
  await expect(page.getByRole('status')).toHaveCount(1);
  await generateSeed(page, 'abc');
  const [form, message, check] = await Promise.all(
    [u.sectionToggle('Your maze'), u.alert, u.sectionToggle('Check your maze')].map(async (what) => (await what.boundingBox())!)); // all shown
  expect(message.y).toBeGreaterThan(form.y);
  expect(message.y).toBeLessThan(check.y);

  await makeMaze(page, 70);
  for (const name of STEP_NAMES) {
    await openSection(page, STEPS[name][0]);
    const headings = u.step(name).getByRole('heading', { level: 3 });
    await expect(headings).toHaveCount(STEPS[name].length);
    for (const [i, section] of STEPS[name].entries()) await expect(headings.nth(i)).toHaveAccessibleName(section);
  }
});

const toggles = (step: StepName): string[] => [...STEP_NAMES, ...STEPS[step]];
/** What there is to press in each section, once a maze is made: the same on every screen, apart from the 3D views. */
const CONTROLS: Record<SectionName, { buttons?: readonly string[]; desktop?: readonly string[]; phone?: readonly string[]; links?: string[]; radios?: number }> = {
  'Your maze': { buttons: ['Sparse', 'Dense', 'Easy', 'Normal', 'Hard', 'Generate maze'] },
  'Check your maze': {
    buttons: ['Binary dots', 'Hex', 'Decimal', 'Copy link', 'Show solution'], desktop: [...DRAWER_TURNS, 'Reset view'], phone: ['View drawer in 3D'],
  },
  Colour: { radios: 8 },
  Base: { radios: 3 },
  'Gift tag': { radios: 3 },
  Bow: { radios: 10 },
  'Your gift box': {
    buttons: [
      'Download card drawer', 'Download solution sheet', 'Print solution sheet', 'Download print notes', 'Download licence', 'Download everything (.zip)',
    ],
    desktop: [...PRESENT_TURNS, 'Reset present view'],
    phone: ['View present in 3D'],
    links: ['Box top', 'Box base', 'Ribbon', 'Twist pin', 'Disc', 'Rosette bow', 'Cash cover'],
  },
  'Print notes': {},
};

for (const [where, viewport] of Object.entries(VIEWPORTS)) {
  test(`the only controls are the ones that work (${where})`, async ({ page }) => {
    await open(page, viewport);
    const u = makerPage(page);
    const expectOnly = async (role: 'button' | 'link', names: readonly string[], when: string) => {
      for (const name of names) await expect(page.getByRole(role, { name, exact: true }), `${name}, ${when}`).toHaveCount(1);
      await expect(page.getByRole(role), `every ${role}, ${when}`).toHaveCount(names.length);
    };
    const everywhere = ['1 · Maze', '2 · Customise', '3 · Download', 'Licence: CC BY-NC-SA 4.0 (opens in a new tab)'];
    await expectOnly('button', [...toggles('1 Maze'), ...CONTROLS['Your maze'].buttons!], 'on opening'); // it has some
    await expectOnly('link', everywhere, 'on opening');
    await expect(page.getByRole('textbox')).toHaveCount(1);
    await expect(u.seed).toHaveCount(1);

    await makeMaze(page, 70);
    for (const step of STEP_NAMES) {
      for (const name of STEPS[step]) {
        await openSection(page, name);
        if (name === 'Your gift box' && where === 'desktop') await showPresent(page); // it loads once it is on screen
        const { buttons = [], links = [], radios = 0, ...views } = CONTROLS[name];
        await expectOnly('button', [...toggles(step), ...buttons, ...(views[where as keyof typeof VIEWPORTS] ?? [])], name);
        await expectOnly('link', [...everywhere, ...links], name);
        await expect(page.getByRole('radio'), name).toHaveCount(radios);
        await expect(page.getByRole('checkbox'), name).toHaveCount(name === 'Your gift box' ? 1 : 0);
        await expect(page.getByRole('combobox'), name).toHaveCount(name === 'Your gift box' ? 1 : 0);
        await expect(page.locator('input[type="color"]').filter({ visible: true }), name).toHaveCount(name === 'Colour' ? 2 : 0);
        await expect(u.askFavourite, 'asked for a birthday only').toHaveCount(0);
      }
    }
  });
}

test('Check your maze says to press Generate maze before a run', async ({ page }) => {
  await open(page);
  await openSection(page, 'Check your maze');
  await expect(makerPage(page).section('Check your maze').getByText(/press generate maze/i)).toBeVisible();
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
  await inEachSection(page, async (name) => {
    expect(await noSidewaysScroll(page), `with ${name} open`).toBe(true);
  });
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
    await openSection(page, 'Check your maze');
    for (const name of LABEL_STYLES) await expectUsable(u.style(name), `${name} (${where})`);
    await makeMaze(page, 70);
    expect(await noSidewaysScroll(page), `no sideways scrolling with a maze (${where})`).toBe(true);
  }
  await setBrowserText(page, 100);
  await open(page, SMALL_PHONE);
  await openSection(page, 'Check your maze');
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
    await openSection(page, 'Check your maze');
    for (const name of LABEL_STYLES) await expectUsable(u.style(name), name);
    await u.style('Binary dots').click(); // the longest label
    await makeMaze(page, 60470);
    await expectFits('with a dense maze');
    await u.showSolution.click();
    await openDrawerView(page);
    await openPresentView(page);
    await u.extra('Cash cover').check();
    await pickPrinter(page, 'Flashforge Adventurer 4 Series'); // a long name, with more to say about its slicer
    await inEachSection(page, (name) => expectFits(`with ${name} open`));
    await refuseName(page);
    await expectFits('with a name refused');
    await openSection(page, 'Your gift box');
    await expectFits('with the files that hold the tag waiting');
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
  await makerPage(page).kind('Dense').click(); // the kind with the most levels, side by side
  await generateSeed(page, 70);
  await expect(makerPage(page).seedUsed).toHaveText('70');
  await openDrawerView(page);
  await openPresentView(page);
  const { printer, clearPrinter } = makerPage(page);
  await printer.fill('Creality');
  await expect(printersOffered(page).first()).toBeVisible();
  for (const option of (await printersOffered(page).all()).slice(0, 5)) {
    expect((await option.boundingBox())!.height, await option.innerText()).toBeGreaterThanOrEqual(43.5);
  }
  await pickPrinter(page, 'Bambu Lab A1 mini');
  await inEachSection(page, async (name) => {
    if (name === 'Your gift box') {
      for (const control of [printer, clearPrinter, page.getByRole('slider')]) await expect(control, 'one of the controls measured').toBeVisible();
    }
    if (name === 'Colour') {
      for (const colour of ['favouriteColour', 'boxColour', 'ribbonColour'] as const) {
        await expect(makerPage(page)[colour], 'one of the controls measured').toBeVisible();
      }
    }
    if (name === 'Gift tag') await expect(makerPage(page).tagName, 'one of the controls measured').toBeVisible();
    const small = await page.evaluate(() => {
      const out: string[] = [];
      // Inputs, buttons and links: label and value are read where the control has them.
      const controls = document.querySelectorAll<HTMLInputElement>(
        'button, a[href], textarea, input[type="text"], input:not([type]), input[type="checkbox"], input[type="radio"], input[type="range"], input[type="color"]',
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
    expect(small, name).toEqual([]);
  });
});

test('Generate maze can be pressed from anywhere in Your maze on a phone, and its bar goes when that closes', async ({ page }) => {
  await open(page, PHONE);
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
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
  await reachable('the middle');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await reachable('the bottom');
  const box = (await button.boundingBox())!; // in view (checked above)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await waitForRun(page);
  await expect(makerPage(page).status).toHaveText('Done. Using seed 70.');
  await inEachSection(page, async (name) => {
    if (name === 'Your maze') await expect(button).toBeVisible();
    else await expect(button, `no bar over ${name}`).toBeHidden();
  });
});

test('a phone can generate, pick a bow and download a part by keyboard', async ({ page }) => {
  await open(page, PHONE);
  const u = makerPage(page);
  await generateSeed(page, 70);
  await expect(u.seedUsed).toHaveText('70');

  const press = async (toggle: Locator) => {
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  };
  await press(u.stepToggle('2 Customise'));
  await press(u.sectionToggle('Bow'));
  await u.bow(/^Rosette/).focus();
  await page.keyboard.press('ArrowRight');
  const classic = u.bow(/^Classic/);
  await expect(classic).toBeChecked();
  await expect(classic).toBeFocused();

  await press(u.stepToggle('3 Download'));
  for (const [part, file] of [['Classic bow', '6_Bow_classic.stl'], ['Box top', '1_Box_top.stl']]) {
    await u.part(part).focus();
    const [saved] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
    expect(saved.suggestedFilename()).toBe(file);
  }
});

// Empty space below the last line looks like a part of the page that didn't load.
test('the page ends just below its last line on a phone, whichever section is open', async ({ page }) => {
  const phone = { ...PHONE, height: 600 }; // shorter than the page, even with every section closed
  await open(page, phone);
  await makeMaze(page, 70); // so that every step can be opened
  const u = makerPage(page);
  const footer = page.getByRole('contentinfo');
  const pageLength = () => page.evaluate(() => document.documentElement.scrollHeight);
  const pastFoot = () => footer.evaluate((el) =>
    Math.abs(document.documentElement.scrollHeight - (el.getBoundingClientRect().bottom + window.scrollY)));
  /** How far the last line is above the end of the screen, or above the Generate bar. */
  const roomBelow = async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastLine = (await footer.getByRole('link').boundingBox())!; // the foot is always shown
    const bar = await u.generate.locator('xpath=ancestor::*[contains(@class, "generate-bar")]').boundingBox(); // none while hidden
    return (bar?.y ?? phone.height) - (lastLine.y + lastLine.height);
  };

  for (const step of STEP_NAMES) {
    await openSection(page, STEPS[step][0]);
    await u.sectionToggle(STEPS[step][0]).click(); // now all of them are closed
    await expect.poll(pastFoot, { message: `every section of ${step} closed` }).toBeLessThanOrEqual(1);
    const closedLength = await pageLength();
    for (const name of STEPS[step]) {
      const toggle = u.sectionToggle(name);
      const sectionHeight = async () => (await u.section(name).boundingBox())!.height; // a closed section still shows its toggle
      const closedHeight = await sectionHeight();
      await toggle.click();
      await expect(sectionContent[name](page)).toBeVisible();
      if (name === 'Colour') await chooseOwnColours(page); // the most it ever shows
      await expect.poll(pastFoot, { message: `${name} open` }).toBeLessThanOrEqual(1);
      const shown = (await sectionHeight()) - closedHeight;
      expect(shown, `${name} shows something`).toBeGreaterThan(0);
      if (name !== 'Your maze') { // which also makes room for the bar
        expect(Math.abs((await pageLength()) - closedLength - shown), `${name} adds what it shows`).toBeLessThanOrEqual(1);
      }
      const room = await roomBelow();
      expect(room, `the last line is not covered with ${name} open`).toBeGreaterThanOrEqual(0);
      expect(room, `there is no room left over with ${name} open`).toBeLessThanOrEqual(40);
      await toggle.click();
      await expect(sectionContent[name](page)).toBeHidden();
      await expect.poll(pageLength, { message: `${name} closed again` }).toBe(closedLength);
    }
  }
});

test('resizing leaves what is open as it is', async ({ page }) => {
  await open(page, DESKTOP);
  await makeMaze(page, 70);
  await openSection(page, 'Base');
  const u = makerPage(page);
  const chosen = u.base(/^Hidden floor/);
  await chosen.focus();
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    for (const name of STEP_NAMES) await expect(u.stepToggle(name)).toHaveAttribute('aria-expanded', String(name === '2 Customise'));
    for (const name of STEPS['2 Customise']) await expect(u.sectionToggle(name)).toHaveAttribute('aria-expanded', String(name === 'Base'));
    await expect(chosen).toBeFocused();
  }
});

for (const mode of MODE_NAMES) {
  test(`the page follows light and dark (${mode})`, async ({ page }) => {
    await open(page);
    await useMode(page, mode);
    expect(await bgColour(makerPage(page).step('1 Maze')), 'step card').toBe(rgb(MODES[mode].surface));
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
      if (el.matches('input[type="text"], textarea') && field.value) check(el, field.value);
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
    await openSection(page, 'Your gift box');
    await makerPage(page).everything.click();
    await expect(makerPage(page).section('Your gift box').getByText(/didn't load/)).toBeVisible();
  },
  'name refused': async (page) => {
    await makeMaze(page, 70);
    await refuseName(page);
  },
  'files waiting for a name': async (page) => {
    await makeMaze(page, 70);
    await refuseName(page);
    await openSection(page, 'Your gift box');
    await expect(makerPage(page).everything).toHaveAttribute('aria-disabled', 'true');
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

  test(`all text meets AA contrast (${mode}, phone, every section)`, async ({ page }) => {
    await open(page, PHONE);
    await useMode(page, mode);
    await makeMaze(page, 70);
    await inEachSection(page, async (name) => {
      expect(await lowContrast(page), name).toEqual([]);
    });
  });

  for (const [where, viewport] of Object.entries(VIEWPORTS)) {
    test(`every control is reachable by Tab with a visible focus ring (${mode}, ${where})`, async ({ page }) => {
      await open(page, viewport);
      await makeMaze(page, 70); // more controls show once there is a drawer
      await useMode(page, mode);
      await inEachSection(page, async (name) => {
        if (name === 'Your gift box' && where === 'desktop') await showPresent(page); // it loads once it is on screen
        await expect(page.getByRole('slider')).toHaveCount(name === 'Your gift box' && where === 'desktop' ? 1 : 0);
        const expected = await page.evaluate(() => {
          const names: string[] = [];
          document.querySelectorAll<HTMLElement>('[data-tab-probe]').forEach((el) => delete el.dataset.tabProbe); // from the section before
          // Label, value and checked are read where the control has them.
          const controls = document.querySelectorAll<HTMLInputElement>('a[href], button, input, textarea');
          let n = 0;
          // A checkbox or radio drawn by its label (input at opacity 0) counts as shown when its label is.
          const shown = (el: HTMLInputElement) =>
            window.__wc.visible(el) ||
            (el.matches('[type="checkbox"], [type="radio"]') && getComputedStyle(el).opacity === '0' &&
              !!el.labels?.[0] && window.__wc.visible(el.labels[0]));
          for (const el of controls) {
            if (!shown(el) && !(el.matches('[type="radio"]') && el.checked && el.checkVisibility())) continue;
            if (el.matches('[type="radio"]') && !el.checked) continue;
            el.dataset.tabProbe = String(n++);
            names.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.labels?.[0]?.textContent || el.value || '').trim().slice(0, 30)}"`);
          }
          return names;
        });
        expect(expected.length).toBeGreaterThan(3);
        expect(expected.filter((control) => /^input "(Their favourite|Box|Ribbon and bow) colour"$/.test(control)), 'the three colours').toHaveLength(name === 'Colour' ? 3 : 0);
        if (name === 'Gift tag') expect(expected.filter((control) => control.startsWith('textarea')), 'the name').toHaveLength(1);
        if (name === 'Your gift box') expect(expected, 'the printer').toContain('input "Your printer (optional)"');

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
        expect(missed, `controls Tab never reached in ${name}`).toEqual([]);
        expect(failures, name).toEqual([]);
      });
    });
  }

  for (const [choice, section, picker] of [
    ['occasion', 'Colour', 'occasions'], ['base', 'Base', 'bases'], ['bow', 'Bow', 'bows'], ['gift tag', 'Gift tag', 'tags'],
  ] as const) test(`the chosen ${choice} is shown by more than colour (${mode})`, async ({ page }) => {
    await open(page);
    await useMode(page, mode);
    await makeMaze(page, 70);
    await openSection(page, section);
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
  await generateSeed(page, 2);
  await expect(makerPage(page).seedUsed).toHaveText('2');
  await inEachSection(page, async () => {});

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});
