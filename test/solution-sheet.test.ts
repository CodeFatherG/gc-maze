// The solution sheet tells the Maker how to load, close and open the box. It must say the same things in the
// same places as the reference generator's sheet, so these tests compare its drawing with drawings recorded
// from the reference (test/fixtures/solution/README.md), plus the site's own licence line at the foot, and check the
// step and loading-note rules directly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Cell } from '../src/domain/maze-design/index.ts';
import { labelText } from '../src/domain/drawer-production/index.ts';
import {
  stepLists, loadingNote, sheetLayout, type EngravedLabel, type MazeForSheet, type SheetLayout, type SheetOp,
} from '../src/domain/solution-guide/index.ts';
import { makeSolutionSheet } from '../src/application/solution-guide/index.ts';
import { SHEET_LICENCE } from './support/licence.ts';
import { referenceMaze } from './support/reference-maze.ts';

type TextOp = Extract<SheetOp, { op: 'text' }>;
type LineOp = Extract<SheetOp, { op: 'line' }>;
type EllipseOp = Extract<SheetOp, { op: 'ellipse' }>;

const fixture = (name: string) => JSON.parse(fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

const textOps = (ops: SheetOp[]) =>
  ops.filter((o): o is TextOp => o.op === 'text').map(({ x, y, text, size, bold, fill }) => ({ x, y, text, size, bold, fill }));
const lineKeys = (ops: SheetOp[]) =>
  ops
    .filter((o): o is LineOp => o.op === 'line')
    .map(({ points, fill, width, joint }) => JSON.stringify({ points, fill, width, joint: joint ?? null }))
    .sort();
/** A seed's label as the drawer engraves it by default: binary dots. */
const dotsLabel = (seed: number): EngravedLabel => ({ text: labelText(seed), dots: true });
const dots = (ops: SheetOp[]) => ops.filter((o): o is EllipseOp => o.op === 'ellipse').map(({ box, fill }) => ({ box, fill }));

const STATS_LINE_Y = 195;

/** The sheet is the reference's, apart from the licence line and its line of stats: the site counts a slide as one move, however far. */
function expectSameDrawing(seed: number, stats: string): void {
  const reference = fixture(`solution/sheet-seed${seed}.json`);
  const layout = sheetLayout(referenceMaze(seed), dotsLabel(seed), SHEET_LICENCE);
  assert.equal(layout.width, reference.width);
  assert.equal(layout.height, reference.height);
  const licence = { x: 60, y: reference.height - 40, text: SHEET_LICENCE, size: 20, bold: false, fill: [0, 0, 0] };
  const texts = textOps(reference.ops);
  const statsLine = texts.find((t) => t.y === STATS_LINE_Y);
  assert.ok(statsLine, 'the reference has a line of stats');
  statsLine.text = `"Right" and "left" are as you look at the front.  ${stats}`;
  assert.deepEqual(textOps(layout.ops), [...texts, licence]);
  assert.deepEqual(lineKeys(layout.ops), lineKeys(reference.ops));
  assert.deepEqual(dots(layout.ops), dots(reference.ops));
}

test('the seed 70 sheet layout matches the reference generator', () => {
  expectSameDrawing(70, '29 moves, 5 push-backs, 11 places to go wrong, 13 dead ends.');
});

test('the seed 11893 sheet layout matches the released sheet', () => {
  expectSameDrawing(11893, '34 moves, 6 push-backs, 6 places to go wrong, 9 dead ends.');
});

test('the sheet says push-back, not push-backs, when there is one', () => {
  const maze = referenceMaze(70);
  const one = sheetLayout({ ...maze, stats: { moves: 31, pushes: 1, wrongTurns: 6, deadEnds: 12 } }, dotsLabel(70), SHEET_LICENCE);
  assert.ok(textOps(one.ops).some((t) => t.text.endsWith('  31 moves, 1 push-back, 6 places to go wrong, 12 dead ends.')));
});

test('the sheet shows the label as engraved and explains dots only when there are dots', () => {
  const maze = referenceMaze(11893);
  const DOTS = '  (big dot = 1, small dot = 0, MSB on the left)';
  const binary = textOps(sheetLayout(maze, dotsLabel(11893), SHEET_LICENCE).ops);
  assert.ok(binary.some((t) => t.text === DOTS), 'the binary sheet explains its dots');
  for (const [style, label] of [['hex', '2E75h'], ['decimal', '11893']] as const) {
    const expected = binary
      .filter((t) => t.text !== DOTS)
      .map((t) => (t.text === '  0010 1110 0111 0101' ? { ...t, text: `  ${label}` } : t));
    assert.deepEqual(textOps(sheetLayout(maze, { text: label, dots: false }, SHEET_LICENCE).ops), expected, style);
  }
});

// Solution Guide makes and names the sheet, and tells Maker Session it is ready; the page offers what it publishes.
test('a finished sheet is published ready, named after the seed, as painted', async () => {
  const maze = referenceMaze(70);
  const painted: SheetLayout[] = [];
  const png = new Uint8Array([137, 80, 78, 71]);
  const paint = async (layout: SheetLayout) => {
    painted.push(layout);
    return png;
  };
  const ready = await makeSolutionSheet(maze, dotsLabel(70), SHEET_LICENCE, paint);
  assert.equal(ready.seed, 70);
  assert.equal(ready.fileName, 'Solution_sheet_seed70.png');
  assert.equal(ready.png, png);
  assert.deepEqual(painted, [sheetLayout(maze, dotsLabel(70), SHEET_LICENCE)]);
});

test('repeated moves merge and closing reverses opening', () => {
  const route: Cell[] = [[2, 0], [2, 1], [2, 2], [2, 3], [3, 3], [3, 2]];
  assert.deepEqual(stepLists(route), {
    opening: ['Pull out 3 steps', 'Slide right 1 step', 'Push in 1 step', 'Pull the drawer all the way out'],
    closing: ['Pull out 1 step', 'Slide left 1 step', 'Push in 3 steps', 'Closed: drawer is flush with the front'],
  });
});

const INVERSE: Record<string, string> = { 'Pull out': 'Push in', 'Push in': 'Pull out', 'Slide right': 'Slide left', 'Slide left': 'Slide right' };
const parseStep = (line: string) => {
  const m = line.match(/^(Pull out|Push in|Slide right|Slide left) (\d+) (step|steps)$/);
  assert.ok(m, `"${line}" reads as "<move> <n> step(s)"`);
  const n = Number(m[2]);
  assert.equal(m[3], n === 1 ? 'step' : 'steps', `"${line}" uses the right plural`);
  return { move: m[1], n };
};

test('every golden maze\'s step lists are merged, inverse and complete', () => {
  for (const golden of fixture('golden-mazes.json')) {
    const { opening, closing } = stepLists(referenceMaze(golden.seed).route);
    assert.equal(opening.at(-1), 'Pull the drawer all the way out', `seed ${golden.seed}`);
    assert.equal(closing.at(-1), 'Closed: drawer is flush with the front', `seed ${golden.seed}`);
    const open = opening.slice(0, -1).map(parseStep);
    const close = closing.slice(0, -1).map(parseStep);
    for (let i = 1; i < open.length; i++) {
      assert.notEqual(open[i].move, open[i - 1].move, `seed ${golden.seed}: lines ${i} and ${i + 1} share a move`);
    }
    assert.equal(open.reduce((sum, s) => sum + s.n, 0), golden.moves, `seed ${golden.seed}: steps add up to the moves`);
    assert.deepEqual(close, [...open].reverse().map((s) => ({ move: INVERSE[s.move], n: s.n })), `seed ${golden.seed}`);
  }
});

test('the loading note says how to put the card in, and gives the side and steps from the exit column', () => {
  const note = (steps: string, side: string) => [
    "To load it: slide the card's front end",
    'under the two front corner ears, then',
    'press its back end down until it clicks',
    'under the back ears. Slide the drawer',
    `${steps} ${side} of centre, push its back`,
    'end into the box, then follow "To close".',
  ];
  assert.deepEqual(loadingNote(4), note('2 steps', 'right'));
  assert.deepEqual(loadingNote(3), note('1 step', 'right'));
  assert.deepEqual(loadingNote(1), note('1 step', 'left'));
  assert.deepEqual(loadingNote(0), note('2 steps', 'left'));
});

test('a long route makes the sheet taller, with the licence line still clear below the last step', () => {
  // 60 alternating slides never merge, so "To open" has 60 lines plus the last one.
  const route: Cell[] = [[2, 0]];
  for (let i = 0; i < 60; i++) route.push([i % 2 === 0 ? 3 : 2, 0]);
  const maze: MazeForSheet = {
    seed: 1,
    exitCol: 3,
    route,
    stats: { moves: 60, pushes: 0, wrongTurns: 0, deadEnds: 0 },
    isOpen: () => true,
  };
  const layout = sheetLayout(maze, dotsLabel(1), SHEET_LICENCE);
  assert.equal(layout.height, 340 + 40 * 61);
  const last = layout.ops.find((o): o is TextOp => o.op === 'text' && o.text === '61. Pull the drawer all the way out');
  assert.ok(last, 'the last "To open" line is drawn');
  assert.equal(last.x, 640);
  assert.equal(last.y, 300 + 60 * 40);
  const licence = layout.ops.find((o): o is TextOp => o.op === 'text' && o.text === SHEET_LICENCE);
  assert.ok(licence, 'the licence line is drawn');
  // A line of text is under 1.25 times its size tall.
  assert.ok(licence.y >= last.y + 1.25 * last.size, 'below the last step');
  assert.ok(licence.y + 1.25 * licence.size <= layout.height, 'inside the sheet');
});
