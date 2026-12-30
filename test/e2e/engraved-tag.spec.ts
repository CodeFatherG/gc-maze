// A Maker who doesn't want to write on the tag by hand types the name, and gets the tag with it engraved. It is made as they type,
// with no button to press, and shown before they print anything. The name is private, and a name that wouldn't print clearly
// is never downloaded by mistake.
import fs from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { download, savedFiles } from '../support/downloads.ts';
import { ENGRAVER, holdFile } from '../support/held-files.ts';
import { customise, makeMaze, makerPage, nameTag, openSection, pickPrinter, showPresent } from '../support/maker-page.ts';
import { expectChanged, expectSame } from '../support/picture.ts';
import { howItLies, readPrintProject } from '../support/print-project.ts';
import { DESKTOP } from '../support/screens.ts';
import { readBinaryStl, readZip } from '../support/stl-check.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';
import { engravedTag } from '../support/tag-face.ts';

const [NO_TAG, UNDER_BOW, HANGING] = [/^No tag/, /^Tag under the bow/, /^Hanging tag/];
const BLANK_FILE = '5_Gift_tag_print_face_down.stl';
const FILE = '5_Gift_tag_engraved_print_face_down.stl';
const HANGING_FILE = '5_Hanging_tag_engraved_print_face_down.stl';
/** ms: how long typing must stop before the name is engraved. */
const PAUSE = 600;
const HELD = "Your gift tag's name can't be engraved, so the files that hold the tag wait. Change or clear the name under Gift tag.";
const NOT_READY = "Your gift tag's name isn't engraved yet, so the files that hold the tag wait. Try again under Gift tag.";
const NOT_SAVED = "The name couldn't be engraved, so nothing was downloaded. Check it under Gift tag.";
const NOT_ENGRAVED = "The name couldn't be engraved. Check your connection and try again.";

const tagPage = (page: Page) => {
  const u = makerPage(page);
  const section = u.section('Gift tag');
  return {
    ...u,
    announcement: section.locator('[aria-live="polite"]'),
    engraving: section.getByText('Engraving the name…'),
    pause: section.getByTestId('typing-pause'),
    tryAgain: section.getByRole('button', { name: 'Try again', exact: true }),
    gettingFiles: page.getByText('Getting your files together…'),
    notSaved: page.getByText(NOT_SAVED),
  };
};

/** The page with this seed's maze made. */
async function openWithMaze(page: Page) {
  await page.goto('/');
  await makeMaze(page, 70);
  return tagPage(page);
}

/** The name is refused with this message, which is on the page, read out, and tied to the box. */
async function expectRefused(page: Page, message: string): Promise<void> {
  const u = tagPage(page);
  await expect(u.tagName).toHaveAccessibleDescription(new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  await expect(u.tagName).toHaveAttribute('aria-invalid', 'true');
  await expect(u.announcement).toHaveText(message);
  const heights = await u.section('Gift tag').getByText(message).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().height));
  expect(Math.max(...heights), 'big enough to read').toBeGreaterThan(12);
}

/** These can be reached but do nothing, and say why. */
async function expectHeld(buttons: readonly Locator[], why = HELD): Promise<void> {
  for (const button of buttons) {
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toHaveAccessibleDescription(why);
  }
}

/** What the heading of this section says beside its name while it is closed. */
const expectNote = (page: Page, note: string) => expect(makerPage(page).sectionToggle('Gift tag')).toHaveAccessibleDescription(note);

test.use({ viewport: DESKTOP });

