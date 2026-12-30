// The Maker can choose a dense maze, with about twice the positions, in the same size present. Its drawer fits only a dense
// base, so everything the Maker sees, saves and shares must be for the same kind of maze, and say which kind it is.
import { test, expect, type Page } from '@playwright/test';
import { labelText } from '../../src/domain/drawer-production/label.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { sheetLayout } from '../../src/domain/solution-guide/sheet.ts';
import { download } from '../support/downloads.ts';
import { SHEET_LICENCE } from '../support/licence.ts';
import { customise, makeMaze, makerPage, openSection, pressGenerate, showPresent, waitForRun, type MakerPage, type MazeKind } from '../support/maker-page.ts';
import { printCalls, watchPrints } from '../support/print-calls.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { DESKTOP, PHONE } from '../support/screens.ts';
import { DENSE, DRAWER_MIN, decodeSeedLabel, readMaze, readZip, routeStats, stlToManifold } from '../support/stl-check.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';

const MIXING = /sparse and dense drawers and bases can't be mixed/i;

/** The page, with what only these tests use. */
const densePage = (page: Page) => ({
  ...makerPage(page),
  baseSection: page.getByRole('region', { name: 'Base', exact: true }),
  downloadStep: page.getByRole('region', { name: '3 Download', exact: true }),
});

async function expectKind(u: MakerPage, chosen: MazeKind): Promise<void> {
  for (const name of ['Sparse', 'Dense'] as const) await expect(u.kind(name)).toHaveAttribute('aria-pressed', String(name === chosen));
}

/** The box base in the list of files. */
async function baseOffered(page: Page): Promise<string | undefined> {
  await openSection(page, 'Your gift box');
  return (await makerPage(page).part('Box base').getAttribute('href'))?.split('/').pop();
}

test('a dense maze is dense in everything the Maker sees and saves', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  const u = densePage(page);
  await expectKind(u, 'Sparse');
  await u.kind('Dense').click();
  await expectKind(u, 'Dense');
  await expect(u.preset('Normal')).toHaveAttribute('aria-pressed', 'true');
  await fixRandomStart(page, 70);
  await pressGenerate(page);

  await expect(u.kindMade).toHaveText('Dense maze');
  const seed = Number(await u.seedUsed.innerText());
  const maze = layOutMaze(seed, 'dense');
  expect(seed, 'dense seed 70 is Normal').toBe(70);
  await expect(u.stat('difficulty')).toHaveText('Normal');
  await expect(u.stat('moves')).toHaveText('28');
  await expect(u.stat('pushes')).toHaveText('2');
  await expect(u.stat('wrong-slides')).toHaveText('11');
  await expect(u.summary).toContainText('All 126 walls block');
  await expect(page).toHaveURL(`/?seed=${seed}&label=binary&maze=dense`);

  // The map: 7 columns, starting in the middle one, with every wall and the way out.
  await expect(u.map).toHaveAccessibleName(`Maze map for seed ${seed} (dense), route hidden`);
  await expect(u.map.locator('[data-part="wall"]')).toHaveCount(126 + 2 * (7 + 22) - 1);
  await expect(u.map.locator('[data-part="start"]')).toHaveAttribute('cx', '3.5');
  const [left, top, width, height] = (await u.map.getAttribute('viewBox'))!.split(' ').map(Number);
  expect(left <= 0 && top <= 0 && left + width >= 7 && top + height >= 22, 'the whole map is in the picture').toBe(true);
  await u.showSolution.click();
  await expect(u.route).toHaveAttribute('points', new RegExp(`^3\\.5,0\\.5 3\\.5,1\\.5 3\\.5,2\\.5 .*${maze.exitCol}\\.5,22\\.`));

  // The drawer, read back from its file.
  const stl = await download(page, u.stl);
  expect(stl.name).toBe(`3_Card_drawer_dense_seed${seed}.stl`);
  const drawer = await stlToManifold(stl.bytes, DRAWER_MIN);
  const { open, exits } = await readMaze(drawer, DENSE);
  expect([open.size, exits]).toEqual([153, [maze.exitCol]]);
  expect(routeStats(open, maze.exitCol, DENSE)).toEqual({ moves: maze.stats.moves, pushes: maze.stats.pushes });
  expect((await decodeSeedLabel(drawer)).seed).toBe(seed);

  // The whole present.
  await openSection(page, 'Check your maze');
  await expect(u.drawerPicture).toHaveAccessibleName(`3D view of the drawer for seed ${seed} (dense)`);
  await showPresent(page);
  await expect(u.presentPicture).toHaveAccessibleName(`3D view of your present for seed ${seed} (dense): rosette bow, hidden floor base`);
  await expect(u.downloadStep).toContainText(`dense maze, seed ${seed}`);
  await customise(page, 'Base', u.base(/^Small window/));
  const sheet = await download(page, u.sheet);
  expect(sheet.name).toBe(`Solution_sheet_dense_seed${seed}.png`);
  const zip = await download(page, u.everything);
  expect(zip.name).toBe(`Gift_Card_Slide_and_Seek_dense_seed${seed}.zip`);
  const { names, entries } = readZip(zip.path);
  expect(names.filter((name) => name.includes('Box_base'))).toEqual(['2_Box_base_cutout_peek_dense.stl']);
  expect(sha256(entries['2_Box_base_cutout_peek_dense.stl'])).toBe(SUPPLIED['2_Box_base_cutout_peek_dense.stl']);
  expect(entries[stl.name]?.equals(stl.bytes)).toBe(true);
  expect(entries[sheet.name]?.equals(sheet.bytes)).toBe(true);
  expect(entries['Print_notes.txt'].toString('utf8').replace(/\s+/g, ' ')).toMatch(MIXING);
});

