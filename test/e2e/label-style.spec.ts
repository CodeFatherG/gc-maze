// The Maker chooses how the seed is engraved: binary dots, a puzzle in themselves, or hex or decimal digits that just
// read as the number. The page, the drawer file and the solution sheet must all show the seed in the chosen style.
// The choice sits beside the maze, so a Maker who likes a maze can change its label without finding it again.
import { test, expect, type Page } from '@playwright/test';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { sheetLayout } from '../../src/domain/solution-guide/sheet.ts';
import { labelHasDots } from '../../src/domain/drawer-production/label.ts';
import { download } from '../support/downloads.ts';
import { SHEET_LICENCE } from '../support/licence.ts';
import { BUTTON, expectNoDownloads, generateSeed, LABEL_STYLES, makerPage, openSection, pressGenerate, waitForRun, type LabelStyle, type MakerPage } from '../support/maker-page.ts';
import { BUNDLE_URL, serveBundle } from '../support/page-bundle.ts';
import { printCalls, printSource, watchPrints } from '../support/print-calls.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { DRAWER_MIN, decodeSeedLabel, meshReport, readBinaryStl, readZip, stlToManifold } from '../support/stl-check.ts';
import { failNextRun } from '../support/worker-failures.ts';
import { runs, watchRuns } from '../support/worker-runs.ts';

async function expectChosen(u: MakerPage, chosen: LabelStyle): Promise<void> {
  for (const name of LABEL_STYLES) await expect(u.style(name)).toHaveAttribute('aria-pressed', String(name === chosen));
}

/** The maze itself, without its label: seed, stats and map. */
async function mazeShown(u: MakerPage) {
  const stats = await u.result.locator('dl').innerText();
  return { seed: await u.seedUsed.innerText(), stats, map: await u.map.innerHTML() };
}

const NO_DRAWER = 'Locked: your last try gave no drawer';

const engravedIn = async (stl: Uint8Array) => decodeSeedLabel(await stlToManifold(stl, DRAWER_MIN));

test('binary dots are engraved unless the Maker chooses otherwise', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await openSection(page, 'Check your maze');
  await expectChosen(u, 'Binary dots');
  await generateSeed(page, 11893);
  await expect(u.result).toContainText('Seed label (big dot = 1)');
  await expect(u.label).toHaveText('0010 1110 0111 0101');
  const { bytes } = await download(page, u.stl);
  expect(await engravedIn(bytes)).toEqual({ style: 'binary', text: '0010 1110 0111 0101', seed: 11893 });
});

for (const [name, style, text] of [['Hex', 'hex', '2E75h'], ['Decimal', 'decimal', '11893']] as const) {
  test(`choosing ${name} engraves, shows and prints the seed that way`, async ({ page }) => {
    await serveBundle(page, `export { sheetPng } from './src/infrastructure/solution-guide/paint.ts';`);
    await page.goto('/');
    const u = makerPage(page);
    await openSection(page, 'Check your maze');
    await u.style(name).click();
    await expectChosen(u, name);
    await generateSeed(page, 11893);
    await expect(u.label).toHaveText(text);
    await expect(u.result).toContainText('Seed label');
    await expect(u.result).not.toContainText('big dot');

    const stl = await download(page, u.stl);
    expect(stl.name).toBe('3_Card_drawer_sparse_seed11893.stl');
    expect(await engravedIn(stl.bytes)).toEqual({ style, text, seed: 11893 });
    const { nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies } = meshReport(readBinaryStl(stl.bytes));
    expect({ nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies }).toEqual(
      { nan: 0, degenerate: 0, edgesNotSharedByTwo: 0, directedEdgesRepeated: 0, bodies: 1 },
    );

    const sheet = await download(page, u.sheet);
    expect(sheet.name).toBe('Solution_sheet_sparse_seed11893.png');
    const painted = await page.evaluate(
      async ([url, layout]) => Array.from<number>(await (await import(url)).sheetPng(layout)),
      [BUNDLE_URL, sheetLayout(layOutMaze(11893), { text, dots: labelHasDots(style) }, SHEET_LICENCE)] as const,
    );
    expect(sheet.bytes.equals(Buffer.from(painted)), 'the same picture as the sheet laid out outside the browser').toBe(true);

    const zip = await download(page, u.everything);
    expect(zip.name).toBe('Gift_Card_Slide_and_Seek_sparse_seed11893.zip');
    const { entries } = readZip(zip.path);
    expect(entries[stl.name].equals(stl.bytes), 'the zip holds the same drawer').toBe(true);
    expect(entries[sheet.name].equals(sheet.bytes), 'the zip holds the same sheet').toBe(true);
  });
}

