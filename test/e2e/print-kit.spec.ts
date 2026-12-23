// The Maker downloads the fixed parts, picks a base and a bow and reads the print notes.
import { test, expect, type Locator, type Page } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';

const SUPPLIED: Record<string, string> = JSON.parse(
  fs.readFileSync(new URL('../fixtures/fixed-parts.sha256.json', import.meta.url), 'utf8'),
);

const FIXED_PARTS = [
  { link: 'Box top', file: '1_Box_top_glue_on.stl' },
  { link: 'Box base', file: '2_Box_base.stl' },
  { link: 'Ribbon cross', file: '4_Ribbon_top_cross.stl' },
  { link: 'Side ribbon', file: '5_Ribbon_side_x3.stl' },
  { link: 'Short front ribbon', file: '6_Ribbon_front_short.stl' },
];

const BASES = [
  { name: /^Hidden floor/, file: '2_Box_base.stl' },
  { name: /^Small window/, file: '2_Box_base_cutout_peek.stl' },
  { name: /^Open floor/, file: '2_Box_base_cutout_open.stl' },
];

const BOWS = [
  { name: /^A rosette/, files: ['7_Bow_A_rosette.stl'], colour: /colour: red/i },
  { name: /^B classic/, files: ['7_Bow_B_classic.stl'], colour: /colour: red/i },
  { name: /^C pom-pom/, files: ['7_Bow_C_pompom.stl'], colour: /colour: red/i },
  { name: /^D flat/, files: ['7_Bow_D_flat.stl'], colour: /colour: red/i },
  { name: /^E curling ribbon/, files: ['7_Bow_E_curling_ribbon.stl'], colour: /colour: red/i },
  { name: /^F star/, files: ['7_Bow_F_star.stl'], colour: /colour: red/i },
  { name: /^G big floppy/, files: ['7_Bow_G_big_floppy.stl'], colour: /colour: red/i },
  { name: /^H twisted loops/, files: ['7_Bow_H_twisted_loops.stl'], colour: /colour: red/i },
  { name: /^I snowflake.*best in white/i, files: ['7_Bow_I_snowflake.stl'], colour: /colour: white/i },
  {
    name: /^J holly/,
    files: ['7_Bow_J_holly_leaves_green.stl', '7_Bow_J_holly_berries_red.stl'],
    colour: /green leaves and red berries/i,
  },
];

const label = (name: RegExp) => name.source.replace(/^\^/, '').replace(/\.\*.*$/, '');
const sha256 = (buf: Buffer) => crypto.createHash('sha256').update(buf).digest('hex');
const fixedParts = (page: Page) => page.getByRole('region', { name: 'Fixed parts' });
const picker = (page: Page) => page.getByRole('group', { name: 'Choose a bow' });
const bowRadio = (page: Page, name: RegExp) => picker(page).getByRole('radio', { name });
const baseRadio = (page: Page, name: RegExp) => page.getByRole('group', { name: 'Choose a base' }).getByRole('radio', { name });
const bowFiles = (page: Page) => page.getByTestId('bow-files');
const bowNotes = (page: Page) => page.getByTestId('bow-notes');
const bowLinks = (page: Page) => page.locator('a[href*="7_Bow_"]');

/** Click a link and return the downloaded file's suggested name and SHA-256. */
async function download(page: Page, link: Locator) {
  const [dl] = await Promise.all([page.waitForEvent('download'), link.click()]);
  return { name: dl.suggestedFilename(), digest: sha256(fs.readFileSync(await dl.path())) };
}

/** The file names every bow link on the page points at. */
async function offeredBowFiles(page: Page) {
  const hrefs = await bowLinks(page).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  return hrefs.map((h) => String(h).split('/').pop()).sort();
}

