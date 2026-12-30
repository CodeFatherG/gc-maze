// The Maker picks a base and a bow, downloads the box parts and the bow on their own, and reads the print notes.
import { test, expect, type Page } from '@playwright/test';
import { download } from '../support/downloads.ts';
import { makeMaze, makerPage, openSection } from '../support/maker-page.ts';
import { picturePixels } from '../support/pixels.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';

const BOX_PARTS = [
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
    label: 'Rosette', parts: [['Rosette bow', 'Red.']],
  },
  {
    name: /^Classic/, files: ['6_Bow_classic.stl'], colour: /colour: red/i,
    label: 'Classic', parts: [['Classic bow', 'Red.']],
  },
  {
    name: /^Pom-pom/, files: ['6_Bow_pompom.stl'], colour: /colour: red/i,
    label: 'Pom-pom', parts: [['Pom-pom bow', 'Red.']],
  },
  {
    name: /^Flat/, files: ['6_Bow_flat.stl'], colour: /colour: red/i,
    label: 'Flat', parts: [['Flat bow', 'Red.']],
  },
  {
    name: /^Curling ribbon/, files: ['6_Bow_curling_ribbon.stl'], colour: /colour: red/i,
    label: 'Curling ribbon', parts: [['Curling ribbon bow', 'Red.']],
  },
  {
    name: /^Star/, files: ['6_Bow_star.stl'], colour: /colour: red/i,
    label: 'Star', parts: [['Star bow', 'Red.']],
  },
  {
    name: /^Big floppy/, files: ['6_Bow_big_floppy.stl'], colour: /colour: red/i,
    label: 'Big floppy', parts: [['Big floppy bow', 'Red.']],
  },
  {
    name: /^Twisted loops/, files: ['6_Bow_twisted_loops.stl'], colour: /colour: red/i,
    label: 'Twisted loops', parts: [['Twisted loops bow', 'Red.']],
  },
  {
    name: /^Snowflake.*best in white/i, files: ['6_Bow_snowflake.stl'], colour: /colour: white/i,
    label: 'Snowflake (best in white)', parts: [['Snowflake bow', 'White.']],
  },
  {
    name: /^Holly/,
    files: ['6_Bow_holly_leaves.stl', '6_Bow_holly_berry_cap.stl'],
    colour: /green leaves and a red berry cap/i,
    label: 'Holly', parts: [['Holly leaves', 'Green.'], ['Holly berry cap', 'Red.']],
  },
];

const label = (name: RegExp) => name.source.replace(/^\^/, '').replace(/\.\*.*$/, '');
/** The names of the bow files offered in Your gift box. */
async function offeredBowFiles(page: Page) {
  await openSection(page, 'Your gift box');
  const hrefs = await makerPage(page).files.locator('a[href*="6_Bow_"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  return hrefs.map((h) => String(h).split('/').pop()).sort();
}

async function chooseBow(page: Page, name: RegExp) {
  await openSection(page, 'Bow');
  await makerPage(page).bow(name).check();
  await expect(makerPage(page).bow(name)).toBeChecked();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await makeMaze(page, 70);
});

for (const { link, file } of BOX_PARTS) {
  test(`each box part says what it is and downloads unchanged: ${file}`, async ({ page }) => {
    const u = makerPage(page);
    await openSection(page, 'Your gift box');
    await expect(u.parts('Box parts').getByRole('link')).toHaveCount(BOX_PARTS.length);
    const item = u.parts('Box parts').getByRole('listitem').filter({ has: page.getByRole('link', { name: link, exact: true }) });
    await expect(item).toHaveCount(1);
    // The item says what the part is, beyond the link's own name.
    const text = (await item.innerText()).replace(link, '').trim();
    expect(text.length, `${link} has a line on what it is`).toBeGreaterThan(10);
    await expect(u.part(link)).toHaveAttribute('download');
    const got = await download(page, u.part(link));
    expect(got.name).toBe(file);
    expect(sha256(got.bytes)).toBe(SUPPLIED[file]);
  });
}

