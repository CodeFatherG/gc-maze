// The Maker loads, closes and tests the box with the solution, but the Recipient may be watching, so the
// on-page map keeps the route hidden until asked. Sheets must look like the reference generator's, the download must be
// the sheet for the seed used, and Print must put only the sheet on paper, on one page, and only when the Maker asks for it.
import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { labelText } from '../../src/domain/drawer-production/label.ts';
import { layOutMaze } from '../../src/domain/maze-design/maze.ts';
import { sheetLayout, type SheetLayout } from '../../src/domain/solution-guide/sheet.ts';
import { download } from '../support/downloads.ts';
import { SHEET_LICENCE } from '../support/licence.ts';
import { generateSeed, makerPage, openSection } from '../support/maker-page.ts';
import { BUNDLE_URL, serveBundle } from '../support/page-bundle.ts';
import { printCalls, printSource, watchPrints } from '../support/print-calls.ts';
import { referenceMaze } from '../support/reference-maze.ts';

type Point = [x: number, y: number];
/** A drawing call recorded from the reference sheet: the fields of the text and line calls read here. */
interface ReferenceOp {
  op: string;
  text: string;
  fill: number[];
  ink: number[];
  /** How far right our text may run, when it is longer than the reference's. */
  mayReach?: number;
  width: number;
  joint: string | null;
  points: Point[];
}
/** A decoded PNG: size and RGBA pixels. */
interface Decoded {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}

const reference: { ops: ReferenceOp[] } = JSON.parse(
  fs.readFileSync(new URL('../fixtures/solution/sheet-seed70.json', import.meta.url), 'utf8'),
);
const referencePng = fs.readFileSync(new URL('../fixtures/solution/Solution_sheet_seed70.png', import.meta.url));

// The reference map: 62 px cells with the top-left corner at (100, 300).
const CELL = 62;
const toCell = ([x, y]: readonly [number, number]): Point => [(x - 100) / CELL, (y - 300) / CELL];
/** How far right our title and our line of stats may run, in pixels: both are longer than the reference's. */
const LONGER_LINE_END = 1560;
const MAP_REGION = { x0: 90, y0: 290, x1: 430, y1: 1265 };

/** The page, with the sheet it loads to print. */
const sheetPage = (page: Page) => ({ ...makerPage(page), printImage: page.getByTestId('print-sheet') });

/** Unit wall segments as sorted "c1,r1,c2,r2" keys; longer lines are split into cell-length pieces. */
function unitSegments(lines: Array<[Point, Point]>): string[] {
  const keys: string[] = [];
  const round = (v: number) => Math.round(v * 1e6) / 1e6;
  for (const [[ax, ay], [bx, by]] of lines) {
    const steps = Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay)));
    for (let i = 0; i < steps; i++) {
      const p = [ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps];
      const q = [ax + ((bx - ax) * (i + 1)) / steps, ay + ((by - ay) * (i + 1)) / steps];
      const [s, t] = [p, q].map((v) => v.map(round)).sort((m, n) => m[0] - n[0] || m[1] - n[1]);
      keys.push(`${s},${t}`);
    }
  }
  return keys.sort();
}

/** The sheet for the maze seed 70 makes, laid out outside the browser. */
const sheet70 = sheetLayout(layOutMaze(70), { text: labelText(70), dots: true }, SHEET_LICENCE);
const lines70 = sheet70.ops.flatMap((o) => (o.op === 'line' ? [o] : []));
const expectedWalls = () =>
  unitSegments(lines70.filter((o) => o.width === 5).map((o): [Point, Point] => [toCell(o.points[0]), toCell(o.points.at(-1)!)]));
const expectedRoute = () => lines70.find((o) => o.joint === 'curve')!.points.map(toCell);

const mapWalls = (map: Locator) =>
  map.locator('[data-part="wall"]').evaluateAll((els) =>
    els.map((el): [Point, Point] => [
      [Number(el.getAttribute('x1')), Number(el.getAttribute('y1'))],
      [Number(el.getAttribute('x2')), Number(el.getAttribute('y2'))],
    ]),
  );
const routePoints = (map: Locator) =>
  map
    .locator('[data-part="route"]')
    .evaluate((el) => el.getAttribute('points')!.trim().split(/[\s,]+/).map(Number))
    .then((n) => n.reduce<number[][]>((pts, v, i) => (i % 2 ? pts.at(-1)!.push(v) : pts.push([v]), pts), []));

function expectClose(actual: number[][], expected: number[][]): void {
  expect(actual.length).toBe(expected.length);
  actual.forEach((p, i) => {
    expect(Math.abs(p[0] - expected[i][0]), `point ${i} x`).toBeLessThan(1e-6);
    expect(Math.abs(p[1] - expected[i][1]), `point ${i} y`).toBeLessThan(1e-6);
  });
}

