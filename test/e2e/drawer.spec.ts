// Drawer downloads: offered only after the drawer passes every fit test, withdrawn when another run starts,
// blocked with the failed test named. The solution sheet travels with the drawer and is blocked with it, and so
// does the full download, which stays on the page but can't be used.
import { test, expect, type Browser, type Locator, type Page } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  readBinaryStl,
  meshReport,
  stlToManifold,
  extents,
  shapeDifference,
  readZip,
  DRAWER_EXTENTS,
} from '../support/stl-check.ts';
import { loadEngine } from '../../src/infrastructure/drawer-production/engine.ts';
import { makeDrawer } from '../../src/domain/drawer-production/make-drawer.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { fixRandomStart } from '../support/random-start.ts';
import { MEASUREMENTS, assertMedianUnder } from '../support/timing.ts';

const SUMMARY =
  "Route clear · Exit clear · All 56 walls block · No sideways escape · Can't lift or over-push · First pull clear";
const SUPPLIED: Record<string, string> = JSON.parse(
  fs.readFileSync(new URL('../fixtures/fixed-parts.sha256.json', import.meta.url), 'utf8'),
);
const sha256 = (bytes: Buffer) => crypto.createHash('sha256').update(bytes).digest('hex');
const FAILED = 'Something went wrong while building the maze. Please try again.';

const ui = (page: Page) => ({
  seed: page.getByLabel('Seed', { exact: true }),
  preset: (name: 'Easy' | 'Normal' | 'Hard') =>
    page.getByRole('group', { name: 'Difficulty' }).getByRole('button', { name, exact: true }),
  generate: page.getByRole('button', { name: 'Generate' }),
  status: page.getByRole('status'),
  alert: page.getByRole('alert'),
  result: page.getByTestId('result'),
  seedUsed: page.getByTestId('seed-used'),
  label: page.getByTestId('seed-label'),
  summary: page.getByTestId('fit-summary'),
  zip: page.getByRole('button', { name: 'Download everything (.zip)' }),
  stl: page.getByRole('button', { name: 'Download drawer only (.stl)' }),
  sheet: page.getByRole('button', { name: 'Download solution sheet (.png)' }),
  print: page.getByRole('button', { name: 'Print solution sheet' }),
  map: page.getByRole('img', { name: /^Maze map for seed/ }),
  stat: (name: string) => page.getByTestId(`stat-${name}`),
});
type Ui = ReturnType<typeof ui>;

async function generate(page: Page, seed: number | string): Promise<Ui> {
  const u = ui(page);
  await u.seed.fill(String(seed));
  await u.generate.click();
  await expect(u.generate).toBeEnabled();
  return u;
}

/** Click a download button → { name, bytes }. */
async function download(page: Page, button: Locator) {
  const [dl] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return { name: dl.suggestedFilename(), bytes: fs.readFileSync(await dl.path()), path: await dl.path() };
}

/** The sheet image Print sends to paper, or null when there is none. */
const printSource = (page: Page) =>
  page.evaluate(() => document.querySelector('[data-testid="print-sheet"]')?.getAttribute('src') || null);

async function expectReleased(u: Ui): Promise<void> {
  await expect(u.summary).toBeVisible();
  await expect(u.zip).toBeEnabled();
  await expect(u.stl).toBeEnabled();
  await expect(u.sheet).toBeEnabled();
  await expect(u.print).toBeEnabled();
}

async function expectNoDownloads(u: Ui, page: Page): Promise<void> {
  await expect(u.zip).toBeVisible();
  await expect(u.zip).toBeDisabled();
  await expect(u.stl).toBeHidden();
  await expect(u.sheet).toBeHidden();
  await expect(u.print).toBeHidden();
  expect(await printSource(page)).toBeNull();
}