test('a maze picked by difficulty is engraved in the chosen style', async ({ page }) => {
  await page.goto('/');
  const u = makerPage(page);
  await fixRandomStart(page, 70); // from 70, Hard takes seed 71
  await openSection(page, 'Check your maze');
  await u.style('Hex').click();
  await openSection(page, 'Your maze');
  await u.preset('Hard').click();
  for (const [name, style, text] of [['Hex', 'hex', '0047h'], ['Decimal', 'decimal', '71']] as const) {
    await openSection(page, 'Check your maze');
    await u.style(name).click();
    await waitForRun(page); // with a maze shown, the new style re-engraves it
    await pressGenerate(page);
    await expect(u.seedUsed).toHaveText('71');
    await expect(u.label).toHaveText(text);
    const { bytes } = await download(page, u.stl);
    expect(await engravedIn(bytes)).toEqual({ style, text, seed: 71 });
  }
});

test('choosing a style before there is a maze makes nothing', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = makerPage(page);
  await openSection(page, 'Check your maze');
  await u.style('Hex').click();
  await expectChosen(u, 'Hex');
  await expect(u.generate).toBeEnabled();
  await expect(u.status).toHaveText('');
  await expect(u.result).toBeHidden();
  expect(await runs(page)).toEqual([]);
});

test('choosing another style re-engraves the maze shown, and the style stays chosen', async ({ page }) => {
  await serveBundle(page, `export { sheetPng } from './src/infrastructure/solution-guide/paint.ts';`);
  await page.goto('/');
  const u = makerPage(page);
  await fixRandomStart(page, 70); // from 70, Hard takes seed 71
  await u.preset('Hard').click();
  await pressGenerate(page);
  await expect(u.label).toHaveText('0000 0000 0100 0111');
  await u.showSolution.click();
  await expect(u.route).toBeVisible();
  const maze = await mazeShown(u);

  // A pick by difficulty would now settle on another seed, so only the maze shown can give 71 again.
  await fixRandomStart(page, 72);
  await u.style('Hex').click();
  await waitForRun(page);
  await expectChosen(u, 'Hex');
  await expect(u.label).toHaveText('0047h');
  await expect(u.result).not.toContainText('big dot');
  await expect(u.status).toHaveText('Done. Using seed 71.');
  await expect(page).toHaveURL('/?seed=71&label=hex');
  await expect(u.route, 'the solution stays shown').toBeVisible();
  expect(await mazeShown(u)).toEqual(maze);

  const stl = await download(page, u.stl);
  expect(await engravedIn(stl.bytes)).toEqual({ style: 'hex', text: '0047h', seed: 71 });
  const sheet = await download(page, u.sheet);
  const painted = await page.evaluate(
    async ([url, layout]) => Array.from<number>(await (await import(url)).sheetPng(layout)),
    [BUNDLE_URL, sheetLayout(layOutMaze(71), { text: '0047h', dots: labelHasDots('hex') }, SHEET_LICENCE)] as const,
  );
  expect(sheet.bytes.equals(Buffer.from(painted)), 'the sheet shows the new label').toBe(true);
  const { entries } = readZip((await download(page, u.everything)).path);
  expect(entries[stl.name].equals(stl.bytes), 'the zip holds the new drawer').toBe(true);
  expect(entries[sheet.name].equals(sheet.bytes), 'the zip holds the new sheet').toBe(true);

  await openSection(page, 'Your maze');
  await expect(u.preset('Hard'), 'what the Maker asked for is untouched').toHaveAttribute('aria-pressed', 'true');
  await expect(u.seed).toHaveValue('');

  await generateSeed(page, 70);
  await expect(u.label).toHaveText('0046h');
  await expectChosen(u, 'Hex');
});

