// Drawer downloads: offered only after the drawer passes every fit test, withdrawn when another run starts,
// blocked with the failed test named. The solution sheet travels with the drawer and is blocked with it, and so
// does the full download, which stays on the page but can't be used.
import { test, expect, type Browser, type Page } from '@playwright/test';
import {
  readBinaryStl,
  meshReport,
  stlToManifold,
  extents,
  shapeDifference,
  inPocket,
  notchFaults,
  readZip,
  stampIn,
  DRAWER_EXTENTS,
  DRAWER_MIN,
  STAMP_VOLUME,
} from '../support/stl-check.ts';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer } from '../../src/domain/drawer-production/make-drawer.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { download } from '../support/downloads.ts';
import { BUTTON, generateSeed, makerPage, pressGenerate, waitForRun, type MakerPage, type MazeKind } from '../support/maker-page.ts';
import { printCalls, printSource, watchPrints } from '../support/print-calls.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { sha256, SUPPLIED } from '../support/supplied-parts.ts';
import { failNextRun } from '../support/worker-failures.ts';
import { holdWorker } from '../support/held-worker.ts';
import { MEASUREMENTS, recordTimings } from '../support/timing.ts';

const SUMMARY =
  "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear";
const FAILED = 'Something went wrong while building the maze. Please try again.';

async function expectReleased(u: MakerPage): Promise<void> {
  await expect(u.summary).toBeVisible();
  await expect(u.everything).toBeEnabled();
  await expect(u.stl).toBeEnabled();
  await expect(u.sheet).toBeEnabled();
  await expect(u.print).toBeEnabled();
}

async function expectNoDownloads(u: MakerPage, page: Page): Promise<void> {
  await expect(u.everything).toBeVisible();
  await expect(u.everything).toBeDisabled();
  await expect(u.stl).toBeHidden();
  await expect(u.sheet).toBeHidden();
  await expect(u.print).toBeHidden();
  expect(await printSource(page)).toBeNull();
}

test('a run shows each phase in order, and the page stays usable while it works', async ({ page }) => {
  // The maze and the drawer are made in the worker. If the page made them itself, it would freeze for as long as that
  // takes, and it would show them here although nothing from the worker has reached it.
  const worker = await holdWorker(page);
  await page.goto('/');
  const u = makerPage(page);
  await u.seed.fill('11893');
  await u.generate.click();

  await expect(u.status).toHaveText(/^Building maze…/);
  await expect(u.generate).toBeDisabled();
  const base = u.base(/^Open floor/);
  await base.check();
  await expect(base, 'the page answers while the maze is made').toBeChecked();
  await expect(u.result).toBeHidden();

  await worker.next();
  await expect(u.status).toHaveText('Modelling drawer…');
  await worker.next();
  await expect(u.status).toHaveText('Testing fit…');
  await expect(u.result, 'no maze before the worker is done').toBeHidden();
  await worker.next();
  await expect(u.status).toHaveText('Done. Using seed 11893.');
  await expect(u.seedUsed).toHaveText('11893');
  await expectReleased(u);
});

