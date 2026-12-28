// The Maker downloads the whole gift box in one place at the end: step 4 lists what the download holds, follows the
// chosen base and bow, says why when there is nothing to download, and never saves a gift box with a part missing. The download
// carries the print notes, so the Maker can print and build the box later without the page, and the licence, so anyone
// the files reach knows who to credit and what they may do with them.
import { test, expect, type Page, type Route } from '@playwright/test';
import { download, savedFiles } from '../support/downloads.ts';
import { CREDIT, LICENCE_URL } from '../support/licence.ts';
import { makeMaze, makerPage, pickPrinter, pressGenerate, showPresent, waitForRun } from '../support/maker-page.ts';
import { readZip } from '../support/stl-check.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';
import { MEASUREMENTS, recordTimings } from '../support/timing.ts';
import { failNextRun } from '../support/worker-failures.ts';
import { runs, watchRuns } from '../support/worker-runs.ts';

const NO_MAZE_YET = 'Make a maze in step 1 first. Once its drawer passes every fit test, you can download everything here.';
const IN_PROGRESS = 'Your maze is being made. You can download everything once its drawer passes every fit test.';
const NO_DRAWER = "Your last try didn't give a drawer to download. Step 2 says why.";
const LOADING = 'Getting your files together…';
const NOT_LOADED =
  "Some of the box or bow files didn't load, so nothing was downloaded. Check your connection and try again.";

/** The page, with what step 4 says. The full download is looked for in step 4 only. */
const giftBoxPage = (page: Page) => {
  const step = page.getByRole('region', { name: '4 Download your gift box' });
  return {
    ...makerPage(page),
    step,
    contents: step.getByRole('listitem'),
    everything: makerPage(step).everything,
    check: page.getByRole('region', { name: '2 Check your maze' }),
  };
};

/** Make this seed's maze and wait until its gift box can be downloaded. */
async function make(page: Page, seed: number): Promise<void> {
  await makeMaze(page, seed);
  await expect(giftBoxPage(page).everything).toBeEnabled();
}

const bowsIn = (names: string[]) => names.filter((name) => name.startsWith('6_Bow_')).sort();
const basesIn = (names: string[]) => names.filter((name) => name.startsWith('2_Box_base')).sort();

const NOTES = 'Print_notes.txt';
/** Text with every run of spaces and line breaks made one space, so a match doesn't depend on where a line wraps. */
const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
/** The print notes in a downloaded gift box, read as strict UTF-8 so a broken character fails. */
function notesIn({ names, entries }: ReturnType<typeof readZip>): string {
  expect(names, 'the download holds the print notes').toContain(NOTES);
  return new TextDecoder('utf-8', { fatal: true }).decode(entries[NOTES]);
}

/** Download the whole gift box and give what the zip holds. */
const downloadBox = async (page: Page) => readZip((await download(page, giftBoxPage(page).everything)).path);

/** Hold back the ribbon, which every gift box needs. The files asked for so far, and a way to let them go. */
async function holdAPart(page: Page): Promise<{ asked: () => number; letGo: () => Promise<void> }> {
  const held: Route[] = [];
  let open = false;
  let asked = 0;
  await page.route('**/4_Ribbon_print_upside_down.stl', async (route) => {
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
  const u = giftBoxPage(page);
  await u.style('Hex').click();
  await make(page, 11893);
  await expect(u.contents).toHaveCount(6);
  await expect(u.contents.nth(0)).toContainText('Card drawer');
  await expect(u.contents.nth(0)).toContainText('seed 11893, hex');
  await expect(u.contents.nth(1)).toContainText('Solution sheet');
  await expect(u.contents.nth(2)).toContainText('Box parts');
  for (const part of ['box top', 'box base (hidden floor)', 'ribbon', 'twist pin', 'disc']) {
    await expect(u.contents.nth(2)).toContainText(part);
  }
  await expect(u.contents.nth(3)).toHaveText(/Bow · rosette$/);
  await expect(u.contents.nth(4)).toContainText('Print notes');
  await expect(u.contents.nth(4)).toContainText(NOTES);
  await expect(u.contents.nth(5)).toHaveText(/Licence · LICENSE\.txt$/);
  await expect(u.step).toContainText('Gift_Card_Slide_and_Seek_sparse_seed11893.zip');

  await u.bow(/^Holly/).check();
  await expect(u.contents.nth(3)).toHaveText(/Bow · holly$/);
  await expect(u.step).not.toContainText('rosette');

  await u.base(/^Small window/).check();
  await expect(u.contents.nth(2)).toContainText('box base (small window)');
  await expect(u.step).not.toContainText('hidden floor');
});

test('picking another bow changes the next download, without making the maze again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = giftBoxPage(page);
  await make(page, 70);
  for (const [bow, files] of [
    [/^Holly/, ['6_Bow_holly_berry_cap.stl', '6_Bow_holly_leaves.stl']],
    [/^Classic/, ['6_Bow_classic.stl']],
  ] as const) {
    await u.bow(bow).check();
    const { names, entries } = await downloadBox(page);
    expect(names).toHaveLength(9 + files.length); // drawer, sheet, five box parts, the bow, the print notes and the licence
    expect(names).toContain(NOTES);
    expect(bowsIn(names)).toEqual(files);
    for (const file of files) expect(sha256(entries[file]), `${file} is the supplied part`).toBe(SUPPLIED[file]);
  }
  expect(await runs(page), 'mazes made').toHaveLength(1);
});