test('an accepted maze shows its map with the route hidden', async ({ page }) => {
  await page.goto('/');
  const u = await generateSeed(page, 70);
  await expect(u.map).toBeVisible();
  await expect(u.map).not.toHaveAccessibleName(/Pull|Push|Slide/);
  expect(unitSegments(await mapWalls(u.map))).toEqual(expectedWalls());
  const start = u.map.locator('[data-part="start"]');
  await expect(start).toHaveCount(1);
  expect(Number(await start.getAttribute('cx'))).toBeCloseTo(2.5, 6);
  expect(Number(await start.getAttribute('cy'))).toBeCloseTo(0.5, 6);
  await expect(u.route).toHaveCount(0);
});

test('Show solution draws the route in red, Hide solution hides it, and a new run starts hidden', async ({ page }) => {
  await page.goto('/');
  const u = await generateSeed(page, 70);
  await expect(u.map).toHaveAccessibleName(/route hidden$/);

  await u.showSolution.click();
  await expect(u.map).toHaveAccessibleName(/route shown in red$/);
  const route = u.route;
  await expect(route).toBeVisible();
  expectClose(await routePoints(u.map), expectedRoute());
  const [r, g, b] = (await route.evaluate((el) => getComputedStyle(el).stroke)).match(/\d+(\.\d+)?/g)!.map(Number);
  expect(r).toBeGreaterThanOrEqual(150);
  expect(g).toBeLessThanOrEqual(60);
  expect(b).toBeLessThanOrEqual(80);
  await expect(u.hideSolution).toBeVisible();

  await u.hideSolution.focus();
  await page.keyboard.press('Enter');
  await expect(route).toHaveCount(0);
  await expect(u.map).toHaveAccessibleName(/route hidden$/);

  await u.showSolution.click();
  await expect(route).toBeVisible();
  await generateSeed(page, 11893);
  await expect(u.map).toHaveAccessibleName(/^Maze map for seed 11893.*route hidden$/);
  await expect(u.route).toHaveCount(0);
  await expect(u.showSolution).toBeVisible();

  // Each control is reached by Tab from its section's heading, and shows a focus ring.
  for (const [section, control] of [['Check your maze', u.showSolution], ['Your gift box', u.sheet], ['Your gift box', u.print]] as const) {
    await openSection(page, section);
    await u.sectionToggle(section).focus();
    const focused = () => control.evaluate((el) => el === document.activeElement);
    for (let i = 0; i < 40 && !(await focused()); i++) await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    const ring = await control.evaluate((el) => {
      const s = getComputedStyle(el);
      return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2;
    });
    expect(ring, await control.getAttribute('aria-label') ?? 'Show solution').toBe(true);
  }
});

/** Paint a sheet in the page with the site's own painter. */
async function paint(page: Page, layout: SheetLayout): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ([url, sheet]) => {
      const png: Uint8Array = await (await import(url)).sheetPng(sheet);
      let binary = '';
      for (const byte of png) binary += String.fromCharCode(byte);
      return btoa(binary);
    },
    [BUNDLE_URL, layout] as const,
  );
  return Buffer.from(base64, 'base64');
}

