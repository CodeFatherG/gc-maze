// The Maker chooses how the seed is engraved: binary dots, a puzzle in themselves, or hex or decimal digits that just
// read as the number. The page, the drawer file and the solution sheet must all show the seed in the chosen style.
// The choice sits beside the maze, so a Maker who likes a maze can change its label without finding it again.
import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { sheetLayout } from '../../src/domain/solution-guide/sheet.ts';
import { labelHasDots } from '../../src/domain/drawer-production/label.ts';
import { BUNDLE_URL, serveBundle } from '../support/page-bundle.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { DRAWER_MIN, decodeSeedLabel, meshReport, readBinaryStl, readZip, stlToManifold } from '../support/stl-check.ts';

const STYLES = ['Binary dots', 'Hex', 'Decimal'] as const;
type StyleName = (typeof STYLES)[number];

const ui = (page: Page) => ({
  seed: page.getByLabel('Seed', { exact: true }),
  preset: (name: 'Normal' | 'Hard') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  style: (name: StyleName) =>
    page.getByRole('region', { name: 'Check your maze' }).getByRole('group', { name: 'Seed label' }).getByRole('button', { name, exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
  label: page.getByTestId('seed-label'),
  map: page.getByRole('img', { name: /^Maze map for seed/ }),
  route: page.getByRole('img', { name: /^Maze map for seed/ }).locator('[data-part="route"]'),
  zip: page.getByRole('button', { name: 'Download everything (.zip)' }),
  stl: page.getByRole('button', { name: 'Download drawer only (.stl)' }),
  sheet: page.getByRole('button', { name: 'Download solution sheet (.png)' }),
  print: page.getByRole('button', { name: 'Print solution sheet' }),
});
type Ui = ReturnType<typeof ui>;

async function expectChosen(u: Ui, chosen: StyleName): Promise<void> {
  for (const name of STYLES) await expect(u.style(name)).toHaveAttribute('aria-pressed', String(name === chosen));
}

async function run(u: Ui): Promise<void> {
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
}

async function download(page: Page, button: Locator) {
  const [dl] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = await dl.path();
  return { name: dl.suggestedFilename(), bytes: fs.readFileSync(path), path };
}

/** The maze itself, without its label: seed, stats and map. */
async function mazeShown(u: Ui) {
  const stats = await u.result.locator('dl').innerText();
  return { seed: await u.seedUsed.innerText(), stats, map: await u.map.innerHTML() };
}

/** The maze is still shown, but nothing made from it can be taken away. */
async function expectNoDownloads(u: Ui): Promise<void> {
  for (const button of [u.zip, u.stl, u.sheet, u.print]) await expect(button).toBeDisabled();
}

/** Test-only: keep every run the page asks the worker for, and let failNextRun() make one fail. */
async function watchRuns(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__runs = [];
    window.__failNextRun = null;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      window.__runs.push(message);
      const fail = window.__failNextRun;
      window.__failNextRun = null;
      if (fail === 'crash') {
        this.terminate();
        // A stand-in for the browser's error event: the page reads only these.
        setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'crashed' } as ErrorEvent), 20);
        return undefined;
      }
      // 'no-pin' has the drawer tested in a box without its pin. The page never sends this.
      if (fail === 'fit test') message = { ...(message as object), fault: 'no-pin' };
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
}
const runs = (page: Page) => page.evaluate(() => window.__runs);
const failNextRun = (page: Page, how: 'crash' | 'fit test') =>
  page.evaluate((fail) => {
    window.__failNextRun = fail;
  }, how);

const engravedIn = async (stl: Uint8Array) => decodeSeedLabel(await stlToManifold(stl, DRAWER_MIN));

test('binary dots are engraved unless the Maker chooses otherwise', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await expectChosen(u, 'Binary dots');
  await u.seed.fill('11893');
  await run(u);
  await expect(u.result).toContainText('Seed label (big dot = 1)');
  await expect(u.label).toHaveText('0010 1110 0111 0101');
  const { bytes } = await download(page, u.stl);
  expect(await engravedIn(bytes)).toEqual({ style: 'binary', text: '0010 1110 0111 0101', seed: 11893 });
});

