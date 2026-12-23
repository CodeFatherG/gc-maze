// The Maker downloads the whole gift box in one place at the end: step 4 lists what the download holds, follows the
// chosen base and bow, says why when there is nothing to download, and never saves a gift box with a part missing. The download
// carries the print notes, so the Maker can print and build the box later without the page.
import { test, expect, type Download, type Page, type Route } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { readZip } from '../support/stl-check.ts';
import { failNextRun } from '../support/worker-failures.ts';

const SUPPLIED: Record<string, string> = JSON.parse(
  fs.readFileSync(new URL('../fixtures/fixed-parts.sha256.json', import.meta.url), 'utf8'),
);
const sha256 = (bytes: Buffer) => crypto.createHash('sha256').update(bytes).digest('hex');

const NO_MAZE_YET = 'Make a maze in step 1 first. Once its drawer passes every fit test, you can download everything here.';
const IN_PROGRESS = 'Your maze is being made. You can download everything once its drawer passes every fit test.';
const NO_DRAWER = "Your last try didn't give a drawer to download. Step 2 says why.";
const LOADING = 'Getting your files together…';
const NOT_LOADED =
  "Some of the box or bow files didn't load, so nothing was downloaded. Check your connection and try again.";

const ui = (page: Page) => {
  const step = page.getByRole('region', { name: '4 Download your gift box' });
  return {
    step,
    contents: step.getByRole('listitem'),
    everything: step.getByRole('button', { name: 'Download everything (.zip)' }),
    seed: page.getByLabel('Seed', { exact: true }),
    generate: page.getByRole('button', { name: 'Generate maze' }),
    seedUsed: page.getByTestId('seed-used'),
    check: page.getByRole('region', { name: '2 Check your maze' }),
    bow: (name: RegExp) => page.getByRole('group', { name: 'Choose a bow' }).getByRole('radio', { name }),
    base: (name: RegExp) => page.getByRole('group', { name: 'Choose a base' }).getByRole('radio', { name }),
    boxTop: page.getByRole('link', { name: 'Box top', exact: true }),
  };
};
type Ui = ReturnType<typeof ui>;

async function make(u: Ui, seed: number): Promise<void> {
  await u.seed.fill(String(seed));
  await u.generate.click();
  await expect(u.seedUsed).toHaveText(String(seed));
  await expect(u.everything).toBeEnabled();
}

const bowsIn = (names: string[]) => names.filter((name) => name.startsWith('7_Bow_')).sort();
const basesIn = (names: string[]) => names.filter((name) => name.startsWith('2_Box_base')).sort();
const contentsOf = async (download: Download) => readZip(await download.path());

const NOTES = 'Print_notes.txt';
/** Text with every run of spaces and line breaks made one space, so a match doesn't depend on where a line wraps. */
const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
/** The print notes in a downloaded gift box, read as strict UTF-8 so a broken character fails. */
function notesIn({ names, entries }: ReturnType<typeof readZip>): string {
  expect(names, 'the download holds the print notes').toContain(NOTES);
  return new TextDecoder('utf-8', { fatal: true }).decode(entries[NOTES]);
}

async function downloadEverything(page: Page, u: Ui): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent('download'), u.everything.click()]);
  return download;
}

/** The names of every file the page saves from now on, in order. */
function savedFiles(page: Page): string[] {
  const names: string[] = [];
  page.on('download', (download) => names.push(download.suggestedFilename()));
  return names;
}

/** Count the maze runs the page asks its worker for, from the next page load. */
async function countRuns(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      const { dataset } = document.documentElement;
      dataset.runs = String(Number(dataset.runs ?? 0) + 1);
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  return () => page.evaluate(() => Number(document.documentElement.dataset.runs ?? 0));
}

/** Hold back the short front ribbon, which every gift box needs. The files asked for so far, and a way to let them go. */
async function holdAPart(page: Page): Promise<{ asked: () => number; letGo: () => Promise<void> }> {
  const held: Route[] = [];
  let open = false;
  let asked = 0;
  await page.route('**/6_Ribbon_front_short.stl', async (route) => {
    asked++;
    if (open) await route.continue();
    else held.push(route);
  });
  return {
    asked: () => asked,
    letGo: async () => {
      open = true;
      // A request the page has given up on can no longer be answered.
      await Promise.all(held.map((route) => route.continue().catch(() => {})));
    },
  };
}