test('picking another base changes the next download, without making the maze again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = giftBoxPage(page);
  await make(page, 70);
  for (const [base, file] of [
    [/^Open floor/, '2_Box_base_cutout_open.stl'],
    [/^Small window/, '2_Box_base_cutout_peek.stl'],
    [/^Hidden floor/, '2_Box_base.stl'],
  ] as const) {
    await u.base(base).check();
    const contents = await downloadBox(page);
    expect(contents.names).toHaveLength(10); // drawer, sheet, five box parts, the bow, the print notes and the licence
    expect(basesIn(contents.names)).toEqual([file]);
    expect(sha256(contents.entries[file]), `${file} is the supplied part`).toBe(SUPPLIED[file]);
    expect(notesIn(contents).match(/2_Box_base\w*\.stl/g), 'the notes list only the chosen base').toEqual([file]);
  }
  expect(await runs(page), 'mazes made').toHaveLength(1);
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
  const u = giftBoxPage(page);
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
  await waitForRun(page);
  await expect(u.everything).toBeEnabled();
  await expect(u.contents).toHaveCount(6);
  for (const reason of [NO_MAZE_YET, IN_PROGRESS, NO_DRAWER]) await expect(u.step.getByText(reason)).toHaveCount(0);

  await u.seed.fill('abc');
  await u.generate.click();
  await expectOff(NO_DRAWER);

  await failNextRun(page, 'fit test');
  await u.seed.fill('70');
  await pressGenerate(page);
  await expect(u.alert).toContainText("failed the fit test 'Walls block'");
  await expectOff(NO_DRAWER);
  await expect(u.check, 'step 2 promises no full download').not.toContainText('full download');
});

