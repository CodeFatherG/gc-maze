// Measure how the page looks so it can be compared side by side with the old page it replaced: the same
// parts, in the same colours, in the same arrangement, with the same words. Sizes, spacing, fonts, corners
// and control shapes may differ.
// The old page is served from test/fixtures/look-baseline/ by a small server like serve.ts (same headers),
// with every file the fixture lacks taken from site/, so both pages are measured in the same browser with
// the same fonts and run the same domain code. The two domain modules the old page imports by URL (session and
// print kit) are bundled from the site's sources at start-up, since the site no longer serves them as files.
// Parts the old page never had are marked data-new-part; their words are left out of the comparison (their own
// tests check them), so every word the old page had is still compared. Step 1 was redesigned (the maze is now asked
// for by difficulty or by seed), so only its card, heading and Generate button are compared; its words are not.
// Wording the site changed on purpose is listed in REWORDED and compared in its new form.
// Items are found by role, label, test id or text, so they work on both pages' markup.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Locator, Page } from '@playwright/test';
import * as esbuild from 'esbuild';
import { parseHeaders } from './serve.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASELINE = path.resolve(HERE, '..', 'fixtures', 'look-baseline');
const SITE = path.resolve(HERE, '..', '..', 'site');
const ROOT = path.resolve(HERE, '..', '..');
// URL the old page imports → the site source that provides it.
const DOMAIN_MODULES: Record<string, string> = {
  '/session/session.js': 'src/session/session.ts',
  '/print-kit/print-kit.js': 'src/print-kit/print-kit.ts',
};
const EDGE = 2; // px of overlap still counted as "above" / "beside"

/** Where one part is and what colours it shows. */
interface Measures {
  fixed: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  background: string;
  borderColor?: string;
  backgroundImage?: string;
}
/** Everything compared for one page. */
export interface Look {
  items: Record<string, Measures | null>;
  texts: Record<string, string>;
  parents: Record<string, string | null>;
}
type Item = [key: string, parent: string | null, locator: Locator, opts?: { border?: boolean }];

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.stl': 'model/stl',
  '.wasm': 'application/wasm',
};

