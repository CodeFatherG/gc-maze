// The Maker chooses how the seed is engraved: binary dots, a puzzle in themselves, or hex or decimal digits that just
// read as the number. The page, the drawer file and the solution sheet must all show the seed in the chosen style.
import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { layOutMaze } from '../../src/maze/maze.ts';
import { sheetLayout } from '../../src/solution/sheet.ts';
import { BUNDLE_URL, serveBundle } from '../support/page-bundle.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { DRAWER_MIN, decodeSeedLabel, meshReport, readBinaryStl, readZip, stlToManifold } from '../support/stl-check.ts';

const STYLES = ['Binary dots', 'Hex', 'Decimal'] as const;
type StyleName = (typeof STYLES)[number];

const ui = (page: Page) => ({
  seed: page.getByLabel('Seed', { exact: true }),
  preset: (name: 'Normal' | 'Hard') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  style: (name: StyleName) => page.getByRole('group', { name: 'Seed label' }).getByRole('button', { name, exact: true }),
  generate: page.getByRole('button', { name: 'Generate maze' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
  label: page.getByTestId('seed-label'),
  zip: page.getByRole('button', { name: 'Download everything (.zip)' }),
  stl: page.getByRole('button', { name: 'Download drawer only (.stl)' }),
  sheet: page.getByRole('button', { name: 'Download solution sheet (.png)' }),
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
    await serveBundle(page, `export { sheetPng } from './src/solution/paint.ts';`);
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
      [BUNDLE_URL, sheetLayout(layOutMaze(11893), text, style)] as const,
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

test('the style stays chosen, and changing it alone changes nothing already made', async ({ page }) => {
  await page.goto('/');
  const u = ui(page);
  await u.style('Hex').click();
  await u.seed.fill('70');
  await run(u);
  await expect(u.label).toHaveText('0046h');
  await expectChosen(u, 'Hex');

  await u.style('Decimal').click();
  await expectChosen(u, 'Decimal');
  await expect(u.label).toHaveText('0046h');
  await expect(u.status).toHaveText('Done. Using seed 70.');
  await expect(u.stl).toBeEnabled();
  const { bytes } = await download(page, u.stl);
  expect((await engravedIn(bytes)).style, 'the drawer on offer is still the one that was made').toBe('hex');

  await u.preset('Normal').click();
  await expectChosen(u, 'Decimal');
  await u.seed.fill('70');
  await expectChosen(u, 'Decimal');
  await run(u);
  await expect(u.label).toHaveText('70');
  await expectChosen(u, 'Decimal');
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