test('the keyboard reaches the download while it is off, with the reason, and pressing it does nothing', async ({ page }) => {
  await page.goto('/');
  const u = giftBoxPage(page);
  const saved = savedFiles(page);
  await u.bow(/^Rosette/).focus();
  for (let i = 0; i < 10 && !(await u.everything.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(u.everything).toBeFocused();
  await expect(u.everything).toHaveAccessibleDescription(NO_MAZE_YET);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');

  await make(page, 70);
  await u.everything.focus();
  await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(saved).toEqual(['Gift_Card_Slide_and_Seek_sparse_seed70.zip']);
});

test("a box or bow file that won't load stops the download until it can load", async ({ page }) => {
  await page.goto('/');
  const u = giftBoxPage(page);
  const saved = savedFiles(page);
  await make(page, 70);
  const failures: Record<string, [file: string, answer: (route: Route) => Promise<void>]> = {
    'no connection': ['**/6_Bow_rosette.stl', (route) => route.abort()],
    'missing file': ['**/2_Box_base.stl', (route) => route.fulfill({ status: 404, body: 'Not found' })],
    // Some hosts answer for a missing file with a page of the site and status 200.
    'a web page instead': ['**/2_Box_base.stl', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Hi</p>' })],
  };
  for (const [what, [file, answer]] of Object.entries(failures)) {
    await page.route(file, answer);
    await u.everything.click();
    await expect(u.step.getByText(NOT_LOADED), what).toBeVisible();
    await page.unroute(file);
    const { ok, names } = await downloadBox(page);
    expect(ok, what).toBe(true);
    expect(names, what).toHaveLength(10);
    await expect(u.step.getByText(NOT_LOADED), what).toHaveCount(0);
  }
  expect(saved, 'one whole gift box for each time it could load').toEqual(
    Array(3).fill('Gift_Card_Slide_and_Seek_sparse_seed70.zip'),
  );

  await page.route('**/6_Bow_rosette.stl', (route) => route.abort());
  await u.everything.click();
  await expect(u.step.getByText(NOT_LOADED)).toBeVisible();
  await u.bow(/^Classic/).check();
  await expect(u.step.getByText(NOT_LOADED), 'another bow may load').toHaveCount(0);
});

test('starting another run drops a download still being put together', async ({ page }) => {
  await page.goto('/');
  const u = giftBoxPage(page);
  const saved = savedFiles(page);
  await make(page, 70);
  await showPresent(page); // it needs the same files, so only the download asks for them from here on
  const part = await holdAPart(page);
  await u.everything.click();
  await expect.poll(part.asked).toBe(1);
  await expect(u.step.getByText(LOADING)).toBeVisible();

  await make(page, 72);
  await expect(u.step.getByText(LOADING)).toHaveCount(0);
  await part.letGo();
  // Another file saved after the parts are let go: seed 70's gift box would have come before it.
  await download(page, u.part('Box top'));
  await download(page, u.everything);
  expect(saved).toEqual(['1_Box_top.stl', 'Gift_Card_Slide_and_Seek_sparse_seed72.zip']);
});

test('the zip keeps the base, bow and colours chosen when the button was pressed', async ({ page }) => {
  await page.goto('/');
  const u = giftBoxPage(page);
  await make(page, 70);
  await showPresent(page); // it needs the same files, so only the download asks for them from here on
  const part = await holdAPart(page);
  const saving = page.waitForEvent('download');
  await u.everything.click();
  await expect.poll(part.asked).toBe(1);
  await u.bow(/^Classic/).check();
  await u.base(/^Open floor/).check();
  await u.occasion('Birthday').check();
  await expect(u.contents.nth(3)).toHaveText(/Bow · classic$/);
  await expect(u.contents.nth(2)).toContainText('open floor');
  await part.letGo();
  const contents = readZip(await (await saving).path());
  expect(bowsIn(contents.names)).toEqual(['6_Bow_rosette.stl']);
  expect(basesIn(contents.names)).toEqual(['2_Box_base.stl']);
  const notes = flat(notesIn(contents));
  expect(notes, 'the notes describe the bow chosen when the button was pressed').toContain('6_Bow_rosette.stl');
  expect(notes).not.toContain('6_Bow_classic.stl');
  expect(notes).not.toContain('2_Box_base_cutout_open.stl');
  expect(notes, 'and the colours').toContain('Rosette bow: 6_Bow_rosette.stl, print 1. Red.');
  expect(notes).not.toMatch(/\b(blue|gold)\b/i);

  const next = flat(notesIn(await downloadBox(page)));
  expect(next, 'the next zip has the new choices').toContain('Classic bow: 6_Bow_classic.stl, print 1. Gold.');
  expect(next).toContain('Card drawer: print 1. Blue.');
});

test('pressing again while the files load saves one zip', async ({ page }) => {
  await page.goto('/');
  const u = giftBoxPage(page);
  const saved = savedFiles(page);
  await make(page, 70);
  await showPresent(page); // it needs the same files, so only the download asks for them from here on
  const part = await holdAPart(page);
  await u.everything.click();
  await expect.poll(part.asked).toBe(1);
  const zip = page.waitForEvent('download');
  await u.everything.click();
  await part.letGo();
  await zip;
  // A second zip would have been saved before this file.
  await download(page, u.part('Box top'));
  expect(saved).toEqual(['Gift_Card_Slide_and_Seek_sparse_seed70.zip', '1_Box_top.stl']);
});

test('a download with a print project finishes every time, and its speed is recorded', async ({ page }) => {
  await page.goto('/');
  await make(page, 70);
  await pickPrinter(page, 'Bambu Lab A1 mini');
  const took: number[] = [];
  try {
    for (let i = 0; i < MEASUREMENTS; i++) {
      const pressed = Date.now();
      await downloadBox(page);
      took.push(Date.now() - pressed);
    }
  } finally {
    recordTimings('download with a print project', took);
  }
});

test('the print notes in the download say what the page says', async ({ page }) => {
  await page.goto('/');
  const u = giftBoxPage(page);
  await make(page, 70);
  const text = notesIn(await downloadBox(page));
  const notes = flat(text);
  const items = await u.printNotes.getByRole('listitem').allTextContents();
  expect(items.length, 'the page has print notes to compare with').toBeGreaterThan(0);
  for (const item of items) expect(notes).toContain(flat(item));
  const steps = await u.assemblyOrder.getByRole('listitem').allTextContents();
  expect(steps).toHaveLength(6);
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
  const u = giftBoxPage(page);
  await make(page, 70);
  const notes = flat(notesIn(await downloadBox(page)));
  expect(notes).toContain('Card drawer: print 1. Green.');
  for (const [name, file] of [
    ['Box top', '1_Box_top.stl'],
    ['Box base', '2_Box_base.stl'],
    ['Ribbon', '4_Ribbon_print_upside_down.stl'],
    ['Twist pin', '5_Twist_pin_print_lying_flat.stl'],
    ['Disc', '5_Disc_print_flat.stl'],
  ] as const) {
    // The part's note as the page shows it, under its link.
    const item = u.fixedParts.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) });
    const note = flat((await item.textContent()) ?? '').slice(name.length).trim();
    expect(note, `${name} has a note on the page`).not.toBe('');
    expect(notes).toContain(`${name}: ${file}, print 1. ${note}`);
  }
  expect(notes).toContain('Rosette bow: 6_Bow_rosette.stl, print 1. Red.');
  expect(notes.match(/6_Bow_\w+\.stl/g), 'only the chosen bow').toEqual(['6_Bow_rosette.stl']);
});