for (const [name, style, text] of [['Hex', 'hex', '2E75h'], ['Decimal', 'decimal', '11893']] as const) {
  test(`choosing ${name} engraves, shows and prints the seed that way`, async ({ page }) => {
    await serveBundle(page, `export { sheetPng } from './src/infrastructure/solution-guide/paint.ts';`);
    await page.goto('/');
    const u = ui(page);
    await u.style(name).click();
    await expectChosen(u, name);
    await u.seed.fill('11893');
    await run(u);
    await expect(u.label).toHaveText(text);
    await expect(u.result).toContainText('Seed label');
    await expect(u.result).not.toContainText('big dot');

    const stl = await download(page, u.stl);
    expect(stl.name).toBe('3_Card_drawer_seed11893.stl');
    expect(await engravedIn(stl.bytes)).toEqual({ style, text, seed: 11893 });
    const { nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies } = meshReport(readBinaryStl(stl.bytes));
    expect({ nan, degenerate, edgesNotSharedByTwo, directedEdgesRepeated, bodies }).toEqual(
      { nan: 0, degenerate: 0, edgesNotSharedByTwo: 0, directedEdgesRepeated: 0, bodies: 1 },
    );

    const sheet = await download(page, u.sheet);
    expect(sheet.name).toBe('Solution_sheet_seed11893.png');
    const painted = await page.evaluate(
      async ([url, layout]) => Array.from<number>(await (await import(url)).sheetPng(layout)),
      [BUNDLE_URL, sheetLayout(layOutMaze(11893), { text, dots: labelHasDots(style) })] as const,
    );
    expect(sheet.bytes.equals(Buffer.from(painted)), 'the same picture as the sheet laid out outside the browser').toBe(true);

    const zip = await download(page, u.zip);
    expect(zip.name).toBe('Gift_Card_Slide_and_Seek_seed11893.zip');
    const { entries } = readZip(zip.path);
    expect(entries[stl.name].equals(stl.bytes), 'the zip holds the same drawer').toBe(true);
    expect(entries[sheet.name].equals(sheet.bytes), 'the zip holds the same sheet').toBe(true);
  });
}

test('a maze picked by difficulty is engraved in the chosen style', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await fixRandomStart(page, 70); // from 70, Hard takes seed 74
  await u.style('Hex').click();
  await u.preset('Hard').click();
  for (const [name, style, text] of [['Hex', 'hex', '004Ah'], ['Decimal', 'decimal', '74']] as const) {
    await u.style(name).click();
    await run(u);
    await expect(u.seedUsed).toHaveText('74');
    await expect(u.label).toHaveText(text);
    const { bytes } = await download(page, u.stl);
    expect(await engravedIn(bytes)).toEqual({ style, text, seed: 74 });
  }
});

test('choosing a style before there is a maze makes nothing', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = ui(page);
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
  const u = ui(page);
  await fixRandomStart(page, 70); // from 70, Hard takes seed 74
  await u.preset('Hard').click();
  await run(u);
  await expect(u.label).toHaveText('0000 0000 0100 1010');
  await page.getByRole('button', { name: 'Show solution' }).click();
  await expect(u.route).toBeVisible();
  const maze = await mazeShown(u);

  // A pick by difficulty would now settle on another seed, so only the maze shown can give 74 again.
  await fixRandomStart(page, 71);
  await u.style('Hex').click();
  await expect(u.generate).toBeEnabled();
  await expectChosen(u, 'Hex');
  await expect(u.label).toHaveText('004Ah');
  await expect(u.result).not.toContainText('big dot');
  await expect(u.status).toHaveText('Done. Using seed 74.');
  await expect(page).toHaveURL('/?seed=74&label=hex');
  await expect(u.route, 'the solution stays shown').toBeVisible();
  expect(await mazeShown(u)).toEqual(maze);

  const stl = await download(page, u.stl);
  expect(await engravedIn(stl.bytes)).toEqual({ style: 'hex', text: '004Ah', seed: 74 });
  const sheet = await download(page, u.sheet);
  const painted = await page.evaluate(
    async ([url, layout]) => Array.from<number>(await (await import(url)).sheetPng(layout)),
    [BUNDLE_URL, sheetLayout(layOutMaze(74), { text: '004Ah', dots: labelHasDots('hex') })] as const,
  );
  expect(sheet.bytes.equals(Buffer.from(painted)), 'the sheet shows the new label').toBe(true);
  const { entries } = readZip((await download(page, u.zip)).path);
  expect(entries[stl.name].equals(stl.bytes), 'the zip holds the new drawer').toBe(true);
  expect(entries[sheet.name].equals(sheet.bytes), 'the zip holds the new sheet').toBe(true);

  await expect(u.preset('Hard'), 'what the Maker asked for in step 1 is untouched').toHaveAttribute('aria-pressed', 'true');
  await expect(u.seed).toHaveValue('');

  await u.seed.fill('70');
  await run(u);
  await expect(u.label).toHaveText('0046h');
  await expectChosen(u, 'Hex');
});