test('the box parts follow the kind of maze made, with a warning not to mix them', async ({ page }) => {
  await page.goto('/');
  const u = densePage(page);
  await expect(u.mazeKinds).toContainText('Dense has twice the positions and adds an Expert level. Its drawer and base only work with each other.');
  await makeMaze(page, 70);
  expect(await baseOffered(page)).toBe('2_Box_base.stl');
  await expect(u.files).toContainText(MIXING);
  await openSection(page, 'Base');
  await expect(u.baseSection).toContainText(/these are the sparse bases/i);
  await expect(u.baseSection).toContainText(MIXING);
  const sparsePicture = await u.bases.locator('img').first().getAttribute('src');

  await openSection(page, 'Your maze');
  await u.kind('Dense').click();
  await makeMaze(page, 70);
  await openSection(page, 'Base');
  await expect(u.baseSection).toContainText(/these are the dense bases/i);
  await expect(u.baseSection).toContainText(MIXING);
  expect(await u.bases.locator('img').first().getAttribute('src')).not.toBe(sparsePicture);
  for (const [base, file] of [
    [/^Hidden floor/, '2_Box_base_dense.stl'],
    [/^Small window/, '2_Box_base_cutout_peek_dense.stl'],
    [/^Open floor/, '2_Box_base_cutout_open_dense.stl'],
  ] as const) {
    await customise(page, 'Base', u.base(base));
    const got = await download(page, u.part('Box base'));
    expect(got.name).toBe(file);
    expect(sha256(got.bytes)).toBe(SUPPLIED[file]);
  }

  await openSection(page, 'Your maze');
  await u.kind('Sparse').click();
  await makeMaze(page, 70);
  await openSection(page, 'Base');
  await expect(u.base(/^Open floor/), 'the base picked stays picked').toBeChecked();
  expect(await baseOffered(page)).toBe('2_Box_base_cutout_open.stl');
});

test('a dense link brings the dense maze back, and a new label style keeps it dense', async ({ page }) => {
  await page.goto('/?seed=70&label=hex&maze=dense');
  const u = densePage(page);
  await expectKind(u, 'Dense');
  await expect(u.seed).toHaveValue('70');
  await pressGenerate(page);
  await expect(u.kindMade).toHaveText('Dense maze');
  const map = await u.map.innerHTML();
  await expect(page).toHaveURL('/?seed=70&label=hex&maze=dense');

  await openSection(page, 'Your maze');
  await u.kind('Sparse').click(); // only the next Generate uses it
  await openSection(page, 'Check your maze');
  await u.style('Decimal').click();
  await waitForRun(page);
  await expect(u.label).toHaveText('70');
  await expect(u.kindMade).toHaveText('Dense maze');
  expect(await u.map.innerHTML()).toBe(map);
  await expect(page).toHaveURL('/?seed=70&label=decimal&maze=dense');
  expect((await download(page, u.stl)).name).toBe('3_Card_drawer_dense_seed70.stl');
});

