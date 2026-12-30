// The Maker downloads the fixed parts, picks a base and a bow and reads the print notes.
import { test, expect, type Page } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { makerPage } from '../support/maker-page.ts';
import { picturePixels } from '../support/pixels.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';

const FIXED_PARTS = [
  { link: 'Box top', file: '1_Box_top.stl' },
  { link: 'Box base', file: '2_Box_base.stl' },
  { link: 'Ribbon', file: '4_Ribbon_print_upside_down.stl' },
  { link: 'Twist pin', file: '5_Twist_pin_print_lying_flat.stl' },
  { link: 'Disc', file: '5_Disc_print_flat.stl' },
];

const BASES = [
  { name: /^Hidden floor/, file: '2_Box_base.stl' },
  { name: /^Small window/, file: '2_Box_base_cutout_peek.stl' },
  { name: /^Open floor/, file: '2_Box_base_cutout_open.stl' },
];

const BOWS = [
  {
    name: /^Rosette/, files: ['6_Bow_rosette.stl'], colour: /colour: red/i,
    label: 'Rosette', links: ['Rosette bow, red'],
  },
  {
    name: /^Classic/, files: ['6_Bow_classic.stl'], colour: /colour: red/i,
    label: 'Classic', links: ['Classic bow, red'],
  },
  {
    name: /^Pom-pom/, files: ['6_Bow_pompom.stl'], colour: /colour: red/i,
    label: 'Pom-pom', links: ['Pom-pom bow, red'],
  },
  {
    name: /^Flat/, files: ['6_Bow_flat.stl'], colour: /colour: red/i,
    label: 'Flat', links: ['Flat bow, red'],
  },
  {
    name: /^Curling ribbon/, files: ['6_Bow_curling_ribbon.stl'], colour: /colour: red/i,
    label: 'Curling ribbon', links: ['Curling ribbon bow, red'],
  },
  {
    name: /^Star/, files: ['6_Bow_star.stl'], colour: /colour: red/i,
    label: 'Star', links: ['Star bow, red'],
  },
  {
    name: /^Big floppy/, files: ['6_Bow_big_floppy.stl'], colour: /colour: red/i,
    label: 'Big floppy', links: ['Big floppy bow, red'],
  },
  {
    name: /^Twisted loops/, files: ['6_Bow_twisted_loops.stl'], colour: /colour: red/i,
    label: 'Twisted loops', links: ['Twisted loops bow, red'],
  },
  {
    name: /^Snowflake.*best in white/i, files: ['6_Bow_snowflake.stl'], colour: /colour: white/i,
    label: 'Snowflake (best in white)', links: ['Snowflake bow, white'],
  },
  {
    name: /^Holly/,
    files: ['6_Bow_holly_leaves.stl', '6_Bow_holly_berry_cap.stl'],
    colour: /green leaves and a red berry cap/i,
    label: 'Holly', links: ['Holly leaves, green', 'Holly berry cap, red'],
  },
];

const label = (name: RegExp) => name.source.replace(/^\^/, '').replace(/\.\*.*$/, '');
const bowLinks = (page: Page) => page.locator('a[href*="6_Bow_"]');

/** The file names every bow link on the page points at. */
async function offeredBowFiles(page: Page) {
  const hrefs = await bowLinks(page).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  return hrefs.map((h) => String(h).split('/').pop()).sort();
}

