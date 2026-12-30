// A closed step or section says in its heading what was picked in it, so the Maker can look back without opening it.
import { test, expect, type Page } from '@playwright/test';
import { generateSeed, makeMaze, makerPage, openSection, type SectionName, type StepName } from '../support/maker-page.ts';

/** What the heading of this step or section says beside its name: nothing while it is open. */
async function expectNote(page: Page, name: StepName | SectionName, note: string): Promise<void> {
  const toggle = page.getByRole('button', { name, exact: true });
  await expect(toggle).toHaveAccessibleDescription(note);
  if (note) await expect(toggle.getByText(note, { exact: true })).toBeVisible();
}

test('the maze asked for and the maze made show in their closed headings', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await expectNote(page, 'Your maze', '');
  await expectNote(page, 'Check your maze', '');
  await openSection(page, 'Check your maze');
  await expectNote(page, 'Your maze', 'Sparse, Normal');

  await makeMaze(page, 70);
  await expectNote(page, 'Check your maze', '');
  await expectNote(page, 'Your maze', 'Sparse, seed 70');
  await openSection(page, 'Your maze');
  await expectNote(page, 'Your maze', '');
  await expectNote(page, 'Check your maze', 'Seed 70, sparse');
  await openSection(page, 'Colour');
  await expectNote(page, '1 Maze', 'Seed 70, sparse');

  await openSection(page, 'Your maze');
  await expectNote(page, '1 Maze', '');
  await u.kind('Dense').click();
  await expectNote(page, 'Check your maze', 'Seed 70, sparse');
  await makeMaze(page, 70);
  await expectNote(page, 'Your maze', 'Dense, seed 70');
  await openSection(page, 'Your gift box');
  await expectNote(page, '1 Maze', 'Seed 70, dense');

  await generateSeed(page, 'abc');
  await openSection(page, 'Your maze');
  await expectNote(page, 'Check your maze', ''); // that maze is gone
});

test('the choices made in Customise show in its closed headings', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await makeMaze(page, 70);
  await expectNote(page, '2 Customise', 'Green and red · Hidden floor · No tag · Rosette');
  await openSection(page, 'Colour');
  await expectNote(page, '2 Customise', '');
  await expectNote(page, 'Colour', '');
  await expectNote(page, 'Base', 'Hidden floor');
  await expectNote(page, 'Gift tag', 'No tag');
  await expectNote(page, 'Bow', 'Rosette');

  await u.boxColour.fill('#3a7bd5');
  await openSection(page, 'Base');
  await expectNote(page, 'Colour', '#3A7BD5 and red');
  await u.base(/^Open floor/).check();
  await openSection(page, 'Gift tag');
  await u.tag(/^Hanging tag/).check();
  await openSection(page, 'Bow');
  await expectNote(page, 'Base', 'Open floor');
  await expectNote(page, 'Gift tag', 'Hanging tag');
  await u.bow(/^Snowflake/).check();
  await openSection(page, 'Print notes');
  await expectNote(page, '2 Customise', '#3A7BD5 and red · Open floor · Hanging tag · Snowflake');
});

test('Download says that it is ready, and that the notes are in it', async ({ page }) => {
  await page.goto('/');
  await makeMaze(page, 70);
  await expectNote(page, '3 Download', 'Ready');
  await openSection(page, 'Your gift box');
  await expectNote(page, '3 Download', '');
  await expectNote(page, 'Print notes', 'Also in the download');
});