test.describe('released drawers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('seed 11893 is released with its label, summary and downloads', async ({ page }) => {
    const u = await generateSeed(page, 11893);
    await expect(u.seedUsed).toHaveText('11893');
    await expect(u.stat('difficulty')).toHaveText('Easy');
    await expect(u.stat('moves')).toHaveText('14');
    await expect(u.stat('pushes')).toHaveText('0');
    await expect(u.stat('wrong-slides')).toHaveText('10');
    await expect(u.label).toHaveText('0010 1110 0111 0101');
    await expect(u.summary).toHaveText(SUMMARY);
    await expectReleased(u);
    await expect(u.alert.filter({ hasText: /\S/ })).toHaveCount(0);
  });

  test('the seed 11893 drawer download is the drawer that seed makes outside the browser', async ({ page }) => {
    // Outside the browser, drawers are held to the reference generator's.
    const u = await generateSeed(page, 11893);
    await expectReleased(u);
    const file = await download(page, u.stl);
    expect(file.name).toBe('3_Card_drawer_sparse_seed11893.stl');
    readBinaryStl(file.bytes); // binary STL, size matches its triangle count
    const ours = await stlToManifold(file.bytes);
    const { min, size } = extents(ours);
    for (const v of min) expect(Math.abs(v)).toBeLessThan(1e-4);
    size.forEach((v, i) => expect(Math.abs(v - DRAWER_EXTENTS[i])).toBeLessThanOrEqual(0.05));
    const made = makeDrawer(await loadEngine(), layOutMaze(11893));
    if (!made.released) throw new Error(`the drawer made outside the browser failed ${made.failedTest}`);
    expect(shapeDifference(ours, await stlToManifold(made.stl))).toBeLessThan(1);
  });

  test('the zip holds everything for the present and is a standard zip', async ({ page }) => {
    const u = await generateSeed(page, 11893);
    await expectReleased(u);
    const zip = await download(page, u.everything);
    const stl = await download(page, u.stl);
    const sheet = await download(page, u.sheet);
    expect(zip.name).toBe('Gift_Card_Slide_and_Seek_sparse_seed11893.zip');
    const contents = readZip(zip.path);
    expect(contents.ok).toBe(true);
    const parts = [
      '1_Box_top.stl',
      '2_Box_base.stl',
      '4_Ribbon_print_upside_down.stl',
      '5_Twist_pin_print_lying_flat.stl',
      '5_Disc_print_flat.stl',
      '6_Bow_rosette.stl', // the bow chosen until the Maker picks another
    ];
    expect([...contents.names].sort()).toEqual(
      [...parts, '3_Card_drawer_sparse_seed11893.stl', 'Solution_sheet_sparse_seed11893.png', 'Print_notes.txt', 'LICENSE.txt'].sort(),
    );
    for (const part of parts) expect(sha256(contents.entries[part]), `${part} is the supplied part`).toBe(SUPPLIED[part]);
    expect(Buffer.compare(contents.entries['3_Card_drawer_sparse_seed11893.stl'], stl.bytes)).toBe(0);
    expect(Buffer.compare(contents.entries['Solution_sheet_sparse_seed11893.png'], sheet.bytes)).toBe(0);
  });

  test('a Hard pick names every file after the seed used', async ({ page }) => {
    // From a start of 70, Hard takes seed 71.
    const u = makerPage(page);
    await fixRandomStart(page, 70);
    await u.preset('Hard').click();
    await pressGenerate(page);
    await expect(u.seedUsed).toHaveText('71');
    await expectReleased(u);
    expect((await download(page, u.stl)).name).toBe('3_Card_drawer_sparse_seed71.stl');
    expect((await download(page, u.everything)).name).toBe('Gift_Card_Slide_and_Seek_sparse_seed71.zip');
    expect((await download(page, u.sheet)).name).toBe('Solution_sheet_sparse_seed71.png');
  });

  test('the seed 70 drawer download is a clean printable mesh with the stamp and four ears in its card pocket, and both finger notches', async ({ page }) => {
    const u = await generateSeed(page, 70);
    await expectReleased(u);
    const file = await download(page, u.stl);
    const stl = readBinaryStl(file.bytes);
    expect(file.bytes.length).toBe(84 + 50 * stl.count);
    const report = meshReport(stl);
    expect(report.nan).toBe(0);
    expect(report.degenerate).toBe(0);
    expect(report.edgesNotSharedByTwo).toBe(0);
    expect(report.directedEdgesRepeated).toBe(0);
    expect(report.bodies).toBe(1);
    expect(report.signedVolume).toBeGreaterThan(0);
    const drawer = await stlToManifold(file.bytes, DRAWER_MIN); // the geometry kernel accepts it as a solid
    const stamp = await stampIn(drawer);
    expect(stamp.decompose()).toHaveLength(11);
    expect(Math.abs(stamp.volume() - STAMP_VOLUME)).toBeLessThan(0.1);
    const ears = await inPocket(drawer);
    expect(ears.decompose()).toHaveLength(4);
    expect(ears.volume()).toBeCloseTo(36.3, 1);
    const { left, right } = await notchFaults(drawer);
    expect(left, 'the left wall has a finger notch').toBeLessThan(0.01);
    expect(right, 'the right wall has a finger notch').toBeLessThan(0.01);
  });
});

test('a drawer that fails a fit test blocks every download and names the test, but still shows the map', async ({ page }) => {
  await page.goto('/');
  await failNextRun(page, 'fit test');
  const u = await generateSeed(page, 70);
  await expect(u.alert).toHaveText(
    "Seed 70's drawer failed the fit test 'Walls block', so it can't be downloaded. Please try another seed.",
  );
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.stat('moves')).toHaveText('12');
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expect(u.everything).toBeVisible();
  await expect(u.stl).toBeVisible();
  await expect(u.everything).toBeDisabled();
  await expect(u.stl).toBeDisabled();
  await expect(u.sheet).toBeVisible();
  await expect(u.print).toBeVisible();
  await expect(u.sheet).toBeDisabled();
  await expect(u.print).toBeDisabled();
  expect(await printSource(page)).toBeNull();
  await expect(u.summary).toBeHidden();
  await expect(u.map).toBeVisible();
  await u.showSolution.click();
  await expect(u.route).toBeVisible();
});