test('the name box comes with a tag, and an empty one leaves the tag blank', async ({ page }) => {
  const u = await openWithMaze(page);
  await openSection(page, 'Gift tag');
  await expect(u.tagName).toHaveCount(0);
  for (const tag of [UNDER_BOW, HANGING]) {
    await u.tag(tag).check();
    await expect(u.tagName).toBeVisible();
    await expect(u.tagName).toHaveValue('');
    await expect(u.tagName).toHaveAccessibleDescription(/Up to two lines\. Press Enter to start the second\. The name stays on your device\./);
  }
  await nameTag(page, UNDER_BOW, 'Olivia');
  await expect(u.engraved('Olivia')).toBeVisible();
  await u.tagName.fill('  \n');
  await expect(u.engraved('Olivia')).toHaveCount(0);
  await openSection(page, 'Your gift box');
  await expect(u.engravedTagFile).toHaveCount(0);
  await expect(u.parts('Box parts')).toContainText('Blank, to write a name on with a pen.');
  const { name, bytes } = await download(page, u.part('Gift tag'));
  expect(name).toBe(BLANK_FILE);
  expect(sha256(bytes)).toBe(SUPPLIED[BLANK_FILE]);

  await customise(page, 'Gift tag', u.tag(NO_TAG));
  await openSection(page, 'Gift tag');
  await expect(u.tagName).toHaveCount(0);
});

test('a name is engraved once typing pauses, or the Maker leaves the box, and shows on the tag', async ({ page }) => {
  await page.clock.install();
  const u = await openWithMaze(page);
  await openSection(page, 'Gift tag');
  await u.tag(UNDER_BOW).check();
  const engraver = await holdFile(page, ENGRAVER);
  await page.clock.pauseAt(new Date(Date.now() + 3_600_000));

  await u.tagName.fill('Olivia');
  await expect(u.pause).toBeVisible();
  await page.clock.runFor(PAUSE - 1);
  await expect(u.pause).toBeVisible();
  await expect(u.engraving).toHaveCount(0);
  expect(engraver.asked()).toBe(0);
  await page.clock.runFor(1);
  await expect(u.engraving).toBeVisible();
  await expect(u.pause).toHaveCount(0);
  await expect(u.engraved('Olivia')).toHaveCount(0);
  await engraver.letGo();
  await expect(u.engraved('Olivia')).toBeVisible();
  await expect(u.engraving).toHaveCount(0);
  await expect(u.announcement).toHaveText('“Olivia” is engraved on the tag.');
  expect(engraver.asked()).toBe(1);

  await u.tagName.fill('Mum\nDad');
  await expect(u.pause).toBeVisible();
  await page.keyboard.press('Tab'); // the clock stands still, so only leaving the box can start this one
  await expect(u.engraved('Mum Dad')).toBeVisible();
  await expect(u.engraved('Olivia')).toHaveCount(0);
  await expect(u.announcement).toHaveText('“Mum Dad” is engraved on the tag.');
  await expect(u.tagName, 'as the Maker typed it').toHaveValue('Mum\nDad');

  await openSection(page, 'Bow');
  await expectNote(page, 'Tag under the bow, "Mum Dad"');
  await openSection(page, 'Your gift box');
  await expect(u.stepToggle('2 Customise')).toHaveAccessibleDescription('Green and red · Hidden floor · Tag under the bow, "Mum Dad" · Rosette');
});

test('typing on starts the wait again, and only the last name is engraved', async ({ page }) => {
  await page.clock.install();
  const u = await openWithMaze(page);
  await openSection(page, 'Gift tag');
  await u.tag(UNDER_BOW).check();
  const engraver = await holdFile(page, ENGRAVER);
  await page.clock.pauseAt(new Date(Date.now() + 3_600_000));

  await u.tagName.fill('Oli');
  await page.clock.runFor(PAUSE - 100);
  await u.tagName.pressSequentially('via');
  await page.clock.runFor(PAUSE - 1);
  await expect(u.engraving).toHaveCount(0);
  expect(engraver.asked()).toBe(0);
  await page.clock.runFor(1);
  await expect(u.engraving).toBeVisible();
  await engraver.letGo();
  await expect(u.engraved('Olivia')).toBeVisible();
  expect(engraver.asked()).toBe(1);
});