/** Decode a PNG and the reference's in the page and compare them: the map pixel by pixel, the text by where its ink sits. */
async function compareWithReference(page: Page, oursPng: Buffer) {
  return page.evaluate(
    async ({ ours, ref, texts, region }: { ours: string; ref: string; texts: ReferenceOp[]; region: typeof MAP_REGION }) => {
      const decode = async (b64: string): Promise<Decoded> => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = canvas.getContext('2d')!; // OffscreenCanvas always has a 2D context
        ctx.drawImage(bitmap, 0, 0);
        return { w: bitmap.width, h: bitmap.height, data: ctx.getImageData(0, 0, bitmap.width, bitmap.height).data };
      };
      const a = await decode(ours);
      const b = await decode(ref);
      // Ink classes: black walls and text, red route and warning, green start dot.
      const cls = (img: Decoded, x: number, y: number) => {
        const i = (y * img.w + x) * 4;
        const [r, g, bl] = [img.data[i], img.data[i + 1], img.data[i + 2]];
        if (r < 100 && g < 100 && bl < 100) return 1;
        if (r > 120 && g < 80 && bl < 100) return 2;
        if (g > 90 && r < 60 && bl < 120) return 3;
        return 0;
      };
      const near = (img: Decoded, x: number, y: number, c: number) => {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) if (cls(img, x + dx, y + dy) === c) return true;
        }
        return false;
      };
      const matched = (from: Decoded, to: Decoded) => {
        let ink = 0;
        let hit = 0;
        for (let y = region.y0; y <= region.y1; y++) {
          for (let x = region.x0; x <= region.x1; x++) {
            const c = cls(from, x, y);
            if (!c) continue;
            ink++;
            if (near(to, x, y, c)) hit++;
          }
        }
        return ink ? hit / ink : 0;
      };
      const textProblems: string[] = [];
      const boxes: number[][] = [];
      for (const t of texts) {
        const want = t.fill[0] > 120 ? 2 : 1;
        const [x0, y0, x1, y1] = [t.ink[0] - 8, t.ink[1] - 8, (t.mayReach ?? t.ink[2]) + 8, t.ink[3] + 8];
        boxes.push([x0, y0, x1, y1]);
        let minX = Infinity;
        let maxX = -Infinity;
        for (let y = Math.max(0, y0); y <= Math.min(a.h - 1, y1); y++) {
          for (let x = Math.max(0, x0); x <= Math.min(a.w - 1, x1); x++) {
            if (cls(a, x, y) === want) {
              minX = Math.min(minX, x);
              maxX = Math.max(maxX, x);
            }
          }
        }
        const span = maxX >= minX ? maxX - minX + 1 : 0;
        if (span < 0.6 * (t.ink[2] - t.ink[0])) textProblems.push(`"${t.text}": ink spans ${span} px of ${t.ink[2] - t.ink[0]}`);
      }
      const inside = (x: number, y: number) =>
        (x >= region.x0 && x <= region.x1 && y >= region.y0 && y <= region.y1) ||
        boxes.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
      let stray = 0;
      for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (cls(a, x, y) && !inside(x, y)) stray++;
      return {
        size: [a.w, a.h],
        mapOursInRef: matched(a, b),
        mapRefInOurs: matched(b, a),
        textProblems,
        stray,
      };
    },
    {
      ours: oursPng.toString('base64'),
      ref: referencePng.toString('base64'),
      // Our title also says the kind of maze, and our line of stats differs, so both may run further right than the reference's.
      // The difficulty is a line of our own.
      texts: [...reference.ops
        .filter((o) => o.op === 'text' && o.text.trim())
        .map((o) => (/ dead ends\.$|: solution \(/.test(o.text) ? { ...o, mayReach: LONGER_LINE_END } : o)),
        { op: 'text', text: 'Difficulty: Normal', fill: [0, 0, 0], ink: [1000, 112, 1240, 142], width: 0, joint: null, points: [] }],
      region: MAP_REGION,
    },
  );
}

test("the reference's maze for seed 70 paints the reference's sheet: size, text positions and map", async ({ page }) => {
  await serveBundle(page, `export { sheetPng } from './src/infrastructure/solution-guide/paint.ts';`);
  await page.goto('/');
  // Without a licence line: that is the site's own, and the reference has none.
  const png = await paint(page, sheetLayout(referenceMaze(70), { text: labelText(70), dots: true }, ''));
  const result = await compareWithReference(page, png);
  expect(result.size).toEqual([1800, 2200]);
  expect(result.mapRefInOurs, "share of the reference map's ink matched in ours").toBeGreaterThanOrEqual(0.99);
  expect(result.mapOursInRef, "share of our map's ink matched in the reference").toBeGreaterThanOrEqual(0.99);
  expect(result.textProblems).toEqual([]);
  expect(result.stray, 'ink pixels outside every reference text and the map').toBe(0);
});

test("the seed 70 sheet download is that seed's sheet, named after it", async ({ page }) => {
  await serveBundle(page, `export { sheetPng } from './src/infrastructure/solution-guide/paint.ts';`);
  await page.goto('/');
  const u = await generateSeed(page, 70);
  await openSection(page, 'Your gift box');
  await expect(u.sheet).toBeEnabled();
  const { name, bytes: png } = await download(page, u.sheet);
  expect(name).toBe('Solution_sheet_sparse_seed70.png');
  expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([sheet70.width, sheet70.height]);
  expect(png.equals(await paint(page, sheet70)), 'the same picture as the sheet laid out outside the browser').toBe(true);
});