test("the print notes give the chosen bow's colour and, for holly, both parts", async ({ page }) => {
  await page.goto('/');
  const u = giftBoxPage(page);
  await make(page, 70);
  for (const [bow, lines] of [
    [/^Classic/, ['Classic bow: 6_Bow_classic.stl, print 1. Red.']],
    [/^Twisted loops/, ['Twisted loops bow: 6_Bow_twisted_loops.stl, print 1. Red.']],
    [/^Snowflake/, ['Snowflake bow: 6_Bow_snowflake.stl, print 1. White.']],
    [/^Holly/, [
      'Holly leaves: 6_Bow_holly_leaves.stl, print 1. Green.',
      'Holly berry cap: 6_Bow_holly_berry_cap.stl, print 1. Red.',
    ]],
    [/^Rosette/, ['Rosette bow: 6_Bow_rosette.stl, print 1. Red.']],
  ] as const) {
    await u.bow(bow).check();
    const notes = flat(notesIn(await downloadBox(page)));
    for (const line of lines) expect(notes, String(bow)).toContain(line);
  }
});

test('the licence in the download says who to credit and what is allowed', async ({ page }) => {
  await page.goto('/');
  await make(page, 70);
  const { names, entries } = await downloadBox(page);
  expect(names).toContain('LICENSE.txt');
  // Strict UTF-8, so a broken character fails.
  const licence = flat(new TextDecoder('utf-8', { fatal: true }).decode(entries['LICENSE.txt']));
  for (const said of [
    CREDIT,
    'Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)',
    'Print, copy and share these files.',
    'Change them and share what you make.',
    'Give credit, link to the licence and say if you changed anything.',
    "Don't use them commercially, such as by selling the files or prints of them.",
    'Share anything you make from them under this same licence.',
    "It doesn't cover the website's source code.",
    `licensed under CC BY-NC-SA 4.0 ${LICENCE_URL} `,
    `${LICENCE_URL}legalcode`,
  ]) {
    expect(licence).toContain(said);
  }
});