test('a run shows each phase in order and never blocks the page', async ({ browser }) => {
  // 200 ms is the usual limit for a page to feel quick to answer a tap. Maze work done on the main thread
  // instead of in the worker takes longer than that.
  const longest: number[] = [];
  const shown: number[][] = [];
  for (let i = 0; i < MEASUREMENTS; i++) {
    const run = await watchARun(browser);
    longest.push(run.longestTask);
    shown.push(run.phases);
  }
  // Judged before the phases, so the times are printed even when a slow page also skipped a phase.
  assertMedianUnder('longest main-thread task in a run', 200, longest);

  for (const phases of shown) {
    expect(phases, 'phases in the order shown').toEqual([...phases].sort((a, b) => a - b));
    expect(phases[0], 'the first phase shown').toBe(0);
    expect(phases.at(-1), 'the last phase shown').toBe(PHASES.length - 1);
  }
  // Modelling lasts a few milliseconds, so a stall at that moment can skip it. Most runs must still show it.
  for (const [i, phase] of PHASES.entries()) {
    const runs = shown.filter((phases) => phases.includes(i)).length;
    expect(runs, `runs that showed ${phase}, of ${JSON.stringify(shown)}`).toBeGreaterThan(MEASUREMENTS / 2);
  }
});

/** What the status line says in each phase of a run, in order. */
const PHASES = [/^Building maze…/, /^Modelling drawer…$/, /^Testing fit…$/, /^Done/];

/**
 * Run seed 11893 on a freshly opened page. Gives the phases its status line showed (as indexes into PHASES)
 * and its longest main-thread task in ms (0 if none was long).
 */
async function watchARun(browser: Browser): Promise<{ phases: number[]; longestTask: number }> {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    window.__statuses = [];
    window.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__longTasks.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: 'longtask', buffered: true });
    document.addEventListener('DOMContentLoaded', () => {
      const status = document.querySelector('[role="status"]')!; // the page always has its status line
      new MutationObserver(() => window.__statuses.push(status.textContent)).observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
  });
  await page.goto('/');
  // Without this, a browser that can't report long tasks would look like a page that never blocks.
  expect(await page.evaluate(() => PerformanceObserver.supportedEntryTypes), 'what the browser can observe').toContain('longtask');
  const u = ui(page);
  await u.seed.fill('11893');
  const clickedAt = await page.evaluate(() => performance.now());
  await u.generate.click();
  await expect(u.status).toHaveText(/^Done/);

  const statuses = await page.evaluate(() => window.__statuses);
  const phases = statuses.map((s) => PHASES.findIndex((phase) => phase.test(String(s)))).filter((i) => i >= 0);
  const longTasks = (await page.evaluate(() => window.__longTasks)).filter((t) => t.start >= clickedAt);
  await page.close();
  return { phases, longestTask: Math.max(0, ...longTasks.map((t) => t.duration)) };
}