test('the list says what the download holds and follows the base and the bow', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await page.getByRole('group', { name: 'Seed label' }).getByRole('button', { name: 'Hex', exact: true }).click();
  await make(u, 11893);
  await expect(u.contents).toHaveCount(5);
  await expect(u.contents.nth(0)).toContainText('Card drawer');
  await expect(u.contents.nth(0)).toContainText('seed 11893, hex');
  await expect(u.contents.nth(1)).toContainText('Solution sheet');
  await expect(u.contents.nth(2)).toContainText('Box parts');
  for (const part of ['box top', 'box base (hidden floor)', 'ribbon cross', 'side ribbon (print 3 copies)', 'short front ribbon']) {
    await expect(u.contents.nth(2)).toContainText(part);
  }
  await expect(u.contents.nth(3)).toContainText('A rosette');
  await expect(u.contents.nth(4)).toContainText('Print notes');
  await expect(u.contents.nth(4)).toContainText(NOTES);
  await expect(u.step).toContainText('Gift_Card_Slide_and_Seek_seed11893.zip');

  await u.bow(/^J holly/).check();
  await expect(u.contents.nth(3)).toContainText('J holly');
  await expect(u.step).not.toContainText('A rosette');

  await u.base(/^Small window/).check();
  await expect(u.contents.nth(2)).toContainText('box base (small window)');
  await expect(u.step).not.toContainText('hidden floor');
});

test('picking another bow changes the next download, without making the maze again', async ({ page }) => {
  const runs = await countRuns(page);
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  for (const [bow, files] of [
    [/^J holly/, ['7_Bow_J_holly_berries_red.stl', '7_Bow_J_holly_leaves_green.stl']],
    [/^B classic/, ['7_Bow_B_classic.stl']],
  ] as const) {
    await u.bow(bow).check();
    const { names, entries } = await contentsOf(await downloadEverything(page, u));
    expect(names).toHaveLength(8 + files.length); // drawer, sheet, five box parts, the bow and the print notes
    expect(names).toContain(NOTES);
    expect(bowsIn(names)).toEqual(files);
    for (const file of files) expect(sha256(entries[file]), `${file} is the supplied part`).toBe(SUPPLIED[file]);
  }
  expect(await runs(), 'mazes made').toBe(1);
});

test('picking another base changes the next download, without making the maze again', async ({ page }) => {
  const runs = await countRuns(page);
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  for (const [base, file] of [
    [/^Open floor/, '2_Box_base_cutout_open.stl'],
    [/^Small window/, '2_Box_base_cutout_peek.stl'],
    [/^Hidden floor/, '2_Box_base.stl'],
  ] as const) {
    await u.base(base).check();
    const contents = await contentsOf(await downloadEverything(page, u));
    expect(contents.names).toHaveLength(9); // drawer, sheet, five box parts, the bow and the print notes
    expect(basesIn(contents.names)).toEqual([file]);
    expect(sha256(contents.entries[file]), `${file} is the supplied part`).toBe(SUPPLIED[file]);
    expect(notesIn(contents).match(/2_Box_base\w*\.stl/g), 'the notes list only the chosen base').toEqual([file]);
  }
  expect(await runs(), 'mazes made').toBe(1);
});