async function chooseBow(page: Page, name: RegExp) {
  await makerPage(page).bow(name).check();
  await expect(makerPage(page).bow(name)).toBeChecked();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('the five fixed parts are offered without generating a maze', async ({ page }) => {
  const u = makerPage(page);
  await expect(u.fixedParts).toBeVisible();
  for (const { link } of FIXED_PARTS) {
    const a = u.part(link);
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute('download');
    const item = u.fixedParts.getByRole('listitem').filter({ has: page.getByRole('link', { name: link, exact: true }) });
    await expect(item).toHaveCount(1);
    // The item says what the part is, beyond the link's own name.
    const text = (await item.innerText()).replace(link, '').trim();
    expect(text.length, `${link} has a line on what it is`).toBeGreaterThan(10);
  }
  await expect(u.fixedParts.getByRole('link')).toHaveCount(FIXED_PARTS.length);
  await expect(u.result).toBeHidden();
});

for (const { link, file } of FIXED_PARTS) {
  test(`each fixed part downloads unchanged: ${file}`, async ({ page }) => {
    const got = await download(page, makerPage(page).part(link));
    expect(got.name).toBe(file);
    expect(sha256(got.bytes)).toBe(SUPPLIED[file]);
  });
}

for (const { name, file } of BASES) {
  test(`choosing ${label(name)} offers only that base, unchanged, and leaves the other parts alone`, async ({ page }) => {
    // Start from a different base so the change is observable for the hidden floor too.
    await makerPage(page).base(name.source.startsWith('^Open') ? /^Small window/ : /^Open floor/).check();
    await makerPage(page).base(name).check();
    const links = makerPage(page).fixedParts.getByRole('link');
    const offered = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')?.split('/').pop()));
    expect(offered).toEqual(FIXED_PARTS.map((part) => (part.link === 'Box base' ? file : part.file)));
    const item = makerPage(page).fixedParts.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Box base', exact: true }) });
    await expect(item, 'the list says which base it is').toContainText(label(name));
    const got = await download(page, item.getByRole('link'));
    expect(got.name).toBe(file);
    expect(sha256(got.bytes)).toBe(SUPPLIED[file]);
  });
}

test('the bow picker shows ten bows, each with a thumbnail', async ({ page }) => {
  const radios = makerPage(page).bows.getByRole('radio');
  await expect(radios).toHaveCount(10);
  for (const [i, { name }] of BOWS.entries()) {
    await expect(radios.nth(i)).toHaveAccessibleName(name);
    const img = makerPage(page).bows.locator('label', { has: page.getByRole('radio', { name }) }).locator('img');
    await expect(img).toHaveCount(1);
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0)), { message: `thumbnail ${i}` })
      .toBeGreaterThan(0);
  }
});

test('Rosette is chosen when the page opens', async ({ page }) => {
  await expect(makerPage(page).bow(/^Rosette/)).toBeChecked();
  await expect(bowLinks(page)).toHaveCount(1);
  expect(await offeredBowFiles(page)).toEqual(['6_Bow_rosette.stl']);
});

for (const { name, files, colour, label: bowLabel, links } of BOWS) {
  test(`choosing ${label(name)} offers only its files and says its name and colour`, async ({ page }) => {
    // Start from a different bow so the change is observable for Rosette too.
    await chooseBow(page, name.source.startsWith('^Rosette') ? /^Classic/ : /^Rosette/);
    await chooseBow(page, name);
    await expect(bowLinks(page)).toHaveCount(files.length);
    expect(await offeredBowFiles(page)).toEqual([...files].sort());
    for (const file of files) {
      await expect(makerPage(page).bowFiles.locator(`a[href$="${file}"]`)).toHaveAttribute('download');
    }
    await expect(makerPage(page).bowFiles).toContainText(`Your bow: ${bowLabel}.`);
    await expect(makerPage(page).bowFiles).toContainText(colour);
    await expect(makerPage(page).bowFiles.getByRole('link')).toHaveText(links);
    const announcement = page.getByRole('region', { name: 'Bow', exact: true }).locator('[aria-live="polite"]');
    await expect(announcement).toHaveText(new RegExp(`^${bowLabel.replace(/[()]/g, '\\$&')} chosen\\. Colour: `));
  });
}

test('holly offers green leaves and a red berry cap', async ({ page }) => {
  await chooseBow(page, /^Holly/);
  const leaves = makerPage(page).bowFiles.locator('a[href$="6_Bow_holly_leaves.stl"]');
  const cap = makerPage(page).bowFiles.locator('a[href$="6_Bow_holly_berry_cap.stl"]');
  await expect(leaves).toBeVisible();
  await expect(cap).toBeVisible();
  await expect(leaves).toContainText(/green/i);
  await expect(leaves).toContainText(/leaves/i);
  await expect(cap).toContainText(/red/i);
  await expect(cap).toContainText(/berry cap/i);
});

for (const { name, files } of BOWS) {
  for (const file of files) {
    test(`each bow file downloads unchanged: ${file}`, async ({ page }) => {
      await chooseBow(page, name);
      const got = await download(page, makerPage(page).bowFiles.locator(`a[href$="${file}"]`));
      expect(got.name).toBe(file);
      expect(sha256(got.bytes)).toBe(SUPPLIED[file]);
    });
  }
}

test('no bow asks for a brim', async ({ page }) => {
  for (const { name } of BOWS) {
    await chooseBow(page, name);
    await expect(makerPage(page).bowFiles).not.toContainText(/brim|delicate/i);
  }
});

