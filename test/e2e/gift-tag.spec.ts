// A Maker who wants to show who the present is for adds a blank white tag and writes the name on it. It comes out from under the
// bow, or hangs down the side of the box from a strap. It takes the place of the disc everywhere, and a Maker who doesn't want
// one gets the box as it was.
import { test, expect, type Page } from '@playwright/test';
import { download, downloadBox, holdAPart } from '../support/downloads.ts';
import { customise, makeMaze, makerPage, openSection, pickPrinter, showPresent } from '../support/maker-page.ts';
import { colourShares, expectChanged, expectSame } from '../support/picture.ts';
import { readPrintProject } from '../support/print-project.ts';
import { DESKTOP } from '../support/screens.ts';
import { readZip } from '../support/stl-check.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';
import { runs, watchRuns } from '../support/worker-runs.ts';

const TAG_FILE = '5_Gift_tag_print_face_down.stl';
const DISC_FILE = '5_Disc_print_flat.stl';
const STRAP_FILE = '5_Tag_strap_print_lugs_up.stl';
const HANGING_FILE = '5_Hanging_tag_print_face_down.stl';
const [NO_TAG, UNDER_BOW, HANGING] = [/^No tag/, /^Tag under the bow/, /^Hanging tag/];

const tagPage = (page: Page) => ({
  ...makerPage(page),
  announcement: page.getByRole('region', { name: 'Gift tag', exact: true }).locator('[aria-live="polite"]'),
  boxParts: makerPage(page).parts('Box parts').getByRole('link'),
});

test.use({ viewport: DESKTOP });

test('the Maker adds a tag and takes it away again, by mouse or keyboard, and the parts and notes follow', async ({ page }) => {
  await page.goto('/');
  const u = tagPage(page);
  await makeMaze(page, 70);
  const expectStep4 = async (count: number, says: string) => {
    await openSection(page, 'Print notes');
    const steps = u.assemblyOrder.getByRole('listitem');
    await expect(steps).toHaveCount(count);
    await expect(steps.nth(3)).toContainText(says);
  };
  const expectDisc = async () => {
    await openSection(page, 'Your gift box');
    await expect(u.part('Disc')).toBeVisible();
    await expect(u.part('Gift tag')).toHaveCount(0);
    await expectStep4(6, 'Lower the disc over the pin');
  };
  await openSection(page, 'Gift tag');
  await expect(u.tag(NO_TAG), 'none until the Maker picks one').toBeChecked();
  await expect(u.announcement).toHaveText('');
  await expectDisc();

  await openSection(page, 'Gift tag');
  await u.tag(UNDER_BOW).check();
  await expect(u.announcement).toHaveText('Tag under the bow chosen. White, with a name engraved or left blank to write on.');
  await openSection(page, 'Your gift box');
  await expect(u.part('Disc')).toHaveCount(0);
  await expect(u.parts('Box parts').getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Gift tag', exact: true }) })).toContainText('White. Blank, to write a name on with a pen.');
  await expectStep4(6, 'pointing to the front right corner');
  const file = await download(page, u.part('Gift tag'));
  expect(file.name).toBe(TAG_FILE);
  expect(sha256(file.bytes)).toBe(SUPPLIED[TAG_FILE]);

  await openSection(page, 'Gift tag');
  await u.tag(UNDER_BOW).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(u.tag(NO_TAG)).toBeChecked();
  await expect(u.announcement).toHaveText('No tag chosen. A plain disc goes under the bow instead.');
  await expectDisc();
});

test('the Maker picks the hanging tag, by mouse or keyboard, and gets it and its strap in place of the disc, without making the maze again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = tagPage(page);
  await makeMaze(page, 70);
  const without = await downloadBox(page);
  await openSection(page, 'Gift tag');
  await u.tag(HANGING).check();
  await expect(u.tag(HANGING)).toBeChecked();
  await expect(u.announcement).toHaveText('Hanging tag chosen. White, with a name engraved or left blank to write on. It hangs down the right side of the box from a strap in the ribbon colour.');
  await openSection(page, 'Your gift box');
  await expect(u.boxParts).toHaveText(['Box top', 'Box base', 'Ribbon', 'Twist pin', 'Tag strap', 'Hanging tag']);
  for (const [name, file, says] of [['Tag strap', STRAP_FILE, 'Red. Goes over the twist pin'], ['Hanging tag', HANGING_FILE, 'White. Blank, to write a name on with a pen.']]) {
    await expect(u.parts('Box parts').getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) })).toContainText(says);
    const saved = await download(page, u.part(name));
    expect(saved.name).toBe(file);
    expect(sha256(saved.bytes)).toBe(SUPPLIED[file]);
  }
  await openSection(page, 'Print notes');
  await expect(u.assemblyOrder.getByRole('listitem')).toHaveCount(7);
  await expect(u.assemblyOrder.getByRole('listitem').nth(3)).toContainText('lugs down and hook to the right');
  await expect(u.assemblyOrder.getByRole('listitem').nth(5)).toContainText('put its loop over the hook');

  const { names, entries } = await downloadBox(page);
  expect([...names].sort()).toEqual(without.names.flatMap((name) => (name === DISC_FILE ? [STRAP_FILE, HANGING_FILE] : [name])).sort());
  for (const file of [STRAP_FILE, HANGING_FILE]) expect(sha256(entries[file])).toBe(SUPPLIED[file]);
  expect(entries['Print_notes.txt'].toString()).toContain('7. Slide the card');
  expect(await runs(page), 'mazes made').toHaveLength(1);

  await openSection(page, 'Gift tag');
  await u.tag(HANGING).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(u.tag(UNDER_BOW)).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(u.tag(HANGING)).toBeChecked();
  await openSection(page, 'Your gift box');
  await expect(u.part('Tag strap')).toBeVisible();
});

