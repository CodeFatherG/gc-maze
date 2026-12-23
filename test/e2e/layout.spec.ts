// The Maker sees the gift box page in four clear steps, readable and usable on a phone and a desktop,
// in light and dark.
import { test, expect, type Locator, type Page, type ViewportSize } from '@playwright/test';
import { blockWorkers } from '../support/worker-failures.ts';

const DESKTOP = { width: 1280, height: 720 };
const PHONE = { width: 390, height: 844 };
const VIEWPORTS = { desktop: DESKTOP, phone: PHONE };

const STEPS = ['1 Your maze', '2 Check your maze', '3 Box & bow', '4 Download your gift box'];
const SECTIONS = ['Base', 'Fixed parts', 'Bow', 'Print notes'];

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
const generateButton = (page: Page) => page.getByRole('button', { name: 'Generate maze' });
const toggle = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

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

async function generate(page: Page, seed: number | string) {
  await page.getByLabel('Seed', { exact: true }).fill(String(seed));
  await generateButton(page).click();
  await expect(generateButton(page)).toBeEnabled();
}

/** Ask for far more moves than any maze has, so the page refuses. */
async function askTooMuch(page: Page) {
  await page.getByRole('textbox', { name: 'Moves', exact: true }).fill('80');
  await page.getByRole('textbox', { name: 'Push-backs', exact: true }).fill('5');
  await generateButton(page).click();
  await expect(generateButton(page)).toBeEnabled();
}

/** Type a seed and take it away again, so neither a difficulty nor a seed is chosen, then press Generate. */
async function chooseNothing(page: Page) {
  await page.getByLabel('Seed', { exact: true }).fill('70');
  await generate(page, '');
}

/** Open the 3D view of the drawer just made. */
async function openDrawerView(page: Page) {
  await page.getByRole('button', { name: 'View drawer in 3D' }).click();
  await expect(page.getByRole('img', { name: /^3D view of the drawer/ })).toBeVisible();
}

async function openAllSections(page: Page) {
  for (const name of SECTIONS) {
    const t = toggle(page, name);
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
    const nav = page.getByRole('navigation', { name: 'Steps' });
    const links = nav.getByRole('link');
    await expect(links).toHaveCount(4);
    const navBox = await nav.boundingBox();
    const h1Box = await page.getByRole('heading', { level: 1 }).boundingBox();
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
        const bar = (await generateButton(page).boundingBox())!; // the phone bar is always shown
        expect(box.y + box.height, `${STEPS[i]} heading above the Generate bar`).toBeLessThanOrEqual(bar.y);
      }
    }
  });
}

test('the page is called Gift Card Slide & Seek', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Gift Card Slide & Seek');
  await expect(page.getByRole('banner')).toContainText('Gift Card Slide & Seek');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hide a gift card behind a maze');
});

test('each step holds what works today', async ({ page }) => {
  await open(page);
  const maze = step(page, 0);
  await expect(maze.getByLabel('Seed', { exact: true })).toBeVisible();
  await expect(maze.getByRole('group', { name: 'Difficulty' })).toBeVisible();
  await expect(maze.getByRole('textbox', { name: 'Moves', exact: true })).toBeVisible();
  await expect(maze.getByRole('textbox', { name: 'Push-backs', exact: true })).toBeVisible();
  await expect(maze.getByRole('group', { name: 'Seed label' })).toHaveCount(0);
  await expect(maze.getByRole('button', { name: 'Generate maze' })).toBeVisible();

  const check = step(page, 1);
  await expect(check.locator('[role="status"]')).toHaveCount(1);
  await expect(check.locator('[role="alert"]')).toHaveCount(1);
  await expect(check.getByTestId('result')).toHaveCount(1);
  await expect(check.getByRole('group', { name: 'Seed label' }), 'there before any maze is made').toBeVisible();

  const box = step(page, 2);
  await expect(box.getByRole('group', { name: 'Choose a base' })).toBeVisible();
  await expect(box.getByRole('region', { name: 'Fixed parts' })).toBeVisible();
  await expect(box.getByRole('group', { name: 'Choose a bow' })).toBeVisible();
  await expect(box.getByRole('region', { name: 'Print notes' })).toBeVisible();

  const everything = step(page, 3).getByRole('button', { name: 'Download everything (.zip)' });
  await expect(step(page, 3).locator('a, button, input, select, textarea')).toHaveCount(1);
  await expect(everything).toBeVisible();
  await expect(everything).toBeDisabled();

  await generate(page, 70);
  await expect(everything).toBeEnabled();
  await expect(page.getByRole('button', { name: /everything/i }), 'offered in one place only').toHaveCount(1);
  for (const name of ['Download drawer only (.stl)', 'Download solution sheet (.png)', 'Print solution sheet']) {
    await expect(check.getByRole('button', { name })).toBeEnabled();
  }
  await expect(check).toContainText("They're also in the full download in step 4.");
});