test('while the maze is re-engraved, it stays on screen with every download withdrawn', async ({ page }) => {
  await watchRuns(page);
  await watchPrints(page);
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 70);
  await openSection(page, 'Your gift box');
  // Its sheet is loaded for printing too, so there is one to withdraw.
  await u.print.click();
  await expect.poll(async () => (await printCalls(page)).length).toBe(1);
  expect(await printSource(page)).not.toBeNull();
  await openSection(page, 'Check your maze');

  // Pressed and read in one go, so the run can't end in between.
  const during = await page.evaluate(({ generate, hex, decimal }) => {
    const button = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === name)!;
    button(hex).focus();
    button(hex).click();
    button(decimal).click(); // too late: Hex is being made
    return {
      generateOff: button(generate).disabled,
      stepsOff: ['#step-customise', '#step-download'].map((id) => document.querySelector(`${id} button[aria-expanded]`)!.getAttribute('aria-disabled')),
      downloadsShown: [...document.querySelectorAll('#step-download button, #step-download a')].filter((el) => el.checkVisibility()).length - 1, // less the heading
      printSheet: document.querySelector('[data-testid="print-sheet"]')?.getAttribute('src') || null,
      seedShown: (document.querySelector('[data-testid="seed-used"]') as HTMLElement).innerText,
      mapShown: document.querySelector('[role="img"][aria-label^="Maze map"], svg[aria-label^="Maze map"]')?.checkVisibility(),
      summaryShown: document.querySelector('[data-testid="fit-summary"]')!.checkVisibility(),
      status: document.querySelector('[role="status"]')!.textContent,
    };
  }, {
    generate: BUTTON.generate,
    hex: 'Hex' satisfies LabelStyle,
    decimal: 'Decimal' satisfies LabelStyle,
  });
  expect(during).toEqual({
    generateOff: true, stepsOff: ['true', 'true'], downloadsShown: 0, printSheet: null, seedShown: '70', mapShown: true, summaryShown: false, status: 'Modelling drawer…',
  });

  await waitForRun(page);
  await expect(u.stepToggle('3 Download')).toBeEnabled();
  await expect(u.label).toHaveText('0046h');
  await expectChosen(u, 'Hex');
  await expect(u.style('Hex'), 'a keyboard user keeps their place').toBeFocused();
  expect(await runs(page)).toHaveLength(2);
});

test("the style can't change while a maze is being made", async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('70');
  await openSection(page, 'Check your maze');
  // Pressed in one go, so the run can't end in between.
  await u.style('Hex').evaluate((hex, generate) => {
    (generate as HTMLButtonElement).click();
    (hex as HTMLButtonElement).click();
  }, await u.generate.elementHandle());
  await waitForRun(page);
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expectChosen(u, 'Binary dots');
  expect(await runs(page)).toHaveLength(1);
});

test('a re-engraved drawer that fails a fit test keeps the maze but not the downloads', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 70);
  await expect(u.stepToggle('3 Download')).toBeEnabled();
  const maze = await mazeShown(u);

  await failNextRun(page, 'fit test');
  await u.style('Hex').click();
  await waitForRun(page);
  await expect(u.alert).toContainText("failed the fit test 'Walls block'");
  await expect(u.label).toHaveText('0046h');
  expect(await mazeShown(u)).toEqual(maze);
  await expectNoDownloads(u, NO_DRAWER);
});

test('when re-engraving breaks, the maze stays and the same style can be tried again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 70);
  await expect(u.stepToggle('3 Download')).toBeEnabled();
  const maze = await mazeShown(u);

  await failNextRun(page, 'crash');
  await u.style('Hex').click();
  await expect(u.alert).toHaveText('Something went wrong while building the maze. Please try again.');
  expect(await mazeShown(u)).toEqual(maze);
  await expectNoDownloads(u, NO_DRAWER);
  // The label and the link stay with the last drawer that was made.
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expect(page).toHaveURL('/?seed=70&label=binary');

  await u.style('Hex').click();
  await waitForRun(page);
  await expect(u.stepToggle('3 Download')).toBeEnabled();
  await expect(u.alert).toBeHidden();
  await expect(u.label).toHaveText('0046h');
  await expect(page).toHaveURL('/?seed=70&label=hex');
  const { bytes } = await download(page, u.stl);
  expect(await engravedIn(bytes)).toEqual({ style: 'hex', text: '0046h', seed: 70 });
});

test('choosing the style the drawer already has makes nothing again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 70);
  await expect(u.stepToggle('3 Download')).toBeEnabled();
  await u.style('Binary dots').click();
  await expectChosen(u, 'Binary dots');
  await expect(u.stepToggle('3 Download')).toBeEnabled();
  expect(await runs(page)).toHaveLength(1);
});

test('a drawer that fails a fit test still shows its label in the chosen style', async ({ page }) => {
  await page.goto('/');
  await failNextRun(page, 'fit test');
  const u = makerPage(page);
  await openSection(page, 'Check your maze');
  await u.style('Hex').click();
  await generateSeed(page, 70);
  await expect(u.alert).toContainText("failed the fit test 'Walls block'");
  await expect(u.label).toHaveText('0046h');
  await expect(u.result).not.toContainText('big dot');
  await expectNoDownloads(u, NO_DRAWER);
});