test('the pictures of the choice show the tag, white on a present of any colours', async ({ page }) => {
  await page.goto('/');
  const u = tagPage(page);
  await makeMaze(page, 70);
  await openSection(page, 'Colour');
  await u.occasion('Birthday').check(); // blue and gold
  await openSection(page, 'Gift tag');
  const [without, tagged, hanging] = await Promise.all([NO_TAG, UNDER_BOW, HANGING].map(async (name) => {
    const picture = u.tags.locator('label', { has: page.getByRole('radio', { name }) }).locator('img');
    await picture.evaluate((el: HTMLImageElement) => el.decode());
    return colourShares(picture);
  }));
  for (const { blue, yellow, green, red } of [without, tagged, hanging]) {
    expect(blue, 'a blue box').toBeGreaterThan(0.1);
    expect(yellow, 'a gold ribbon and bow').toBeGreaterThan(0.02);
    expect(green + red).toBeLessThan(0.005);
  }
  expect(tagged.white - without.white, 'the tag').toBeGreaterThan(0.01);
});

test('the full download holds the tag in place of the disc, without making the maze again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = tagPage(page);
  await makeMaze(page, 70);
  await openSection(page, 'Your gift box');
  await expect(u.boxParts).toHaveText(['Box top', 'Box base', 'Ribbon', 'Twist pin', 'Disc']);
  const without = await downloadBox(page);
  await customise(page, 'Gift tag', u.tag(UNDER_BOW));
  await expect(u.boxParts).toHaveText(['Box top', 'Box base', 'Ribbon', 'Twist pin', 'Gift tag']);
  await customise(page, 'Colour', u.occasion('Birthday'));
  const { names, entries } = await downloadBox(page);
  expect([...names].sort()).toEqual(without.names.map((name) => (name === DISC_FILE ? TAG_FILE : name)).sort());
  expect(sha256(entries[TAG_FILE])).toBe(SUPPLIED[TAG_FILE]);
  expect(entries['Print_notes.txt'].toString().replace(/\s+/g, ' '), 'white, whatever the other colours').toContain(`Gift tag: ${TAG_FILE}, print 1. White.`);
  expect(await runs(page), 'mazes made').toHaveLength(1);
});

test('a download being made keeps the choice of tag it was asked with', async ({ page }) => {
  await page.goto('/');
  const u = tagPage(page);
  await makeMaze(page, 70);
  await showPresent(page); // it needs the same files, so only the download asks for them from here on
  await customise(page, 'Gift tag', u.tag(UNDER_BOW));
  await expect(u.presentPicture).toHaveAccessibleName(/tag under the bow$/);
  const part = await holdAPart(page);
  const saving = page.waitForEvent('download');
  await u.everything.click();
  await expect.poll(part.asked).toBe(1);
  await customise(page, 'Gift tag', u.tag(NO_TAG));
  await part.letGo();
  const { names, entries } = readZip(await (await saving).path());
  expect(names).toContain(TAG_FILE);
  expect(names).not.toContain(DISC_FILE);
  expect(entries['Print_notes.txt'].toString()).toContain(TAG_FILE);
});