test('the only controls are the ones that work (desktop)', async ({ page }) => {
  await open(page, DESKTOP);
  expect(await page.getByRole('button').allInnerTexts()).toEqual(
    ['Easy', 'Normal', 'Hard', 'Close to', 'At least', 'Generate maze', 'Binary dots', 'Hex', 'Decimal', 'Download everything (.zip)'],
  );
  await expect(page.getByRole('link')).toHaveCount(9);
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('link')).toHaveCount(4);
  await expect(page.getByRole('region', { name: 'Fixed parts' }).getByRole('link')).toHaveCount(4);
  await expect(page.getByTestId('bow-files').getByRole('link')).toHaveCount(1);
  await expect(page.getByRole('textbox')).toHaveCount(3);
  for (const name of ['Moves', 'Push-backs', 'Seed']) await expect(page.getByRole('textbox', { name, exact: true })).toHaveCount(1);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Choose a base' }).getByRole('radio')).toHaveCount(3);
  await expect(page.getByRole('group', { name: 'Choose a bow' }).getByRole('radio')).toHaveCount(10);
  await expect(page.getByRole('radio')).toHaveCount(13);
});

test('the only controls are the ones that work (phone)', async ({ page }) => {
  await open(page, PHONE);
  expect((await page.getByRole('button').allInnerTexts()).map((t) => t.trim()).sort()).toEqual(
    ['At least', 'Base', 'Binary dots', 'Bow', 'Close to', 'Decimal', 'Download everything (.zip)', 'Easy', 'Fixed parts', 'Generate maze', 'Hard', 'Hex', 'Normal', 'Print notes'],
  );
  await expect(page.getByRole('link')).toHaveCount(4);
  await expect(page.getByRole('navigation', { name: 'Steps' }).getByRole('link')).toHaveCount(4);
  await expect(page.getByRole('textbox')).toHaveCount(3);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
});

test('step 2 says to press Generate maze before a run', async ({ page }) => {
  await open(page);
  await expect(step(page, 1).getByText(/press generate maze/i)).toBeVisible();
});

const bgColour = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor);

test('messages are styled by what they mean (light)', async ({ page }) => {
  await open(page);
  await useMode(page, 'light');
  const alert = page.getByRole('alert');
  const notice = rgb(MODES.light.notice);
  const problem = rgb(MODES.light.problem);

  await generate(page, 'abc');
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'invalid seed').toBe(notice);
  await chooseNothing(page);
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'nothing chosen').toBe(notice);

  await askTooMuch(page);
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'no seed found').toBe(problem);

  await blockWorkers(page);
  await page.goto('/');
  await useMode(page, 'light');
  await generate(page, 70);
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'failed run').toBe(problem);
});

test('messages are styled by what they mean (dark)', async ({ page }) => {
  await open(page);
  await useMode(page, 'dark');
  const alert = page.getByRole('alert');
  await generate(page, 'abc');
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'invalid seed').toBe(rgb(MODES.dark.notice));
  await askTooMuch(page);
  await expect(alert).toBeVisible();
  expect(await bgColour(alert), 'no seed found').toBe(rgb(MODES.dark.problem));
});

test('no sideways scrolling on a phone', async ({ page }) => {
  await open(page, PHONE);
  expect(await noSidewaysScroll(page), 'before a run').toBe(true);
  await generate(page, 70);
  await expect(page.getByTestId('seed-used')).toHaveText('70');
  expect(await noSidewaysScroll(page), 'after a run').toBe(true);
  await openDrawerView(page);
  expect(await noSidewaysScroll(page), 'with the 3D view open').toBe(true);
  await openAllSections(page);
  expect(await noSidewaysScroll(page), 'with every section open').toBe(true);
});