for (const [which, tag, part, file, id] of [
  ['the tag under the bow', UNDER_BOW, 'Gift tag', FILE, 'under-bow'], ['the hanging tag', HANGING, 'Hanging tag', HANGING_FILE, 'hanging'],
] as const) test(`every download that holds ${which} has the name on it`, async ({ page }) => {
  const u = await openWithMaze(page);
  await nameTag(page, tag, 'Zoë');
  await pickPrinter(page, 'Bambu Lab A1 mini');
  await expect(u.engravedTagFile).toHaveAccessibleName(`Download ${part.toLowerCase()}`);
  await expect(u.parts('Box parts')).toContainText('White. With the name engraved.');
  await expect(u.parts('Box parts')).not.toContainText(/\bpen\b/);

  const alone = await download(page, u.engravedTagFile);
  expect(alone.name).toBe(file);
  expect(alone.bytes.equals(await engravedTag(id, 'Zoë')), 'every browser makes the same tag').toBe(true);

  const inProject = (project: Buffer) => {
    const parts = readPrintProject(project, [180, 180]).plates.flatMap((plate) => plate.parts).filter(({ name }) => name === part);
    expect(parts).toHaveLength(1);
    expect(howItLies(parts[0], alone.bytes), 'the print project holds the engraved tag').not.toBeNull();
  };
  inProject((await download(page, u.project)).bytes);
  const { names, entries } = readZip((await download(page, u.everything)).path);
  expect(names.filter((name) => /tag_(engraved_)?print_face/.test(name)), 'and no blank one').toEqual([file]);
  expect(entries[file].equals(alone.bytes)).toBe(true);
  inProject(entries['Print_project_sparse_seed70_Bambu_Lab_A1_mini.3mf']);
  const notes = entries['Print_notes.txt'].toString().replace(/\s+/g, ' ');
  expect(notes).toContain(`${part}: ${file}, print 1. White. With the name engraved.`);
  expect(notes).not.toMatch(/write the name/i);
});

test('a download asked for while a name is being engraved waits for it', async ({ page }) => {
  const u = await openWithMaze(page);
  const engraver = await holdFile(page, ENGRAVER);
  await nameTag(page, UNDER_BOW, 'Olivia');
  await openSection(page, 'Print notes');
  await expect(u.assemblyOrder.getByRole('listitem').nth(3)).toHaveText(/^Lower the tag over the pin/);
  const notes = (await download(page, u.notesFile)).bytes.toString();
  expect(notes).toContain(FILE);
  expect(notes).not.toMatch(/write the name/i);

  const saved = savedFiles(page);
  await u.everything.click();
  await expect(u.gettingFiles).toHaveCount(1);
  await u.engravedTagFile.click();
  await expect(u.gettingFiles).toHaveCount(2);
  const licence = await download(page, u.licenceFile);
  expect(saved, 'the other files do not wait').toEqual([licence.name]);

  const both = Promise.all(['.zip', '.stl'].map((ending) => page.waitForEvent('download', (file) => file.suggestedFilename().endsWith(ending))));
  await engraver.letGo();
  const [zip, stl] = await Promise.all((await both).map((file) => file.path()));
  const olivia = await engravedTag('under-bow', 'Olivia');
  expect(readZip(zip).entries[FILE].equals(olivia)).toBe(true);
  expect(fs.readFileSync(stl).equals(olivia)).toBe(true);
  await expect(u.gettingFiles).toHaveCount(0);
});

test('a download keeps the name it was asked with when the Maker changes it or picks no tag', async ({ page }) => {
  const u = await openWithMaze(page);
  const olivia = await engravedTag('under-bow', 'Olivia');
  for (const next of ['another name', 'no tag'] as const) {
    const engraver = await holdFile(page, ENGRAVER);
    await nameTag(page, UNDER_BOW, 'Olivia');
    await openSection(page, 'Your gift box');
    const saving = page.waitForEvent('download');
    await u.everything.click();
    await expect(u.gettingFiles).toBeVisible();
    if (next === 'no tag') await customise(page, 'Gift tag', u.tag(NO_TAG));
    else await nameTag(page, UNDER_BOW, 'Zoë');
    await engraver.letGo();
    const { names, entries } = readZip(await (await saving).path());
    expect(names.filter((name) => /_tag_|_Disc_/.test(name)), next).toEqual([FILE]);
    expect(entries[FILE].equals(olivia), next).toBe(true);
    if (next === 'no tag') {
      await openSection(page, 'Your gift box');
      await expect(u.part('Disc')).toBeVisible();
    } else {
      await openSection(page, 'Gift tag');
      await expect(u.engraved('Zoë')).toBeVisible();
    }
    await page.unroute(ENGRAVER);
  }
});