/** Serve the old page (its own page files; everything else from the real site) under the site's own headers. */
export async function startBaselineServer() {
  const rules = parseHeaders(await fs.readFile(path.join(SITE, '_headers'), 'utf8'));
  const headers = rules.filter((r) => r.pattern === '/*').flatMap((r) => r.headers);
  const bundled = new Map<string, Uint8Array>();
  for (const [url, source] of Object.entries(DOMAIN_MODULES)) {
    const out = await esbuild.build({
      entryPoints: [path.join(ROOT, source)], bundle: true, format: 'esm', target: 'es2022', write: false, logLevel: 'silent',
    });
    bundled.set(url, out.outputFiles[0].contents);
  }
  const server = http.createServer(async (req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    if (bundled.has(urlPath)) {
      for (const [name, value] of headers) res.setHeader(name, value);
      res.setHeader('Content-Type', TYPES['.js']);
      return res.writeHead(200).end(bundled.get(urlPath));
    }
    const rel = urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath;
    const inFixture = path.resolve(BASELINE, '.' + rel);
    const inSite = path.resolve(SITE, '.' + rel);
    if (!inFixture.startsWith(BASELINE + path.sep) || !inSite.startsWith(SITE + path.sep)) return res.writeHead(404).end();
    try {
      const file = await fs.access(inFixture).then(() => inFixture, () => inSite);
      const body = await fs.readFile(file);
      for (const [name, value] of headers) res.setHeader(name, value);
      res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
      res.writeHead(200).end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo; // listening on a TCP port, so never a pipe name
  return { url: `http://127.0.0.1:${port}/`, close: () => new Promise((r) => server.close(r)) };
}

/** Old wording → the wording that replaced it on purpose. */
const REWORDED: ReadonlyArray<readonly [old: string, now: string]> = [
  ['Pick a seed and the site checks that its maze is a fair puzzle.',
    'Pick a difficulty or a seed, and the site makes the maze and checks its drawer fits.'],
];

const STEPS = ['1 Your maze', '2 Check your maze', '3 Box & bow', '4 Download your gift box'];
const BOWS = ['A rosette', 'B classic', 'C pom-pom', 'D flat', 'E curling ribbon', 'F star', 'G big floppy',
  'H twisted loops', 'I snowflake', 'J holly'];

/** [key, parent key or null, (page) => Locator, { border }] */
function items(page: Page) {
  const banner = page.getByRole('banner');
  const main = page.getByRole('main');
  const nav = page.getByRole('navigation', { name: 'Steps' });
  const step = (i: number) => page.getByRole('region', { name: STEPS[i], exact: true });
  const fixed = page.getByRole('region', { name: 'Fixed parts', exact: true });
  const bow = page.getByRole('region', { name: 'Bow', exact: true });
  const notes = page.getByRole('region', { name: 'Print notes', exact: true });
  const group = page.getByRole('group', { name: 'Choose a bow' });
  const list: Item[] = [
    ['banner', null, banner],
    ['brand', 'banner', banner.getByText('Gift Card Slide & Seek', { exact: true })],
    ['nav', 'banner', nav],
    ...[0, 1, 2, 3].map((i): Item => [`nav-${i + 1}`, 'nav', nav.getByRole('link').nth(i)]),
    ['pill', 'banner', banner.getByText(/^(Runs on your device\. Nothing is uploaded\.|On your device)$/)],
    ['main', null, main],
    ['h1', 'main', page.getByRole('heading', { level: 1 })],
    ['lede', 'main', main.getByText(/^Pick a (seed and the site checks|difficulty or a seed)/)],
    ...[0, 1, 2, 3].flatMap((i): Item[] => [
      [`step-${i + 1}`, 'main', step(i), { border: true }],
      [`step-${i + 1}-h2`, `step-${i + 1}`, step(i).getByRole('heading', { level: 2 })],
    ]),
    ['generate', 'step-1', page.getByRole('button', { name: 'Generate maze' })],
    ['status', 'step-2', page.getByRole('status')],
    ['check-hint', 'step-2', step(1).getByText(/press generate maze/i)],
    ['alert', 'step-2', page.getByRole('alert')],
    ['result', 'step-2', page.getByTestId('result')],
    ['result-title', 'result', page.getByTestId('result').getByText('Your result', { exact: true })],
    ['seed-label', 'result', page.getByTestId('seed-label')],
    ['fit-summary', 'result', page.getByTestId('fit-summary')],
    ['download-zip', 'result', page.getByRole('button', { name: 'Download everything (.zip)' })],
    ['download-stl', 'result', page.getByRole('button', { name: 'Download drawer only (.stl)' })],
    ['seed-used', 'result', page.getByTestId('seed-used')],
    ...['moves', 'pushes', 'turns', 'dead-ends'].map((s): Item => [`stat-${s}`, 'result', page.getByTestId(`stat-${s}`)]),
    ...['Moves', 'Push-backs', 'Turns', 'Dead ends'].map((s): Item => [`stat-label-${s}`, 'result',
      page.getByTestId('result').getByText(s, { exact: true })]),
    ['step-intro', 'step-3', step(2).getByText(/^The box parts are the same for every maze/)],
    ['fixed', 'step-3', fixed, { border: true }],
    ['fixed-h3', 'fixed', fixed.getByRole('heading', { level: 3 })],
    ['fixed-hint', 'fixed', fixed.getByText(/^These are the same for every maze/)],
    ...['Box top', 'Box base', 'Ribbon cross', 'Side ribbon', 'Short front ribbon'].map((n, i): Item =>
      [`part-${i + 1}`, 'fixed', fixed.getByRole('link', { name: n, exact: true })]),
    ['part-what-1', 'fixed', fixed.getByText(/^Green\. Glues onto the base/)],
    ['bow', 'step-3', bow, { border: true }],
    ['bow-h3', 'bow', bow.getByRole('heading', { level: 3 })],
    ['bow-group', 'bow', group],
    ['bow-legend', 'bow', group.getByText('Choose a bow', { exact: true })],
    ...BOWS.map((n, i): Item => [`bow-card-${i + 1}`, 'bow',
      group.locator('label').filter({ has: page.getByRole('radio', { name: new RegExp(`^${n}`) }) }), { border: true }]),
    ['bow-img-1', 'bow', group.locator('label').filter({ has: page.getByRole('radio', { name: /^A rosette/ }) }).locator('img')],
    ['bow-files', 'bow', page.getByTestId('bow-files')],
    ['bow-chosen', 'bow-files', page.getByTestId('bow-files').getByText(/^Your bow:/)],
    ['bow-link', 'bow-files', page.getByTestId('bow-files').getByRole('link').first()],
    ['bow-notes', 'bow-files', page.getByTestId('bow-notes')],
    ['notes', 'step-3', notes, { border: true }],
    ['notes-h3', 'notes', notes.getByRole('heading', { level: 3 })],
    ...[0, 1, 2].map((i): Item => [`notes-h4-${i + 1}`, 'notes', notes.getByRole('heading', { level: 4 }).nth(i)]),
    ['assembly', 'notes', notes.getByRole('list', { name: 'Assembly order' })],
    ['download-text', 'step-4', step(3).getByText(/^Your drawer downloads from step 2/)],
  ];
  return list.map(([key, parent, locator, opts = {}]) => ({ key, parent, locator, border: !!opts.border }));
}

/** Measure one element (in page; must be self-contained). */
function measure(el: Element, border: boolean): Measures {
  const parse = (c: string): number | null => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return p.length > 3 ? p[3] : 1;
  };
  const bgOf = (e: Element): string => {
    for (let n: Element | null = e; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if ((parse(c) ?? 0) > 0.5) return c;
    }
    return 'rgb(255, 255, 255)';
  };
  let fixed = false;
  for (let n: Element | null = el; n; n = n.parentElement) if (getComputedStyle(n).position === 'fixed') fixed = true;
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  const out: Measures = {
    fixed,
    // Page coordinates, so scrolling doesn't count; fixed items keep screen coordinates.
    x: r.x + (fixed ? 0 : window.scrollX), y: r.y + (fixed ? 0 : window.scrollY), w: r.width, h: r.height,
    color: s.color, background: bgOf(el),
  };
  if (border) {
    out.borderColor = s.borderTopColor;
    out.backgroundImage = s.backgroundImage;
  }
  return out;
}

const normalise = (t: string): string => t.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();

/** text with each added part's words taken out once; throws if a part's words aren't there to take out. */
function withoutAdded(text: string, added: string[], where: string): string {
  let out = text;
  for (const raw of added) {
    const words = normalise(raw);
    if (!words) continue;
    const at = out.indexOf(words);
    if (at < 0) throw new Error(`the words of a part marked data-new-part aren't in ${where}: "${words}"`);
    out = normalise(`${out.slice(0, at)} ${out.slice(at + words.length)}`);
  }
  return out;
}

/** Everything compared for one page in its current state: { items: { key: measures | null }, texts }. */
export async function collect(page: Page): Promise<Look> {
  const out: Record<string, Measures | null> = {};
  for (const { key, locator, border } of items(page)) {
    const visible = locator.filter({ visible: true });
    out[key] = (await visible.count()) ? await visible.first().evaluate(measure, border) : null;
  }
  const texts: Record<string, string> = {};
  const text = (l: Locator) => l.evaluate((el: HTMLElement) => el.innerText).then(normalise);
  texts.banner = await text(page.getByRole('banner'));
  texts.main = await text(page.getByRole('main'));
  for (const [i, name] of STEPS.entries()) {
    texts[`step-${i + 1}`] = await text(page.getByRole('region', { name, exact: true }));
  }
  const added = await page.locator('[data-new-part]').evaluateAll((els: HTMLElement[]) =>
    els
      .filter((el) => el.checkVisibility() && !el.parentElement?.closest('[data-new-part]'))
      .map((el) => el.innerText),
  );
  for (const key of ['main', 'step-2']) texts[key] = withoutAdded(texts[key], added, key);
  // Step 1 is compared as a card only: its words leave the page's words too.
  texts.main = withoutAdded(texts.main, [texts['step-1']], 'main');
  delete texts['step-1'];
  return { items: out, texts, parents: Object.fromEntries(items(page).map((i) => [i.key, i.parent])) };
}

/** Where a sits relative to b: inside, contains, above, below, left or right. */
function relation(a: Measures, b: Measures): string {
  const inside = (p: Measures, q: Measures) => p.x >= q.x - EDGE && p.y >= q.y - EDGE &&
    p.x + p.w <= q.x + q.w + EDGE && p.y + p.h <= q.y + q.h + EDGE;
  if (inside(a, b)) return 'inside';
  if (inside(b, a)) return 'contains';
  if (a.y + a.h <= b.y + EDGE) return 'above';
  if (b.y + b.h <= a.y + EDGE) return 'below';
  return a.x + a.w / 2 < b.x + b.w / 2 ? 'left of' : 'right of';
}

/** Readable differences between the old page (base) and the new page (next). */
export function compareLook(base: Look, next: Look): string[] {
  const out: string[] = [];
  const keys = Object.keys(base.items);
  for (const key of keys) {
    const a = base.items[key];
    const b = next.items[key];
    if (!a && !b) continue;
    if (!a || !b) {
      out.push(`${key}: ${a ? 'shown on the old page, missing now' : 'hidden on the old page, shown now'}`);
      continue;
    }
    for (const prop of ['color', 'background', 'borderColor', 'backgroundImage'] as const) {
      if (a[prop] !== b[prop]) out.push(`${key} ${prop}: old ${a[prop]}, now ${b[prop]}`);
    }
    if (a.fixed !== b.fixed) out.push(`${key}: ${a.fixed ? 'fixed to the screen on the old page, not now' : 'fixed to the screen now, not on the old page'}`);
  }
  // Arrangement: every pair of parts with the same parent keeps its relation (fixed parts excluded).
  const shown = keys.filter((k) => base.items[k] && next.items[k] && !base.items[k].fixed && !next.items[k].fixed);
  for (const [i, k1] of shown.entries()) {
    for (const k2 of shown.slice(i + 1)) {
      if (base.parents[k1] !== base.parents[k2]) continue;
      // Both are shown on both pages (filtered above).
      const was = relation(base.items[k1]!, base.items[k2]!);
      const now = relation(next.items[k1]!, next.items[k2]!);
      if (was !== now) out.push(`${k1} ${was} ${k2} on the old page, now ${now}`);
    }
  }
  return out;
}

/** Readable differences in visible wording. */
export function compareText(base: Look, next: Look): string[] {
  const reworded = (t: string) => REWORDED.reduce((out, [old, now]) => out.split(old).join(now), t);
  return Object.keys(base.texts)
    .filter((k) => reworded(base.texts[k]) !== next.texts[k])
    .map((k) => `${k}:\n  old: ${reworded(base.texts[k])}\n  now: ${next.texts[k]}`);
}