async function chooseBow(page: Page, name: RegExp) {
  await bowRadio(page, name).check();
  await expect(bowRadio(page, name)).toBeChecked();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('the five fixed parts are offered without generating a maze', async ({ page }) => {
  const region = fixedParts(page);
  await expect(region).toBeVisible();
  for (const { link } of FIXED_PARTS) {
    const a = region.getByRole('link', { name: link, exact: true });
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute('download');
    const item = region.getByRole('listitem').filter({ has: page.getByRole('link', { name: link, exact: true }) });
    await expect(item).toHaveCount(1);
    // The item says what the part is, beyond the link's own name.
    const text = (await item.innerText()).replace(link, '').trim();
    expect(text.length, `${link} has a line on what it is`).toBeGreaterThan(10);
  }
  const side = region.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Side ribbon', exact: true }) });
  await expect(side).toContainText(/print 3 copies/i);
  await expect(page.getByTestId('result')).toBeHidden();
});

for (const { link, file } of FIXED_PARTS) {
  test(`each fixed part downloads unchanged: ${file}`, async ({ page }) => {
    const got = await download(page, fixedParts(page).getByRole('link', { name: link, exact: true }));
    expect(got.name).toBe(file);
    expect(got.digest).toBe(SUPPLIED[file]);
  });
}

for (const { name, file } of BASES) {
  test(`choosing ${label(name)} offers only that base, unchanged, and leaves the other parts alone`, async ({ page }) => {
    // Start from a different base so the change is observable for the hidden floor too.
    await baseRadio(page, name.source.startsWith('^Open') ? /^Small window/ : /^Open floor/).check();
    await baseRadio(page, name).check();
    const links = fixedParts(page).getByRole('link');
    const offered = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')?.split('/').pop()));
    expect(offered).toEqual(FIXED_PARTS.map((part) => (part.link === 'Box base' ? file : part.file)));
    const item = fixedParts(page).getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Box base', exact: true }) });
    await expect(item, 'the list says which base it is').toContainText(label(name));
    const got = await download(page, item.getByRole('link'));
    expect(got.name).toBe(file);
    expect(got.digest).toBe(SUPPLIED[file]);
  });
}

test('the bow picker shows ten bows, each with a thumbnail', async ({ page }) => {
  const radios = picker(page).getByRole('radio');
  await expect(radios).toHaveCount(10);
  for (const [i, { name }] of BOWS.entries()) {
    await expect(radios.nth(i)).toHaveAccessibleName(name);
    const img = picker(page).locator('label', { has: page.getByRole('radio', { name }) }).locator('img');
    await expect(img).toHaveCount(1);
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0)), { message: `thumbnail ${i}` })
      .toBeGreaterThan(0);
  }
});

test('A rosette is chosen when the page opens', async ({ page }) => {
  await expect(bowRadio(page, /^A rosette/)).toBeChecked();
  await expect(bowLinks(page)).toHaveCount(1);
  expect(await offeredBowFiles(page)).toEqual(['7_Bow_A_rosette.stl']);
});

for (const { name, files, colour } of BOWS) {
  test(`choosing ${label(name)} offers only its files and says its colour`, async ({ page }) => {
    // Start from a different bow so the change is observable for A too.
    await chooseBow(page, name.source.startsWith('^A') ? /^B classic/ : /^A rosette/);
    await chooseBow(page, name);
    await expect(bowLinks(page)).toHaveCount(files.length);
    expect(await offeredBowFiles(page)).toEqual([...files].sort());
    for (const file of files) {
      await expect(bowFiles(page).locator(`a[href$="${file}"]`)).toHaveAttribute('download');
    }
    await expect(bowFiles(page)).toContainText(colour);
  });
}

test('holly offers green leaves and red berries', async ({ page }) => {
  await chooseBow(page, /^J holly/);
  const leaves = bowFiles(page).locator('a[href$="7_Bow_J_holly_leaves_green.stl"]');
  const berries = bowFiles(page).locator('a[href$="7_Bow_J_holly_berries_red.stl"]');
  await expect(leaves).toBeVisible();
  await expect(berries).toBeVisible();
  await expect(leaves).toContainText(/green/i);
  await expect(leaves).toContainText(/leaves/i);
  await expect(berries).toContainText(/red/i);
  await expect(berries).toContainText(/berries/i);
});