test('step 4 says why there is nothing to download yet', async ({ page, context }) => {
  // The geometry engine is held back at first, so the first run stays in progress until it is let go.
  let letGo = () => {};
  const held = new Promise<void>((resolve) => { letGo = resolve; });
  await context.route('**/*.wasm', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/');
  const u = ui(page);
  const expectOff = async (reason: string) => {
    await expect(u.step.getByText(reason)).toBeVisible();
    await expect(u.everything).toBeDisabled();
    await expect(u.contents).toHaveCount(0);
  };
  await expectOff(NO_MAZE_YET);

  await u.seed.fill('70');
  await u.generate.click();
  await expectOff(IN_PROGRESS);
  letGo();
  await expect(u.everything).toBeEnabled();
  await expect(u.contents).toHaveCount(5);
  for (const reason of [NO_MAZE_YET, IN_PROGRESS, NO_DRAWER]) await expect(u.step.getByText(reason)).toHaveCount(0);

  await u.seed.fill('abc');
  await u.generate.click();
  await expectOff(NO_DRAWER);

  await failNextRun(page, 'fit test');
  await u.seed.fill('70');
  await u.generate.click();
  await expect(page.getByRole('alert')).toContainText("failed the fit test 'Walls block'");
  await expectOff(NO_DRAWER);
  await expect(u.check, 'step 2 promises no full download').not.toContainText('full download');
});

test('the keyboard reaches the download while it is off, with the reason, and pressing it does nothing', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  const saved = savedFiles(page);
  await u.bow(/^A rosette/).focus();
  for (let i = 0; i < 10 && !(await u.everything.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(u.everything).toBeFocused();
  await expect(u.everything).toHaveAccessibleDescription(NO_MAZE_YET);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');

  await make(u, 70);
  await u.everything.focus();
  await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(saved).toEqual(['Gift_Card_Slide_and_Seek_seed70.zip']);
});

test("a box or bow file that won't load stops the download until it can load", async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  const saved = savedFiles(page);
  await make(u, 70);
  const failures: Record<string, [file: string, answer: (route: Route) => Promise<void>]> = {
    'no connection': ['**/7_Bow_A_rosette.stl', (route) => route.abort()],
    'missing file': ['**/2_Box_base.stl', (route) => route.fulfill({ status: 404, body: 'Not found' })],
    // Some hosts answer for a missing file with a page of the site and status 200.
    'a web page instead': ['**/2_Box_base.stl', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Hi</p>' })],
  };
  for (const [what, [file, answer]] of Object.entries(failures)) {
    await page.route(file, answer);
    await u.everything.click();
    await expect(u.step.getByText(NOT_LOADED), what).toBeVisible();
    await page.unroute(file);
    const { ok, names } = await contentsOf(await downloadEverything(page, u));
    expect(ok, what).toBe(true);
    expect(names, what).toHaveLength(9);
    await expect(u.step.getByText(NOT_LOADED), what).toHaveCount(0);
  }
  expect(saved, 'one whole gift box for each time it could load').toEqual(
    Array(3).fill('Gift_Card_Slide_and_Seek_seed70.zip'),
  );

  await page.route('**/7_Bow_A_rosette.stl', (route) => route.abort());
  await u.everything.click();
  await expect(u.step.getByText(NOT_LOADED)).toBeVisible();
  await u.bow(/^B classic/).check();
  await expect(u.step.getByText(NOT_LOADED), 'another bow may load').toHaveCount(0);
});

test('starting another run drops a download still being put together', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  const saved = savedFiles(page);
  await make(u, 70);
  const part = await holdAPart(page);
  await u.everything.click();
  await expect.poll(part.asked).toBe(1);
  await expect(u.step.getByText(LOADING)).toBeVisible();

  await make(u, 72);
  await expect(u.step.getByText(LOADING)).toHaveCount(0);
  await part.letGo();
  // Another file saved after the parts are let go: seed 70's gift box would have come before it.
  await Promise.all([page.waitForEvent('download'), u.boxTop.click()]);
  await downloadEverything(page, u);
  expect(saved).toEqual(['1_Box_top_glue_on.stl', 'Gift_Card_Slide_and_Seek_seed72.zip']);
});

test('the zip keeps the base and bow chosen when the button was pressed', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  const part = await holdAPart(page);
  const saving = page.waitForEvent('download');
  await u.everything.click();
  await expect.poll(part.asked).toBe(1);
  await u.bow(/^B classic/).check();
  await u.base(/^Open floor/).check();
  await expect(u.contents.nth(3)).toContainText('B classic');
  await expect(u.contents.nth(2)).toContainText('open floor');
  await part.letGo();
  const contents = await contentsOf(await saving);
  expect(bowsIn(contents.names)).toEqual(['7_Bow_A_rosette.stl']);
  expect(basesIn(contents.names)).toEqual(['2_Box_base.stl']);
  const notes = flat(notesIn(contents));
  expect(notes, 'the notes describe the bow chosen when the button was pressed').toContain('7_Bow_A_rosette.stl');
  expect(notes).not.toContain('7_Bow_B_classic.stl');
  expect(notes).not.toContain('2_Box_base_cutout_open.stl');
});