for (const { name, file } of BASES) {
  test(`choosing ${label(name)} offers only that base, unchanged, and leaves the other parts alone`, async ({ page }) => {
    // Start from a different base so the change is observable for the hidden floor too.
    await openSection(page, 'Base');
    await makerPage(page).base(name.source.startsWith('^Open') ? /^Small window/ : /^Open floor/).check();
    await makerPage(page).base(name).check();
    await openSection(page, 'Your gift box');
    const links = makerPage(page).parts('Box parts').getByRole('link');
    const offered = await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')?.split('/').pop()));
    expect(offered).toEqual(BOX_PARTS.map((part) => (part.link === 'Box base' ? file : part.file)));
    const item = makerPage(page).parts('Box parts').getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Box base', exact: true }) });
    await expect(item, 'the list says which base it is').toContainText(label(name));
    const got = await download(page, item.getByRole('link'));
    expect(got.name).toBe(file);
    expect(sha256(got.bytes)).toBe(SUPPLIED[file]);
  });
}

test('the bow picker shows ten bows, each with a thumbnail', async ({ page }) => {
  await openSection(page, 'Bow');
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
  await openSection(page, 'Bow');
  await expect(makerPage(page).bow(/^Rosette/)).toBeChecked();
  expect(await offeredBowFiles(page)).toEqual(['6_Bow_rosette.stl']);
});

for (const { name, files, colour, label: bowLabel, parts } of BOWS) {
  test(`choosing ${label(name)} offers only its files and says its name and colour`, async ({ page }) => {
    // Start from a different bow so the change is observable for Rosette too.
    await chooseBow(page, name.source.startsWith('^Rosette') ? /^Classic/ : /^Rosette/);
    await chooseBow(page, name);
    const u = makerPage(page);
    await expect(u.yourBow).toContainText(`Your bow: ${bowLabel}.`);
    await expect(u.yourBow).toContainText(colour);
    const announcement = u.section('Bow').locator('[aria-live="polite"]');
    await expect(announcement).toHaveText(new RegExp(`^${bowLabel.replace(/[()]/g, '\\$&')} chosen\\. Colour: `));
    await expect(u.section('Bow').getByRole('link'), 'the files are in Your gift box').toHaveCount(0);

    expect(await offeredBowFiles(page)).toEqual([...files].sort());
    await expect(u.parts('Bow').getByRole('link')).toHaveText(parts.map(([part]) => part));
    for (const [i, [part, its]] of parts.entries()) {
      await expect(u.part(part)).toHaveAttribute('download');
      await expect(u.parts('Bow').getByRole('listitem').nth(i)).toContainText(its);
    }
  });
}

test('holly offers green leaves and a red berry cap', async ({ page }) => {
  await chooseBow(page, /^Holly/);
  await openSection(page, 'Your gift box');
  const items = makerPage(page).parts('Bow').getByRole('listitem');
  const leaves = items.filter({ has: page.locator('a[href$="6_Bow_holly_leaves.stl"]') });
  const cap = items.filter({ has: page.locator('a[href$="6_Bow_holly_berry_cap.stl"]') });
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
      const got = await download(page, makerPage(page).files.locator(`a[href$="${file}"]`));
      expect(got.name).toBe(file);
      expect(sha256(got.bytes)).toBe(SUPPLIED[file]);
    });
  }
}

test('no bow asks for a brim', async ({ page }) => {
  for (const { name } of BOWS) {
    await chooseBow(page, name);
    await expect(makerPage(page).section('Bow')).not.toContainText(/brim|delicate/i);
    await openSection(page, 'Your gift box');
    await expect(makerPage(page).parts('Bow')).not.toContainText(/brim|delicate/i);
  }
});

test("holly's picture shows the berries on the middle of the leaves", async ({ page }) => {
  await openSection(page, 'Bow');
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
  await openSection(page, 'Print notes');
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
  await openSection(page, 'Bow');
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
  await makeMaze(page, 70);

  await openSection(page, 'Base');
  for (const { name } of BASES) await makerPage(page).base(name).check();
  for (const { name } of BOWS) await chooseBow(page, name);
  await download(page, makerPage(page).part('Box top'));
  await download(page, makerPage(page).part('Holly berry cap'));

  const origin = new URL(baseURL!).origin; // the config always sets baseURL
  expect(requests.length).toBeGreaterThan(0);
  for (const url of requests) expect(new URL(url).origin, url).toBe(origin);
  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(cspErrors).toEqual([]);
});