test.describe('released drawers', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('seed 11893 is released with its label, summary and downloads', async ({ page }) => {
    const u = await generate(page, 11893);
    await expect(u.seedUsed).toHaveText('11893');
    await expect(u.stat('moves')).toHaveText('43');
    await expect(u.stat('pushes')).toHaveText('4');
    await expect(u.stat('turns')).toHaveText('30');
    await expect(u.stat('dead-ends')).toHaveText('10');
    await expect(u.label).toHaveText('0010 1110 0111 0101');
    await expect(u.summary).toHaveText(SUMMARY);
    await expectReleased(u);
    await expect(u.alert.filter({ hasText: /\S/ })).toHaveCount(0);
  });

  test('the seed 11893 drawer download is the drawer that seed makes outside the browser', async ({ page }) => {
    // Outside the browser, drawers are held to the reference generator's.
    const u = await generate(page, 11893);
    await expectReleased(u);
    const file = await download(page, u.stl);
    expect(file.name).toBe('3_Card_drawer_seed11893.stl');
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
    const u = await generate(page, 11893);
    await expectReleased(u);
    const zip = await download(page, u.zip);
    const stl = await download(page, u.stl);
    const sheet = await download(page, u.sheet);
    expect(zip.name).toBe('Gift_Card_Slide_and_Seek_seed11893.zip');
    const contents = readZip(zip.path);
    expect(contents.ok).toBe(true);
    const parts = [
      '1_Box_top_glue_on.stl',
      '2_Box_base.stl',
      '4_Ribbon_top_cross.stl',
      '5_Ribbon_side_x3.stl',
      '6_Ribbon_front_short.stl',
      '7_Bow_A_rosette.stl', // the bow chosen until the Maker picks another
    ];
    expect([...contents.names].sort()).toEqual(
      [...parts, '3_Card_drawer_seed11893.stl', 'Solution_sheet_seed11893.png', 'Print_notes.txt'].sort(),
    );
    for (const part of parts) expect(sha256(contents.entries[part]), `${part} is the supplied part`).toBe(SUPPLIED[part]);
    expect(Buffer.compare(contents.entries['3_Card_drawer_seed11893.stl'], stl.bytes)).toBe(0);
    expect(Buffer.compare(contents.entries['Solution_sheet_seed11893.png'], sheet.bytes)).toBe(0);
  });

  test('a Hard pick names every file after the seed used', async ({ page }) => {
    // From a start of 70, Hard takes seed 74.
    const u = ui(page);
    await fixRandomStart(page, 70);
    await u.preset('Hard').click();
    await u.generate.click();
    await expect(u.generate).toBeEnabled();
    await expect(u.seedUsed).toHaveText('74');
    await expectReleased(u);
    expect((await download(page, u.stl)).name).toBe('3_Card_drawer_seed74.stl');
    expect((await download(page, u.zip)).name).toBe('Gift_Card_Slide_and_Seek_seed74.zip');
    expect((await download(page, u.sheet)).name).toBe('Solution_sheet_seed74.png');
  });

  test('the seed 70 drawer download is a clean printable mesh', async ({ page }) => {
    const u = await generate(page, 70);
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
    await stlToManifold(file.bytes); // the geometry kernel accepts it as a solid
  });
});

test('a drawer that fails a fit test blocks every download and names the test, but still shows the map', async ({ page }) => {
  // Test-only: ask the worker to test the drawer in a box without its pin. The page never sends this.
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      if (message && typeof message === 'object' && 'seed' in message) message = { ...message, fault: 'no-pin' };
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/');
  const u = await generate(page, 70);
  await expect(u.alert).toHaveText(
    "Seed 70's drawer failed the fit test 'Walls block', so it can't be downloaded. Please try another seed.",
  );
  await expect(u.seedUsed).toHaveText('70');
  await expect(u.stat('moves')).toHaveText('44');
  await expect(u.label).toHaveText('0000 0000 0100 0110');
  await expect(u.zip).toBeVisible();
  await expect(u.stl).toBeVisible();
  await expect(u.zip).toBeDisabled();
  await expect(u.stl).toBeDisabled();
  await expect(u.sheet).toBeVisible();
  await expect(u.print).toBeVisible();
  await expect(u.sheet).toBeDisabled();
  await expect(u.print).toBeDisabled();
  expect(await printSource(page)).toBeNull();
  await expect(u.summary).toBeHidden();
  await expect(u.map).toBeVisible();
  await page.getByRole('button', { name: 'Show solution' }).click();
  await expect(u.map.locator('[data-part="route"]')).toBeVisible();
});