test('every control is at least 44 by 44 on a phone', async ({ page }) => {
  await open(page, PHONE);
  await openAllSections(page);
  await generate(page, 70);
  await expect(page.getByTestId('seed-used')).toHaveText('70');
  await openDrawerView(page);
  const small = await page.evaluate(() => {
    const out: string[] = [];
    // Inputs, buttons and links: label and value are read where the control has them.
    const controls = document.querySelectorAll<HTMLInputElement>(
      'button, a[href], input[type="text"], input:not([type]), input[type="checkbox"], input[type="radio"]',
    );
    for (const el of controls) {
      const target = el.matches('[type="checkbox"], [type="radio"]') ? el.labels?.[0] ?? el : el;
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
  const button = generateButton(page);

  await page.getByLabel('Seed', { exact: true }).fill('123');
  await expect(page.getByText('Seed 123', { exact: true })).toBeVisible();
  await page.getByLabel('Seed', { exact: true }).fill('70');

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
  await expect(page.getByTestId('seed-used')).toHaveText('70');
});

test('a phone can generate, download a part and pick a bow by keyboard', async ({ page }) => {
  await open(page, PHONE);
  await generate(page, 70);
  await expect(page.getByTestId('seed-used')).toHaveText('70');

  await toggle(page, 'Fixed parts').click();
  const boxTop = page.getByRole('region', { name: 'Fixed parts' }).getByRole('link', { name: 'Box top', exact: true });
  const [dl] = await Promise.all([page.waitForEvent('download'), boxTop.click()]);
  expect(dl.suggestedFilename()).toBe('1_Box_top.stl');

  await toggle(page, 'Bow').click();
  const picker = page.getByRole('group', { name: 'Choose a bow' });
  const a = picker.getByRole('radio', { name: /^A rosette/ });
  await a.focus();
  await page.keyboard.press('ArrowRight');
  const b = picker.getByRole('radio', { name: /^B classic/ });
  await expect(b).toBeChecked();
  await expect(b).toBeFocused();
  await expect(page.getByTestId('bow-files').locator('a[href$="6_Bow_B_classic.stl"]')).toBeVisible();
});

const sectionContent: Record<string, (page: Page) => Locator> = {
  Base: (page) => page.getByRole('group', { name: 'Choose a base' }),
  'Fixed parts': (page) => page.getByRole('region', { name: 'Fixed parts' }).getByRole('link', { name: 'Box top', exact: true }),
  Bow: (page) => page.getByRole('group', { name: 'Choose a bow' }),
  'Print notes': (page) => page.getByRole('list', { name: 'Assembly order' }),
};

test('Box & bow sections are accordions on a phone', async ({ page }) => {
  await open(page, PHONE);
  for (const name of SECTIONS) {
    const t = toggle(page, name);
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
  await expect(page.getByRole('region', { name: 'Fixed parts' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Print notes' })).toBeVisible();
});

test('Box & bow sections are always open on desktop', async ({ page }) => {
  await open(page, DESKTOP);
  const box = step(page, 2);
  for (const name of SECTIONS) {
    await expect(box.getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
    await expect(sectionContent[name](page)).toBeVisible();
    await expect(toggle(page, name)).toHaveCount(0);
  }
});

test('resizing switches between accordions and open sections', async ({ page }) => {
  await open(page, DESKTOP);
  for (const name of SECTIONS) await expect(toggle(page, name)).toHaveCount(0);
  await page.setViewportSize(PHONE);
  for (const name of SECTIONS) {
    await expect(toggle(page, name)).toHaveAttribute('aria-expanded', 'false');
    await expect(sectionContent[name](page)).toBeHidden();
  }
  await page.setViewportSize(DESKTOP);
  for (const name of SECTIONS) {
    await expect(toggle(page, name)).toHaveCount(0);
    await expect(sectionContent[name](page)).toBeVisible();
  }
});

for (const mode of MODE_NAMES) {
  test(`the page follows light and dark (${mode})`, async ({ page }) => {
    await open(page);
    await useMode(page, mode);
    expect(await bgColour(step(page, 0)), 'step card').toBe(rgb(MODES[mode].surface));
    expect(
      await page.getByRole('heading', { level: 1 }).evaluate((el) => getComputedStyle(el).color),
      'headline text',
    ).toBe(rgb(MODES[mode].text));
    expect(await bgColour(generateButton(page)), 'Generate maze').toBe(rgb(MODES[mode].primary));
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
    await generate(page, 70);
    await expect(page.getByTestId('seed-note')).toBeVisible();
  },
  'unusable link': async (page) => {
    await page.goto('/?seed=abc');
    await page.evaluate(installHelpers); // a new page load
    await expect(page.getByRole('alert')).toBeVisible();
  },
  refused: async (page) => {
    await generate(page, 'abc');
    await expect(page.getByRole('alert')).toBeVisible();
  },
  'part not loaded': async (page) => {
    await page.route('**/6_Bow_A_rosette.stl', (route) => route.abort());
    await generate(page, 70);
    await page.getByRole('button', { name: 'Download everything (.zip)' }).click();
    await expect(step(page, 3).getByText(/didn't load/)).toBeVisible();
  },
  'none found': async (page) => {
    await askTooMuch(page);
    await expect(page.getByRole('alert')).toBeVisible();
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
    expect(await lowContrast(page)).toEqual([]);
  });

  for (const [where, viewport] of Object.entries(VIEWPORTS)) {
    test(`every control is reachable by Tab with a visible focus ring (${mode}, ${where})`, async ({ page }) => {
      await open(page, viewport);
      await useMode(page, mode);
      if (where === 'phone') await openAllSections(page);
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

      const seen = new Set<string>();
      const failures: string[] = [];
      for (let i = 0; i < 200; i++) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement as HTMLInputElement | null; // label and value read where it has them
          if (!el || el === document.body) return null;
          const { parse, ratio, bgOf, visible } = window.__wc;
          const candidates = [el, el.closest('label')].filter((c): c is HTMLInputElement | HTMLLabelElement => c !== null);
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

  for (const choice of ['base', 'bow']) test(`the chosen ${choice} is shown by more than colour (${mode})`, async ({ page }) => {
    await open(page);
    await useMode(page, mode);
    const chosen = page.getByRole('group', { name: `Choose a ${choice}` }).getByRole('radio', { checked: true });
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
      const card = el.closest('label')!; // every base and bow radio has its card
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
    const found = await page.getByLabel('Seed', { exact: true }).evaluate((el) => {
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
  await generate(page, 2);
  await expect(page.getByTestId('seed-used')).toHaveText('2');

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});