test('starting another run withdraws the previous downloads', async ({ page }) => {
  await watchPrints(page);
  await page.goto('/');
  const u = makerPage(page);
  const release11893 = async () => {
    await generateSeed(page, 11893);
    await expect(u.seedUsed).toHaveText('11893');
    await expectReleased(u);
    // Its sheet is loaded for printing too, so there is one to withdraw.
    const printed = (await printCalls(page)).length;
    await u.print.click();
    await expect.poll(async () => (await printCalls(page)).length).toBe(printed + 1);
    expect(await printSource(page)).not.toBeNull();
  };

  // (a) a request with neither a difficulty nor a seed
  await release11893();
  await generateSeed(page, '');
  await expect(u.alert).toHaveText('Choose a difficulty or enter a seed.');
  await expectNoDownloads(u, page);

  // (b) an invalid seed
  await release11893();
  await generateSeed(page, 'abc');
  await expect(u.alert).toHaveText('Seed must be a whole number from 0 to 65535.');
  await expectNoDownloads(u, page);

  // (c) while the next run is in progress, then its own files once released (a Normal pick from 71 takes 72)
  await release11893();
  await fixRandomStart(page, 71);
  await u.preset('Normal').click();
  const during = await page.evaluate((names) => {
    const byName = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === name);
    const usable = (b: HTMLButtonElement | undefined) =>
      !!b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && b.offsetParent !== null;
    byName(names.generate)!.click();
    return {
      zip: usable(byName(names.everything)),
      stl: usable(byName(names.stl)),
      sheet: usable(byName(names.sheet)),
      print: usable(byName(names.print)),
      printSource: document.querySelector('[data-testid="print-sheet"]')?.getAttribute('src') || null,
    };
  }, BUTTON);
  expect(during).toEqual({ zip: false, stl: false, sheet: false, print: false, printSource: null });
  await waitForRun(page);
  await expect(u.seedUsed).toHaveText('72');
  await expectReleased(u);
  expect((await download(page, u.stl)).name).toBe('3_Card_drawer_sparse_seed72.stl');
  expect((await download(page, u.everything)).name).toBe('Gift_Card_Slide_and_Seek_sparse_seed72.zip');

  // (d) a run that crashes
  await release11893();
  await failNextRun(page, 'crash');
  await generateSeed(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expectNoDownloads(u, page);
});

test("when the geometry engine can't load, an error shows and Generate works again", async ({ page, context }) => {
  await context.route('**/*.wasm', (route) => route.abort());
  await page.goto('/');
  let u = await generateSeed(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expectNoDownloads(u, page);
  await expect(u.generate).toBeEnabled();

  await context.unroute('**/*.wasm');
  u = await generateSeed(page, 70);
  await expect(u.seedUsed).toHaveText('70');
  await expectReleased(u);
});

test('every first run after opening the page finishes, and its speed is recorded', async ({ browser }) => {
  // The site's target for a desktop is one second. A test machine can be slow or busy, so the times are recorded to
  // compare between runs, and never judged here.
  const took: number[] = [];
  const longest: number[] = [];
  try {
    for (let i = 0; i < MEASUREMENTS; i++) {
      const run = await firstRun(browser);
      took.push(run.took);
      longest.push(run.longestTask);
    }
  } finally {
    // A run that fails must not lose the times of those before it: they may show why.
    recordTimings('first run, from Generate to Done', took);
    recordTimings('longest page task in a first run', longest);
  }
});

test('the seeds that take the most tries are made and released too, and their speed is recorded', async ({ browser }) => {
  // These take far longer than most. The times are recorded, never judged: see above.
  for (const [seed, kind, difficulty] of [[64743, 'Sparse', 'Hard'], [53006, 'Dense', 'Easy']] as const) {
    const run = await firstRun(browser, { seed, kind, difficulty });
    recordTimings(`${kind.toLowerCase()} seed ${seed}, from Generate to Done`, [run.took]);
  }
});

/**
 * Open the page afresh and make a seed. Gives the time from Generate to Done and the longest time the page was busy
 * without a break (0 if never for 50 ms), in ms.
 */
async function firstRun(
  browser: Browser,
  { seed, kind, difficulty }: { seed: number; kind: MazeKind; difficulty: string } = { seed: 11893, kind: 'Sparse', difficulty: 'Easy' },
): Promise<{ took: number; longestTask: number }> {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    window.__doneAt = null;
    window.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__longTasks.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: 'longtask', buffered: true });
    document.addEventListener('DOMContentLoaded', () => {
      const status = document.querySelector('[role="status"]')!; // the page always has its status line
      new MutationObserver(() => {
        if (window.__doneAt === null && /^Done/.test(status.textContent)) window.__doneAt = performance.now();
      }).observe(status, { childList: true, characterData: true, subtree: true });
    });
  });
  await page.goto('/');
  // Without this, a browser that can't report long tasks would be recorded as a page that is never busy.
  expect(await page.evaluate(() => PerformanceObserver.supportedEntryTypes), 'what the browser can observe').toContain('longtask');
  const u = makerPage(page);
  await u.kind(kind).click();
  await u.seed.fill(String(seed));
  const clickedAt = await u.generate.evaluate((button: HTMLButtonElement) => {
    const t = performance.now();
    button.click();
    return t;
  });
  await waitForRun(page);
  await expect(u.summary).toBeVisible();
  await expect(u.stat('difficulty')).toHaveText(difficulty);
  const { doneAt, longTasks } = await page.evaluate(() => ({ doneAt: window.__doneAt, longTasks: window.__longTasks }));
  expect(doneAt, 'the status reached "Done"').not.toBeNull();
  await page.close();
  // The press's own task starts just before the press, so count every task that ends after it.
  const during = longTasks.filter((t) => t.start + t.duration > clickedAt);
  return { took: doneAt! - clickedAt, longestTask: Math.max(0, ...during.map((t) => t.duration)) };
}