test('starting another run withdraws the previous downloads', async ({ page }) => {
  // Test-only: once armed, the next run's message makes the worker fail as if it had crashed.
  await page.addInitScript(() => {
    window.__crashNextRun = false;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: unknown, ...rest: [options?: StructuredSerializeOptions]) {
      if (window.__crashNextRun && message && typeof message === 'object' && 'seed' in message) {
        window.__crashNextRun = false;
        this.terminate();
        // A stand-in for the browser's error event: the page reads only these.
        setTimeout(() => this.onerror?.({ preventDefault() {}, message: 'crashed' } as ErrorEvent), 20);
        return undefined;
      }
      return post.call(this, message, ...rest);
    } as typeof post; // forwards both of postMessage's call forms unchanged
  });
  await page.goto('/');
  const u = ui(page);
  const release11893 = async () => {
    await generate(page, 11893);
    await expect(u.seedUsed).toHaveText('11893');
    await expectReleased(u);
  };

  // (a) a request with neither a difficulty nor a seed
  await release11893();
  await generate(page, '');
  await expect(u.alert).toHaveText('Choose a difficulty or enter a seed.');
  await expectNoDownloads(u, page);

  // (b) an invalid seed
  await release11893();
  await generate(page, 'abc');
  await expect(u.alert).toHaveText('Seed must be a whole number from 0 to 65535.');
  await expectNoDownloads(u, page);

  // (c) while the next run is in progress, then its own files once released (a Normal pick from 71 takes 72)
  await release11893();
  await fixRandomStart(page, 71);
  await u.preset('Normal').click();
  const during = await page.evaluate(() => {
    const byName = (name: string) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === name);
    const usable = (b: HTMLButtonElement | undefined) =>
      !!b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && b.offsetParent !== null;
    byName('Generate maze')!.click();
    return {
      zip: usable(byName('Download everything (.zip)')),
      stl: usable(byName('Download drawer only (.stl)')),
      sheet: usable(byName('Download solution sheet (.png)')),
      print: usable(byName('Print solution sheet')),
      printSource: document.querySelector('[data-testid="print-sheet"]')?.getAttribute('src') || null,
    };
  });
  expect(during).toEqual({ zip: false, stl: false, sheet: false, print: false, printSource: null });
  await expect(u.generate).toBeEnabled();
  await expect(u.seedUsed).toHaveText('72');
  await expectReleased(u);
  expect((await download(page, u.stl)).name).toBe('3_Card_drawer_seed72.stl');
  expect((await download(page, u.zip)).name).toBe('Gift_Card_Slide_and_Seek_seed72.zip');

  // (d) a run that crashes
  await release11893();
  await page.evaluate(() => {
    window.__crashNextRun = true;
  });
  await generate(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expectNoDownloads(u, page);
});

test("when the geometry engine can't load, an error shows and Generate works again", async ({ page, context }) => {
  await context.route('**/*.wasm', (route) => route.abort());
  await page.goto('/');
  let u = await generate(page, 70);
  await expect(u.alert).toHaveText(FAILED);
  await expectNoDownloads(u, page);
  await expect(u.generate).toBeEnabled();

  await context.unroute('**/*.wasm');
  u = await generate(page, 70);
  await expect(u.seedUsed).toHaveText('70');
  await expectReleased(u);
});

test('the first run after opening the page finishes within two seconds', async ({ browser }) => {
  // The site's target for a desktop is one second. Shared test machines can be slow, so the limit is double that:
  // it catches a large slowdown only. Phones have their own target, which only a real phone can check.
  const took: number[] = [];
  for (let i = 0; i < MEASUREMENTS; i++) took.push(await firstRunTime(browser));
  assertMedianUnder('first run, from Generate to Done', 2000, took);
});

/** Open the page afresh and give the time its first run takes, in ms. */
async function firstRunTime(browser: Browser): Promise<number> {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    window.__doneAt = null;
    document.addEventListener('DOMContentLoaded', () => {
      const status = document.querySelector('[role="status"]')!; // the page always has its status line
      new MutationObserver(() => {
        if (window.__doneAt === null && /^Done/.test(status.textContent)) window.__doneAt = performance.now();
      }).observe(status, { childList: true, characterData: true, subtree: true });
    });
  });
  await page.goto('/');
  const u = ui(page);
  await u.seed.fill('11893');
  const clickedAt = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Generate maze')!;
    const t = performance.now();
    button.click();
    return t;
  });
  await expect(u.summary).toBeVisible();
  const doneAt = await page.evaluate(() => window.__doneAt);
  expect(doneAt, 'the status reached "Done"').not.toBeNull();
  await page.close();
  return doneAt! - clickedAt;
}