test('choosing the other kind leaves the maze made and its download alone until the next Generate', async ({ page }) => {
  await page.goto('/');
  const u = densePage(page);
  await u.kind('Dense').click();
  await makeMaze(page, 70);
  await openSection(page, 'Your maze');
  await u.kind('Sparse').click();
  await expect(u.seed, 'a typed seed stays').toHaveValue('70');
  await expect(u.kindMade).toHaveText('Dense maze');
  expect(await baseOffered(page), 'the parts still match the maze made').toBe('2_Box_base_dense.stl');
  const dense = await download(page, u.everything);
  expect(dense.name).toBe('Gift_Card_Slide_and_Seek_dense_seed70.zip');
  expect(readZip(dense.path).names).toContain('2_Box_base_dense.stl');

  await pressGenerate(page);
  await expect(u.kindMade).toHaveText('Sparse maze');
  await expect(u.map).toHaveAccessibleName('Maze map for seed 70, route hidden');
  await expect(page).toHaveURL('/?seed=70&label=binary');
  const sparse = await download(page, u.everything);
  expect(sparse.name).toBe('Gift_Card_Slide_and_Seek_sparse_seed70.zip');
  expect(readZip(sparse.path).names).toContain('2_Box_base.stl');
});

test('Expert is offered only for a dense maze, and leaving dense with it chosen picks Hard and says so', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  const u = densePage(page);
  const announced = page.locator('#step-maze [aria-live="polite"]').filter({ hasText: 'Expert is only for dense mazes, so Hard is chosen.' });
  const levels = u.difficulty.getByRole('button');
  await expect(levels).toHaveText(['Easy', 'Normal', 'Hard']);
  for (const name of ['Easy', 'Normal', 'Hard'] as const) {
    await u.preset(name).click();
    await u.kind('Dense').click();
    await expect(levels).toHaveText(['Easy', 'Normal', 'Hard', 'Expert']);
    await expect(u.preset(name), 'the level stays').toHaveAttribute('aria-pressed', 'true');
    await expect(u.echo, 'the phone bar says what Generate will make').toHaveText(`Dense · ${name}`);
    await u.kind('Sparse').click();
    await expect(u.preset(name)).toHaveAttribute('aria-pressed', 'true');
    await expect(u.echo).toHaveText(name);
  }
  await expect(announced).toHaveCount(0);

  await u.kind('Dense').click();
  await u.preset('Expert').click();
  await expect(u.echo).toHaveText('Dense · Expert');
  await u.kind('Sparse').click();
  await expect(levels).toHaveText(['Easy', 'Normal', 'Hard']);
  await expect(u.preset('Hard')).toHaveAttribute('aria-pressed', 'true');
  await expect(u.echo).toHaveText('Hard');
  await expect(announced).toBeVisible();
  // Text for screen readers alone also counts as visible, but is a pixel wide.
  expect((await announced.boundingBox())!.width, 'everyone can read why').toBeGreaterThan(100);

  const leaveExpert = async () => {
    await u.kind('Dense').click();
    await expect(announced, 'it no longer holds').toHaveCount(0);
    await u.preset('Expert').click();
    await u.kind('Sparse').click();
    await expect(announced).toBeVisible();
  };
  await leaveExpert();
  await u.preset('Easy').click();
  await expect(announced, 'the Maker has picked a level').toHaveCount(0);
  await leaveExpert();
  await u.seed.fill('70');
  await expect(announced, 'the Maker has typed a seed').toHaveCount(0);
});