test('pressing again while the files load saves one zip', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  const saved = savedFiles(page);
  await make(u, 70);
  const part = await holdAPart(page);
  await u.everything.click();
  await expect.poll(part.asked).toBe(1);
  const zip = page.waitForEvent('download');
  await u.everything.click();
  await part.letGo();
  await zip;
  // A second zip would have been saved before this file.
  await Promise.all([page.waitForEvent('download'), u.boxTop.click()]);
  expect(saved).toEqual(['Gift_Card_Slide_and_Seek_seed70.zip', '1_Box_top_glue_on.stl']);
});

test('the print notes in the download say what the page says', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  const text = notesIn(await contentsOf(await downloadEverything(page, u)));
  const notes = flat(text);
  const onPage = page.getByRole('region', { name: 'Print notes' });
  const items = await onPage.getByRole('listitem').allTextContents();
  expect(items.length, 'the page has print notes to compare with').toBeGreaterThan(0);
  for (const item of items) expect(notes).toContain(flat(item));
  const steps = await onPage.getByRole('list', { name: 'Assembly order' }).getByRole('listitem').allTextContents();
  expect(steps).toHaveLength(4);
  expect(notes, 'the assembly steps are numbered in the page\'s order').toContain(
    steps.map((step, i) => `${i + 1}. ${flat(step)}`).join(' '),
  );

  // A plain text file that reads the same in any editor, on a computer or a phone.
  expect(text.endsWith('\r\n'), 'the last line ends like the others').toBe(true);
  const lines = text.slice(0, -2).split('\r\n');
  for (const line of lines) {
    expect(line, 'lines break only with CRLF').not.toMatch(/[\r\n]/);
    expect(line.length, `"${line}" fits in 80 characters`).toBeLessThanOrEqual(80);
  }
});

test('the print notes list every part with how many to print', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  const notes = flat(notesIn(await contentsOf(await downloadEverything(page, u))));
  expect(notes).toContain('Card drawer: print 1. Green.');
  const fixed = page.getByRole('region', { name: 'Fixed parts' });
  for (const [name, file, copies] of [
    ['Box top', '1_Box_top_glue_on.stl', 1],
    ['Box base', '2_Box_base.stl', 1],
    ['Ribbon cross', '4_Ribbon_top_cross.stl', 1],
    ['Side ribbon', '5_Ribbon_side_x3.stl', 3],
    ['Short front ribbon', '6_Ribbon_front_short.stl', 1],
  ] as const) {
    // The part's note as the page shows it, under its link.
    const item = fixed.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
    const note = flat((await item.textContent()) ?? '').slice(name.length).trim();
    expect(note, `${name} has a note on the page`).not.toBe('');
    expect(notes).toContain(`${name}: ${file}, print ${copies}. ${note}`);
  }
  expect(notes).toContain('A rosette bow: 7_Bow_A_rosette.stl, print 1. Red.');
  expect(notes.match(/7_Bow_\w+\.stl/g), 'only the chosen bow').toEqual(['7_Bow_A_rosette.stl']);
});

test("the print notes give the chosen bow's colour and the warnings the page shows", async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await make(u, 70);
  for (const [bow, lines] of [
    [/^B classic/, ['B classic bow: 7_Bow_B_classic.stl, print 1. Red.']],
    [/^H twisted loops/, ['H twisted loops bow: 7_Bow_H_twisted_loops.stl, print 1. Red.']],
    [/^I snowflake/, ['I snowflake bow: 7_Bow_I_snowflake.stl, print 1. White.']],
    [/^J holly/, [
      'Holly leaves: 7_Bow_J_holly_leaves_green.stl, print 1. Green.',
      'Holly berries: 7_Bow_J_holly_berries_red.stl, print 1. Red.',
    ]],
    [/^A rosette/, ['A rosette bow: 7_Bow_A_rosette.stl, print 1. Red.']],
  ] as const) {
    await u.bow(bow).check();
    const notes = flat(notesIn(await contentsOf(await downloadEverything(page, u))));
    for (const line of lines) expect(notes, String(bow)).toContain(line);
    const warnings = (await page.getByTestId('bow-notes').getByRole('listitem').allTextContents()).map(flat);
    for (const warning of warnings) expect(notes, String(bow)).toContain(warning);
    for (const [word, warning] of [['5 mm brim', /5 mm brim/i], ['most delicate', /most delicate/i]] as const) {
      const shown = warnings.some((w) => warning.test(w));
      expect(warning.test(notes), `${bow}: "${word}" in the notes only when the page shows it`).toBe(shown);
    }
  }
});