test("the tag's own download goes when its row does", async ({ page }) => {
  const u = await openWithMaze(page);
  const saved = savedFiles(page);
  for (const gone of ['name cleared', 'no tag'] as const) {
    const engraver = await holdFile(page, ENGRAVER);
    await nameTag(page, UNDER_BOW, 'Olivia');
    await openSection(page, 'Your gift box');
    await u.engravedTagFile.click();
    await expect(u.gettingFiles).toBeVisible();
    if (gone === 'no tag') await customise(page, 'Gift tag', u.tag(NO_TAG));
    else await nameTag(page, UNDER_BOW, '');
    await openSection(page, 'Your gift box');
    await expect(u.engravedTagFile, gone).toHaveCount(0);
    await expect(u.gettingFiles, gone).toHaveCount(0);
    await engraver.letGo();
    await page.unroute(ENGRAVER);
  }
  await download(page, u.everything);
  expect(saved, 'only what was asked for since').toEqual(['Gift_Card_Slide_and_Seek_sparse_seed70.zip']);
});

test('a download asked for before its name is refused saves nothing and says why, until the Maker does something else', async ({ page }) => {
  const u = await openWithMaze(page);
  const saved = savedFiles(page);
  /** Type this name and ask for everything while it is being engraved. */
  const askWith = async (name: string) => {
    const engraver = await holdFile(page, ENGRAVER);
    await nameTag(page, UNDER_BOW, name);
    await openSection(page, 'Your gift box');
    await u.everything.click();
    await expect(u.gettingFiles).toBeVisible();
    return engraver;
  };

  const tooLong = await askWith('Christopher');
  await tooLong.letGo();
  await expect(u.notSaved).toBeVisible();
  await expect(u.gettingFiles).toHaveCount(0);
  await page.unroute(ENGRAVER);
  await nameTag(page, UNDER_BOW, 'Olivia');
  await openSection(page, 'Your gift box');
  await expect(u.notSaved, 'gone once the name is changed').toHaveCount(0);

  const changed = await askWith('Christopher');
  await nameTag(page, UNDER_BOW, 'Zoë');
  await changed.letGo();
  await expect(u.engraved('Zoë')).toBeVisible();
  await openSection(page, 'Your gift box');
  await expect(u.notSaved, 'still there once the next name is engraved').toBeVisible();
  await page.unroute(ENGRAVER);
  expect(saved).toEqual([]);
  await download(page, u.everything);
  await expect(u.notSaved, 'gone on the next press').toHaveCount(0);

  const broken = await askWith('Emma');
  await broken.fail();
  await expect(u.notSaved).toBeVisible();
  expect(saved, 'only the one asked for with a good name').toEqual(['Gift_Card_Slide_and_Seek_sparse_seed70.zip']);
});

test('a new maze drops a download waiting for a name, and keeps the name', async ({ page }) => {
  const u = await openWithMaze(page);
  const saved = savedFiles(page);
  const engraver = await holdFile(page, ENGRAVER);
  await nameTag(page, UNDER_BOW, 'Olivia');
  await openSection(page, 'Your gift box');
  await u.everything.click();
  await expect(u.gettingFiles).toBeVisible();
  await makeMaze(page, 71);
  await engraver.letGo();
  await openSection(page, 'Gift tag');
  await expect(u.tagName).toHaveValue('Olivia');
  await expect(u.engraved('Olivia')).toBeVisible();
  await openSection(page, 'Your gift box');
  await expect(u.gettingFiles).toHaveCount(0);
  const { path } = await download(page, u.everything);
  expect(saved).toEqual(['Gift_Card_Slide_and_Seek_sparse_seed71.zip']);
  expect(readZip(path).names).toContain(FILE);
});