test("holly's picture shows the berries on the middle of the leaves", async ({ page }) => {
  const img = makerPage(page).bows.locator('label', { has: page.getByRole('radio', { name: /^Holly/ }) }).locator('img');
  const picture = await picturePixels(img);
  expect([picture.width, picture.height]).toEqual([240, 184]);
  let [x, y, n] = [0, 0, 0];
  for (let py = 0; py < picture.height; py++) {
    for (let px = 0; px < picture.width; px++) {
      const [red, green] = picture.at(px, py);
      if (red <= 80 || red <= 2 * green) continue; // only the berry cap is red
      x += px;
      y += py;
      n++;
    }
  }
  const centre = { x: x / n, y: y / n };
  // Where the three leaves meet in the picture, as the cap covers it.
  expect(Math.abs(centre.x - 142), `berries at x ${centre.x}`).toBeLessThanOrEqual(6);
  expect(Math.abs(centre.y - 77), `berries at y ${centre.y}`).toBeLessThanOrEqual(6);
});

test('the print notes cover printer, settings, colours and assembly order', async ({ page }) => {
  const { printNotes: notes, assemblyOrder } = makerPage(page);
  for (const phrase of [
    /bed of at least 120 × 120 mm, such as the A1 mini/i,
    /0\.4 mm nozzle/i,
    /PLA/,
    /your slicer's own 0\.20 mm preset for your printer, with 10% gyroid infill and Arachne walls/i,
    /avoid crossing walls turned on/i,
    /no supports/i,
    /no brim, apart from small brim ears on the corners of the box top, box base and drawer/i,
    /the separate files have none, so add your own if a corner lifts: in Bambu Studio or OrcaSlicer, use the Brim Ears tool/i,
    /no skirt/i,
    /100% size/i,
    /no AMS/i,
    /orientation it loads in/i,
    /green for the box top, box base and drawer/i,
    /drawer prints with its maze grooves down, and every bow with its hub on the bed/i,
    /red for the ribbon, disc and bow/i,
    /any bow fits/i,
    /older twist pin, 14 mm long, leave the disc out, or print the new pin too/i,
    /to add a gift tag later, pull the bow off, swap the disc for the tag and push the bow back on\. a box with the older twist pin needs the new pin first/i,
    /for a new maze in the same box, make one of the same kind \(sparse or dense\) from another seed and print only its drawer/i,
    /sparse and dense drawers and bases can't be mixed: print the base that came with the drawer/i,
    /the three bases differ only in the window in the floor/i,
    /a drawer in a contrasting colour makes the grooves easier to read from below/i,
  ]) {
    await expect(notes).toContainText(phrase);
  }
  const steps = assemblyOrder.getByRole('listitem');
  await expect(steps).toHaveCount(6);
  await expect(steps.nth(0)).toContainText(/snap any brim ears off the outer corners, then press the top straight down onto the base until all four joints click/i);
  await expect(steps.nth(1)).toContainText(/twist pin.*flat sides facing left and right.*90° clockwise until it stops/i);
  await expect(steps.nth(2)).toContainText(/lower the ribbon straight down over the pin.*sits flat/i);
  await expect(steps.nth(3)).toContainText(/lower the disc over the pin.*lies flat on the ribbon/i);
  await expect(steps.nth(4)).toContainText(/push the bow straight down onto the pin.*until it clicks.*holly.*berry cap/i);
  await expect(steps.nth(5)).toContainText(/card's front end.*under the drawer's two front ears.*press its back end down until it clicks.*solution sheet.*to close/i);
  await expect(page.locator('body')).not.toContainText(/glu(e|ing)/i);
});

test('the bow picker works from the keyboard', async ({ page }) => {
  const a = makerPage(page).bow(/^Rosette/);
  await a.focus();
  await expect(a).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const b = makerPage(page).bow(/^Classic/);
  await expect(b).toBeChecked();
  await expect(b).toBeFocused();
  expect(await offeredBowFiles(page)).toEqual(['6_Bow_classic.stl']);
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

  for (const { name } of BASES) await makerPage(page).base(name).check();
  for (const { name } of BOWS) await chooseBow(page, name);
  await download(page, makerPage(page).part('Box top'));
  await download(page, makerPage(page).bowFiles.locator('a[href$="6_Bow_holly_berry_cap.stl"]'));

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(cspErrors).toEqual([]);
});