test("a tag that won't load stops the download, and a Maker who goes back to no tag is not told about it any more", async ({ page }) => {
  await page.goto('/');
  const u = tagPage(page);
  await makeMaze(page, 70);
  await page.route(`**/${TAG_FILE}`, (route) => route.abort());
  await customise(page, 'Gift tag', u.tag(UNDER_BOW));
  await u.everything.click();
  const failure = page.getByText("Some of the box or bow files didn't load, so nothing was downloaded.");
  await expect(failure).toBeVisible();
  await customise(page, 'Gift tag', u.tag(NO_TAG));
  await expect(failure).toHaveCount(0);
  expect((await downloadBox(page)).names).toContain(DISC_FILE);
});

test('the print project holds the tag on a white plate', async ({ page }) => {
  await page.goto('/');
  const u = tagPage(page);
  await makeMaze(page, 70);
  await customise(page, 'Gift tag', u.tag(UNDER_BOW));
  await pickPrinter(page, 'Bambu Lab A1 mini');
  const { entries } = await downloadBox(page);
  const { plates, settings } = readPrintProject(entries['Print_project_sparse_seed70_Bambu_Lab_A1_mini.3mf'], [180, 180]);
  const parts = plates.flatMap((plate) => plate.parts);
  expect(parts.map(({ name }) => name).sort()).toEqual(['Box base', 'Box top', 'Card drawer', 'Gift tag', 'Ribbon', 'Rosette bow', 'Twist pin']);
  const tag = parts.find(({ name }) => name === 'Gift tag')!; // it is in the list above
  expect(settings.filament_colour[tag.filament]).toBe('#F4F2EC');
});

test('the 3D view shows the tag at the angle and as far apart as the Maker left it, and names it as it comes off', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); // white can't be told from the page in light mode
  await page.goto('/');
  const u = tagPage(page);
  const present = '3D view of your present for seed 70: rosette bow, hidden floor base';
  const said = (text: string) => expect(u.presentSlider).toHaveAttribute('aria-valuetext', text);
  await makeMaze(page, 70);
  await showPresent(page);
  await u.turnPresent('Turn present left').click();
  await expect(u.presentPicture).toHaveAccessibleName(present);
  expect((await colourShares(u.presentPicture)).white, 'nothing white').toBeLessThan(0.001);
  const without = await u.presentPicture.screenshot();

  await customise(page, 'Gift tag', u.tag(UNDER_BOW));
  await expect(u.presentPicture).toHaveAccessibleName(`${present}, tag under the bow`);
  const tagged = await expectChanged(u.presentPicture, without, 'the tag is on');
  expect((await colourShares(u.presentPicture)).white, 'a white tag').toBeGreaterThan(0.003);

  await u.presentSlider.focus();
  for (const part of ['Drawer', 'Bow', 'Gift tag', 'Ribbon']) {
    await page.keyboard.press('PageUp');
    await said(part);
  }
  await page.keyboard.press('PageDown');
  await said('Gift tag');
  await customise(page, 'Gift tag', u.tag(NO_TAG));
  await expect(u.presentPicture).toHaveAccessibleName(present);
  await expect(u.presentSlider, 'still as far apart').toHaveValue('60');
  await said('Disc');

  await u.presentSlider.focus();
  await page.keyboard.press('Home');
  await expectSame(u.presentPicture, without, 'put together again, at the same angle');
  await customise(page, 'Gift tag', u.tag(UNDER_BOW));
  await expect(u.presentPicture).toHaveAccessibleName(`${present}, tag under the bow`);
  await expectSame(u.presentPicture, tagged, 'the tag again');
});

test('the 3D view shows the hanging tag once the present is turned to its right side, and names it as it comes off', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' }); // white can't be told from the page in light mode
  await page.goto('/');
  const u = tagPage(page);
  const present = '3D view of your present for seed 70: rosette bow, hidden floor base';
  await makeMaze(page, 70);
  await showPresent(page);
  await expect(u.presentPicture).toHaveAccessibleName(present);
  const without = await u.presentPicture.screenshot();

  await customise(page, 'Gift tag', u.tag(HANGING));
  await expect(u.presentPicture).toHaveAccessibleName(`${present}, hanging tag`);
  await expectSame(u.presentPicture, without, 'it still opens from the front left, where the box hides the tag');
  for (let turns = 0; turns < 8; turns++) await u.turnPresent('Turn present left').click();
  await expect.poll(async () => (await colourShares(u.presentPicture)).white, 'a white tag').toBeGreaterThan(0.005);

  await u.presentSlider.focus();
  for (const part of ['Drawer', 'Bow', 'Hanging tag', 'Ribbon']) {
    await page.keyboard.press('PageUp');
    await expect(u.presentSlider).toHaveAttribute('aria-valuetext', part);
  }
});