test('while the maze is re-engraved, it stays on screen with every download withdrawn', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  await run(u);
  await expect(u.stl).toBeEnabled();

  // Pressed and read in one go, so the run can't end in between.
  const during = await page.evaluate(() => {
    const button = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === name)!;
    const usable = (name: string) => !button(name).disabled && button(name).getAttribute('aria-disabled') !== 'true';
    button('Hex').focus();
    button('Hex').click();
    button('Decimal').click(); // too late: Hex is being made
    return {
      usable: ['Generate maze', 'Download everything (.zip)', 'Download drawer only (.stl)', 'Download solution sheet (.png)',
        'Print solution sheet'].filter(usable),
      printSheet: document.querySelector('[data-testid="print-sheet"]')?.getAttribute('src') || null,
      seedShown: (document.querySelector('[data-testid="seed-used"]') as HTMLElement).innerText,
      mapShown: document.querySelector('[role="img"][aria-label^="Maze map"], svg[aria-label^="Maze map"]')?.checkVisibility(),
      summaryShown: document.querySelector('[data-testid="fit-summary"]')!.checkVisibility(),
      status: document.querySelector('[role="status"]')!.textContent,
    };
  });
  expect(during).toEqual({
    usable: [], printSheet: null, seedShown: '70', mapShown: true, summaryShown: false, status: 'Modelling drawer…',
  });

  await expect(u.stl).toBeEnabled();
  await expect(u.sheet).toBeEnabled();
  await expect(u.zip).toBeEnabled();
  await expect(u.label).toHaveText('0046h');
  await expectChosen(u, 'Hex');
  await expect(u.style('Hex'), 'a keyboard user keeps their place').toBeFocused();
  expect(await runs(page)).toHaveLength(2);
});

test("the style can't change while a maze is being made", async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  // Pressed in one go, so the run can't end in between.
  await u.style('Hex').evaluate((hex) => {
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Generate maze')!.click();
    (hex as HTMLButtonElement).click();
  });
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expectChosen(u, 'Binary dots');
  expect(await runs(page)).toHaveLength(1);
});

test('a re-engraved drawer that fails a fit test keeps the maze but not the downloads', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  await run(u);
  await expect(u.stl).toBeEnabled();
  const maze = await mazeShown(u);

  await failNextRun(page, 'fit test');
  await u.style('Hex').click();
  await expect(u.alert).toContainText("failed the fit test 'Walls block'");
  await expect(u.label).toHaveText('0046h');
  expect(await mazeShown(u)).toEqual(maze);
  await expectNoDownloads(u);
});

test('when re-engraving breaks, the maze stays and the same style can be tried again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  await run(u);
  await expect(u.stl).toBeEnabled();
  const maze = await mazeShown(u);

  await failNextRun(page, 'crash');
  await u.style('Hex').click();
  await expect(u.alert).toHaveText('Something went wrong while building the maze. Please try again.');
  expect(await mazeShown(u)).toEqual(maze);
  await expectNoDownloads(u);
  // The label and the link stay with the last drawer that was made.
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expect(page).toHaveURL('/?seed=70&label=binary');

  await u.style('Hex').click();
  await expect(u.stl).toBeEnabled();
  await expect(u.alert).toBeHidden();
  await expect(u.label).toHaveText('0046h');
  await expect(page).toHaveURL('/?seed=70&label=hex');
  const { bytes } = await download(page, u.stl);
  expect(await engravedIn(bytes)).toEqual({ style: 'hex', text: '0046h', seed: 70 });
});

test('choosing the style the drawer already has makes nothing again', async ({ page }) => {
  await watchRuns(page);
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('70');
  await run(u);
  await expect(u.stl).toBeEnabled();
  await u.style('Binary dots').click();
  await expectChosen(u, 'Binary dots');
  await expect(u.stl).toBeEnabled();
  expect(await runs(page)).toHaveLength(1);
});

test('a drawer that fails a fit test still shows its label in the chosen style', async ({ page }) => {
  // Test-only: ask the worker to test the drawer in a box without its pin. The page never sends this.
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      if (message && typeof message === 'object' && 'seed' in message) message = { ...message, fault: 'no-pin' };
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/');
  const u = ui(page);
  await u.style('Hex').click();
  await u.seed.fill('70');
  await run(u);
  await expect(u.alert).toContainText("failed the fit test 'Walls block'");
  await expect(u.label).toHaveText('0046h');
  await expect(u.result).not.toContainText('big dot');
  await expect(u.stl).toBeDisabled();
});