test("a name that can't be engraved is refused with the reason, and holds back only the files with the tag", async ({ page }) => {
  const u = await openWithMaze(page);
  await pickPrinter(page, 'Bambu Lab A1 mini');
  const saved = savedFiles(page);
  for (const [name, message] of [
    ['Christopher', 'This name is too long to print clearly on this tag. Shorten it, or press Enter to split it over two lines.'],
    ['Maximilian and Christopher', 'This name is too long to print clearly on this tag. Shorten it.'],
    ['Zoë 🎀 王', "We can't engrave 🎀 or 王. Use letters, numbers and simple punctuation."],
    ['王🎀ΩЖ', "We can't engrave 王, 🎀, Ω and others. Use letters, numbers and simple punctuation."],
    ['To\nMum\nLove', 'The tag has room for two lines. Take one out.'],
  ]) {
    await nameTag(page, UNDER_BOW, name);
    await expectRefused(page, message);
  }
  await openSection(page, 'Bow');
  await expectNote(page, 'Tag under the bow, name not engraved');

  await openSection(page, 'Your gift box');
  await expect(page.getByText(HELD)).toBeVisible();
  const holdTheTag = [u.everything, u.project, u.engravedTagFile];
  await expectHeld(holdTheTag);
  for (const button of holdTheTag) await button.click({ force: true });
  await expect(u.gettingFiles).toHaveCount(0);
  const others = [];
  for (const button of [u.stl, u.sheet, u.part('Box top'), u.notesFile]) others.push((await download(page, button)).name);
  expect(saved, 'the held ones saved nothing').toEqual(others);

  await nameTag(page, UNDER_BOW, '');
  await expect(u.tagName).not.toHaveAttribute('aria-invalid', 'true');
  await openSection(page, 'Your gift box');
  await expect(page.getByText(HELD)).toHaveCount(0);
  expect(readZip((await download(page, u.everything)).path).names).toContain(BLANK_FILE);
});

test("the name moves to the other tag, and is refused there if it doesn't fit", async ({ page }) => {
  const u = await openWithMaze(page);
  await nameTag(page, UNDER_BOW, 'Charlotte');
  await expect(u.engraved('Charlotte')).toBeVisible();
  await u.tag(HANGING).check();
  await expect(u.tagName).toHaveValue('Charlotte');
  await expectRefused(page, 'This name is too long to print clearly on the hanging tag. Shorten it, or pick the tag under the bow, where it fits.');
  await expect(u.engraved('Charlotte')).toHaveCount(0);
  await openSection(page, 'Your gift box');
  await expectHeld([u.everything]);

  await customise(page, 'Gift tag', u.tag(NO_TAG));
  expect(readZip((await download(page, u.everything)).path).names).toContain('5_Disc_print_flat.stl');
  await openSection(page, 'Gift tag');
  await u.tag(UNDER_BOW).check();
  await expect(u.tagName).toHaveValue('Charlotte');
  await expect(u.engraved('Charlotte')).toBeVisible();

  await u.tagName.fill('Zoë');
  await expect(u.engraved('Zoë')).toBeVisible();
  await u.tag(HANGING).check();
  await expect(u.engraved('Zoë')).toBeVisible();
  await openSection(page, 'Your gift box');
  expect((await download(page, u.engravedTagFile)).bytes.equals(await engravedTag('hanging', 'Zoë')), 'engraved on the tag picked now').toBe(true);
});

test("a tag that couldn't be engraved can be tried again", async ({ page }) => {
  const u = await openWithMaze(page);
  await page.route(ENGRAVER, (route) => route.abort());
  await nameTag(page, UNDER_BOW, 'Olivia');
  await expectRefused(page, NOT_ENGRAVED);
  await openSection(page, 'Your gift box');
  await expectHeld([u.everything, u.engravedTagFile], NOT_READY);
  await page.unroute(ENGRAVER);
  await openSection(page, 'Gift tag');
  await u.tryAgain.click();
  await expect(u.engraved('Olivia')).toBeVisible();
  await expect(u.tryAgain).toHaveCount(0);
  expect(readZip((await download(page, u.everything)).path).names).toContain(FILE);
});