for (const { name, files } of BOWS) {
  for (const file of files) {
    test(`each bow file downloads unchanged: ${file}`, async ({ page }) => {
      await chooseBow(page, name);
      const got = await download(page, bowFiles(page).locator(`a[href$="${file}"]`));
      expect(got.name).toBe(file);
      expect(got.digest).toBe(SUPPLIED[file]);
    });
  }
}

test('B classic and H twisted loops warn about the brim', async ({ page }) => {
  await chooseBow(page, /^B classic/);
  await expect(bowNotes(page)).toContainText(/5 mm brim/i);
  await expect(bowNotes(page)).not.toContainText(/no brim/i);
  await chooseBow(page, /^H twisted loops/);
  await expect(bowNotes(page)).toContainText(/5 mm brim/i);
  await expect(bowNotes(page)).toContainText(/most delicate/i);
  await expect(bowNotes(page)).not.toContainText(/no brim/i);
});

test('other bows say they need no brim, and carry no warning', async ({ page }) => {
  for (const { name } of BOWS.filter((b) => !/^\^[BH] /.test(b.name.source))) {
    await chooseBow(page, name);
    await expect(bowNotes(page)).toHaveText('No brim needed.');
    // Plain text, not the bold warning style.
    await expect(bowNotes(page).getByRole('listitem')).toHaveCSS('font-weight', '400');
    await expect(bowFiles(page)).not.toContainText(/5 mm brim/i);
    await expect(bowFiles(page)).not.toContainText(/most delicate/i);
  }
});

test('the print notes cover printer, material, colours and assembly order', async ({ page }) => {
  const notes = page.getByRole('region', { name: 'Print notes' });
  for (const phrase of [
    /180 mm bed/i,
    /0\.4 mm nozzle/i,
    /PLA/,
    /no supports/i,
    /no AMS/i,
    /orientation it loads in/i,
    /green for the box top, box base and drawer/i,
    /red for the ribbons/i,
    /for a new maze in the same box, make one from another seed and print only its drawer/i,
    /the three bases differ only in the window in the floor/i,
    /a drawer in a contrasting colour makes the grooves easier to read from below/i,
  ]) {
    await expect(notes).toContainText(phrase);
  }
  const steps = notes.getByRole('list', { name: 'Assembly order' }).getByRole('listitem');
  await expect(steps).toHaveCount(4);
  await expect(steps.nth(0)).toContainText(/test the drawer in the base before gluing/i);
  await expect(steps.nth(1)).toContainText(/glue the top/i);
  await expect(steps.nth(2)).toContainText(/glue the ribbons/i);
  await expect(steps.nth(3)).toContainText(/glue the bow/i);
});

test('the bow picker works from the keyboard', async ({ page }) => {
  const a = bowRadio(page, /^A rosette/);
  await a.focus();
  await expect(a).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const b = bowRadio(page, /^B classic/);
  await expect(b).toBeChecked();
  await expect(b).toBeFocused();
  expect(await offeredBowFiles(page)).toEqual(['7_Bow_B_classic.stl']);
});

test("picking bases and bows and downloading parts stays on the site's own origin", async ({ page, context, baseURL }) => {
  const requests: string[] = [];
  context.on('request', (req) => requests.push(req.url()));
  const cspErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) cspErrors.push(msg.text());
  });
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await page.goto('/');

  for (const { name } of BASES) await baseRadio(page, name).check();
  for (const { name } of BOWS) await chooseBow(page, name);
  await download(page, fixedParts(page).getByRole('link', { name: 'Box top', exact: true }));
  await download(page, bowFiles(page).locator('a[href$="7_Bow_J_holly_berries_red.stl"]'));

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(cspErrors).toEqual([]);
});