test('Expert makes an Expert dense maze', async ({ page }) => {
  await page.goto('/');
  const u = densePage(page);
  await u.kind('Dense').click();
  await u.preset('Expert').click();
  await fixRandomStart(page, 70);
  await pressGenerate(page);
  await expect(u.seedUsed).toHaveText('71');
  await expect(u.kindMade).toHaveText('Dense maze');
  await expect(u.stat('difficulty')).toHaveText('Expert');
  await expect(u.stat('moves')).toHaveText('16');
  await expect(u.stat('pushes')).toHaveText('1');
  await expect(u.stat('wrong-slides')).toHaveText('50');
  await expect(u.stepToggle('3 Download')).toBeEnabled();
});

// The most moves of any maze need two columns of steps. The most moves that still fit in one make the tallest sheet for a card. The
// sheet for cash has more to say and a drawing, so its notes end lower. The most moves of any sparse maze fill its lists the furthest.
for (const [name, kind, seed, moves, heights] of [
  ['longest dense', 'Dense', 25523, 51, { card: 2200, cash: 2420 }],
  ['tallest dense', 'Dense', 9297, 48, { card: 2300, cash: 2420 }],
  ['longest sparse', 'Sparse', 33338, 39, { card: 2200, cash: 2200 }],
] as const) {
  test(`the ${name} sheet keeps every line apart and prints on one page, for a card and for cash`, async ({ page }) => {
    await watchPrints(page);
    await page.goto('/');
    const u = densePage(page);
    await u.kind(kind).click();
    await makeMaze(page, seed);
    await expect(u.stat('moves')).toHaveText(String(moves));
    const mazeKind = kind === 'Dense' ? 'dense' : 'sparse';
    const printed: Array<{ marker: boolean; natural: number[] }> = [];
    for (const gift of ['card', 'cash'] as const) {
      const sheet = sheetLayout(layOutMaze(seed, mazeKind), { text: labelText(seed), dots: true }, SHEET_LICENCE, gift);
      expect(sheet.height, gift).toBe(heights[gift]);

      // Measured in the browser, in the font the sheet is painted in.
      const problems = await page.evaluate(({ width, height, ops }) => {
        const ctx = document.createElement('canvas').getContext('2d')!; // a page canvas always has one
        const boxes = ops.flatMap((op) => {
          if (op.op !== 'text' || !op.text.trim()) return [];
          ctx.font = `${op.bold ? 'bold ' : ''}${op.size}px "DejaVu Sans", sans-serif`;
          return [{ text: op.text, x0: op.x, x1: op.x + ctx.measureText(op.text).width, y0: op.y, y1: op.y + op.size * 1.17 }];
        });
        const lines = ops.flatMap((op) => {
          if (op.op !== 'line') return [];
          const [xs, ys] = [op.points.map(([x]) => x), op.points.map(([, y]) => y)];
          return [{ text: 'a line', x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }];
        });
        const outside = [...boxes, ...lines].filter((b) => b.x1 > width || b.y1 > height).map((b) => `outside: ${b.text}`);
        const overlapping = boxes.flatMap((a, i) => [...boxes.slice(i + 1), ...lines]
          .filter((b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1).map((b) => `overlap: ${a.text} / ${b.text}`));
        return [...outside, ...overlapping];
      }, sheet);
      expect(problems, gift).toEqual([]);

      await openSection(page, 'Your gift box');
      if (gift === 'cash') await u.extra('Cash cover').check();
      await u.print.click();
      printed.push({ marker: true, natural: [1800, heights[gift]] });
      await expect.poll(() => printCalls(page)).toMatchObject(printed);
      await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

      // One page: print with the sheet marker the Print button sets.
      await page.evaluate(() => document.documentElement.setAttribute('data-print-sheet', ''));
      for (const format of ['A4', 'Letter']) {
        const pdf = (await page.pdf({ format })).toString('latin1');
        expect(pdf.match(/\/Type\s*\/Page(?!s)/g) ?? [], `${gift}, ${format} pages`).toHaveLength(1);
        expect(pdf, `${gift}, ${format} holds the sheet image`).toMatch(/\/Subtype\s*\/Image/);
      }
      await page.evaluate(() => document.documentElement.removeAttribute('data-print-sheet'));
    }
  });
}