/** Go to the present in 3D and look at its right side from close by, where a name on the hanging tag can be read. */
async function lookAtTag(page: Page): Promise<void> {
  const u = makerPage(page);
  await showPresent(page);
  for (const [move, times] of [['Turn present left', 8], ['Tilt present up', 2], ['Zoom in on present', 3]] as const) {
    for (let i = 0; i < times; i++) await u.turnPresent(move).click();
  }
}
const NAMED = /, hanging tag with a name$/;
/** Shares of the picture from close by. A name changes more of it than this, and the same name always gives the same picture. */
const [A_NAME, NOTHING] = [0.003, 0.0005];

test('the 3D view shows the name on the tag, and never one name in place of another', async ({ page, context }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); // white can't be told from the page in light mode
  const u = await openWithMaze(page);
  await customise(page, 'Gift tag', u.tag(HANGING));
  await lookAtTag(page);
  await expect(u.presentPicture).toHaveAccessibleName(/, hanging tag$/);
  const blank = await u.presentPicture.screenshot();
  await nameTag(page, HANGING, 'Zoë');
  await openSection(page, 'Your gift box');
  await expect(u.presentPicture).toHaveAccessibleName(NAMED);
  const zoe = await expectChanged(u.presentPicture, blank, 'the name is on the tag', A_NAME);

  // Another visit, where the view goes from one name to the other without the blank tag between them.
  const other = await context.newPage();
  await other.setViewportSize(DESKTOP);
  await other.emulateMedia({ colorScheme: 'dark' });
  const v = await openWithMaze(other);
  await nameTag(other, HANGING, 'Olivia');
  await expect(v.engraved('Olivia')).toBeVisible();
  await lookAtTag(other);
  await expect(v.presentPicture).toHaveAccessibleName(NAMED);
  const olivia = await v.presentPicture.screenshot();
  let blanksAsked = 0;
  await other.route('**/5_Hanging_tag_print_face_down.stl', async (route) => {
    if (blanksAsked++ > 0) await route.continue(); // the first is for the picture; it never comes
  });
  await nameTag(other, HANGING, 'Zoë');
  await expect(v.engraved('Zoë')).toBeVisible();
  await openSection(other, 'Your gift box');
  await expectChanged(v.presentPicture, olivia, 'the new name', A_NAME);
  await expectSame(v.presentPicture, zoe, 'the same as when it is the first name', NOTHING);
});

test('the name never leaves the page', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const sent: string[] = [];
  context.on('request', (request) => sent.push(`${decodeURIComponent(request.url())} ${request.postData() ?? ''}`));
  const u = await openWithMaze(page);
  await nameTag(page, UNDER_BOW, 'Olivia');
  await expect(u.engraved('Olivia')).toBeVisible();
  for (const [name, value] of [['spellcheck', 'false'], ['autocomplete', 'off']]) await expect(u.tagName).toHaveAttribute(name, value);
  await pickPrinter(page, 'Bambu Lab A1 mini');
  await showPresent(page);
  const [stl, project, zip, notes] = [await download(page, u.engravedTagFile), await download(page, u.project), await download(page, u.everything), await download(page, u.notesFile)];

  await openSection(page, 'Check your maze');
  await u.copyLink.click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), 'the link says only the maze and its label').toBe(`${baseURL}/?seed=70&label=binary`);

  const kept = await page.evaluate(() => JSON.stringify([
    location.href, document.title, document.cookie, { ...localStorage }, { ...sessionStorage }, history.state,
  ]));
  expect(await page.evaluate(async () => [...await caches.keys(), ...await indexedDB.databases()]), 'the page has no other place to keep things').toEqual([]);
  const inside = (file: { path: string }) => Object.entries(readZip(file.path).entries).map(([name, bytes]) => `${name} ${bytes.toString()}`);
  for (const [where, text] of [
    ['requests', sent.join('\n')], ['the address and what the browser keeps', kept],
    ['file names', [stl, project, zip, notes].map(({ name }) => name).join()], ['the print notes', notes.bytes.toString()],
    ['the header of the tag', readBinaryStl(stl.bytes).header], ['the print project', inside(project).join('\n')], ['the zip', inside(zip).join('\n')],
  ]) expect(text.toLowerCase().includes('olivia'), where).toBe(false);
});