test('Print shows only the sheet and fits it on one page', async ({ page }) => {
  await watchPrints(page);
  await page.goto('/');
  const u = sheetPage(page);

  // Printing the page some other way, before a run: the page as it is, never a sheet.
  await page.emulateMedia({ media: 'print' });
  await expect(u.h1).toBeVisible();
  await expect(u.printImage).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  // Seed 33338 has 39 moves, the most of any sparse maze, so its sheet has the most on it.
  await generateSeed(page, 33338);
  await openSection(page, 'Your gift box');
  await expect(u.print).toBeEnabled();
  // Browsers keep every image a page has loaded, so a sheet nobody prints would only use up memory.
  expect(await printSource(page), 'no sheet is loaded until the Maker prints').toBeNull();

  // Printing the page some other way, after a released run: still the page, not the sheet.
  await page.emulateMedia({ media: 'print' });
  await expect(u.h1).toBeVisible();
  await expect(u.printImage).toBeHidden();

  // The Print button: only the sheet, at its full size, once however often it is pressed while the sheet loads.
  const sheetOnly = { marker: true, h1: false, image: true, natural: [1800, 2200] };
  await u.print.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect.poll(() => printCalls(page)).toEqual([sheetOnly]);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

  // Pressed again later: the same sheet again.
  await u.print.click();
  await expect.poll(() => printCalls(page)).toEqual([sheetOnly, sheetOnly]);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  expect(await page.evaluate(() => document.documentElement.hasAttribute('data-print-sheet'))).toBe(false);
  await expect(u.h1).toBeVisible();

  // One page: print with the sheet marker the Print button sets.
  await page.evaluate(() => document.documentElement.setAttribute('data-print-sheet', ''));
  for (const format of ['A4', 'Letter']) {
    const pdf = (await page.pdf({ format })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page(?!s)/g) ?? [], `${format} pages`).toHaveLength(1);
    expect(pdf, `${format} holds the sheet image`).toMatch(/\/Subtype\s*\/Image/);
  }
});

test('a new maze cancels a sheet still loading for print', async ({ page }) => {
  await watchPrints(page);
  // Sheets are loaded from memory, too fast to interrupt, so here each comes from an address of its own, and the first
  // is held until the next maze is made.
  await page.addInitScript(() => {
    let made = 0;
    const real = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (of) => (of instanceof Blob && of.type === 'image/png' ? `/test-sheet-${++made}.png` : real(of));
  });
  let letGo = () => {};
  const held = new Promise<void>((resolve) => { letGo = resolve; });
  // Any picture of another size will do for the first sheet: it must be told apart from the second.
  const firstSheet = fs.readFileSync(new URL('../../site/fixed_parts/thumbs/base-hidden.png', import.meta.url));
  await page.route('**/test-sheet-*.png', async (route) => {
    const first = route.request().url().endsWith('/test-sheet-1.png');
    if (first) await held;
    // A request the page has given up on can no longer be answered.
    await route.fulfill({ contentType: 'image/png', body: first ? firstSheet : referencePng }).catch(() => {});
  });
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 55);
  await openSection(page, 'Your gift box');
  await expect(u.print).toBeEnabled();
  await Promise.all([page.waitForRequest('**/test-sheet-1.png'), u.print.click()]);

  await generateSeed(page, 70);
  await expect(u.map).toHaveAccessibleName(/^Maze map for seed 70\b/);
  await openSection(page, 'Your gift box');
  await expect(u.print).toBeEnabled();
  letGo();
  // Load the first sheet again after it: once this copy is shown, the held one would have loaded and printed too.
  await page.evaluate(async () => {
    const copy = new Image();
    copy.src = '/test-sheet-1.png';
    await copy.decode();
    for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
  });
  expect(await printCalls(page), 'the last maze is not printed').toEqual([]);

  await u.print.click();
  await expect.poll(() => printCalls(page), 'the new maze prints once').toMatchObject([{ marker: true, natural: [1800, 2200] }]);
});

test("a sheet that can't load prints nothing, and Print works again once it can", async ({ page }) => {
  await watchPrints(page);
  // Sheets are loaded from memory, where a test can't make them fail, so here they come from an address it controls.
  await page.addInitScript(() => {
    const real = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (of) => (of instanceof Blob && of.type === 'image/png' ? '/test-sheet.png' : real(of));
  });
  let canLoad = false;
  await page.route('**/test-sheet.png', (route) =>
    canLoad ? route.fulfill({ contentType: 'image/png', body: referencePng }) : route.abort());
  await page.goto('/');
  const u = makerPage(page);
  await generateSeed(page, 70);
  await openSection(page, 'Your gift box');
  await expect(u.print).toBeEnabled();

  await Promise.all([page.waitForEvent('requestfailed'), u.print.click()]);
  await expect.poll(() => printSource(page), 'the failed sheet is let go').toBeNull();
  expect(await printCalls(page)).toEqual([]);
  await expect(u.h1, 'any other print still shows the page').toBeVisible();
  expect(await page.evaluate(() => document.documentElement.hasAttribute('data-print-sheet'))).toBe(false);

  canLoad = true;
  await u.print.click();
  await expect.poll(async () => (await printCalls(page)).length).toBe(1);
});
