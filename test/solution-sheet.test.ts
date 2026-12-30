// The solution sheet tells the Maker how to load, close and open the box. It must say the same things in the
// same places as the reference generator's sheet, so these tests compare its drawing with drawings recorded
// from the reference (test/fixtures/solution/README.md), plus the site's own licence line at the foot, and check the
// step and loading-note rules directly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { layOutMaze, type Cell } from '../src/domain/maze-design/index.ts';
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

const TITLE_Y = 40;
const STATS_LINE_Y = 195;

/**
 * The sheet is the reference's, apart from the licence line, the difficulty, its title, which also says the kind of maze, and its line
 * of stats: the site counts a slide as one move, however far, and has a stat of its own.
 */
function expectSameDrawing(seed: number, stats: string): void {
  const reference = fixture(`solution/sheet-seed${seed}.json`);
  const layout = sheetLayout(referenceMaze(seed), dotsLabel(seed), SHEET_LICENCE);
  assert.equal(layout.width, reference.width);
  assert.equal(layout.height, reference.height);
  const licence = { x: 60, y: reference.height - 40, text: SHEET_LICENCE, size: 20, bold: false, fill: [0, 0, 0] };
  const difficulty = { x: 1000, y: 112, text: 'Difficulty: Normal', size: 26, bold: false, fill: [0, 0, 0] };
  const texts = textOps(reference.ops);
  const title = texts.find((t) => t.y === TITLE_Y);
  assert.ok(title, 'the reference has a title');
  title.text = `Gift Card Slide & Seek: solution (sparse maze, seed ${seed})`;
  const statsLine = texts.find((t) => t.y === STATS_LINE_Y);
  assert.ok(statsLine, 'the reference has a line of stats');
  statsLine.text = `"Right" and "left" are as you look at the front.  ${stats}`;
  const drawn = textOps(layout.ops);
  assert.deepEqual(drawn.filter((t) => t.text.startsWith('Difficulty')), [difficulty]);
  assert.deepEqual(drawn.filter((t) => !t.text.startsWith('Difficulty')), [...texts, licence]);
  assert.deepEqual(lineKeys(layout.ops), lineKeys(reference.ops));
  assert.deepEqual(dots(layout.ops), dots(reference.ops));
}

test('the seed 70 sheet layout matches the reference generator', () => {
  expectSameDrawing(70, '29 moves, 5 push-backs, 5 wrong slides past a turn.');
});

test('the seed 11893 sheet layout matches the released sheet', () => {
  expectSameDrawing(11893, '34 moves, 6 push-backs, 7 wrong slides past a turn.');
});

test('the sheet says push-back and wrong slide, not push-backs and wrong slides, when there is one', () => {
  const maze = referenceMaze(70);
  const one = sheetLayout({ ...maze, stats: { moves: 31, pushes: 1, wrongSlides: 1 } }, dotsLabel(70), SHEET_LICENCE);
  assert.ok(textOps(one.ops).some((t) => t.text.endsWith('  31 moves, 1 push-back, 1 wrong slide past a turn.')));
});

test('the sheet names a difficulty that lies between two levels', () => {
  const { ops } = sheetLayout(layOutMaze(70), dotsLabel(70), SHEET_LICENCE);
  assert.ok(textOps(ops).some((t) => t.text === 'Difficulty: Between Easy and Normal'));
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
test('a finished sheet is published ready, named after its kind of maze and the seed, as painted', async () => {
  const maze = referenceMaze(70);
  const painted: SheetLayout[] = [];
  const png = new Uint8Array([137, 80, 78, 71]);
  const paint = async (layout: SheetLayout) => {
    painted.push(layout);
    return png;
  };
  const ready = await makeSolutionSheet(maze, dotsLabel(70), SHEET_LICENCE, paint);
  assert.equal(ready.seed, 70);
  assert.equal(ready.fileName, 'Solution_sheet_sparse_seed70.png');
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

test('the loading note for cash says how to fold the note and put the cover over it', () => {
  const FOLD = [
    'To load it: fold the note in thirds, or in',
    'quarters if it is still wider than the',
    'cover. Press it flat and lay it in the',
    'pocket with the cover on top, logo up.',
    "Slide the cover's front end under the two",
    'front corner ears, then press its back',
    'end down until it clicks under the back',
    'ears. Slide the drawer',
  ];
  for (const [exitCol, kind] of [[4, 'sparse'], [1, 'sparse'], [0, 'dense'], [4, 'dense']] as const) {
    assert.deepEqual(loadingNote(exitCol, kind, 'cash'), [...FOLD, ...loadingNote(exitCol, kind).slice(-2)], `${kind}, exit ${exitCol}`);
  }
});

test('the loading note counts from the middle column of a dense maze', () => {
  for (const [exitCol, where] of [[0, '3 steps left'], [2, '1 step left'], [4, '1 step right'], [6, '3 steps right']] as const) {
    assert.ok(loadingNote(exitCol, 'dense').includes(`${where} of centre, push its back`), `exit ${exitCol}`);
  }
});

test('a dense sheet says so, gives the shorter steps and when the seed shows, and keeps its map and notes in their place', () => {
  const maze = layOutMaze(70, 'dense');
  const { ops } = sheetLayout(maze, dotsLabel(70), SHEET_LICENCE);
  const texts = textOps(ops);
  assert.equal(texts[0].text, 'Gift Card Slide & Seek: solution (dense maze, seed 70)');
  assert.ok(texts.some((t) => t.text.includes('1 step = 4 mm')));
  assert.ok(!texts.some((t) => t.text.includes('6 mm')));
  assert.ok(texts.some((t) => /shows when the drawer is .*2 steps/.test(t.text)));
  // The map: every wall and the route, left of the step lists and above the notes.
  const lines = ops.filter((o): o is LineOp => o.op === 'line');
  assert.equal(lines.length, 126 + 7 + 22 - 1 + 2 + 1, 'walls inside, right and bottom borders open at the exit, two long borders, the route');
  const points = lines.flatMap((o) => o.points);
  const [right, bottom] = [Math.max(...points.map(([x]) => x)), Math.max(...points.map(([, y]) => y))];
  assert.ok(right < 640, `the map ends at x ${right}`);
  const notes = texts.filter((t) => t.size === 22);
  assert.ok(notes[0].y > bottom, `the notes start at y ${notes[0].y}, below the map, which ends at y ${bottom}`);
  const licence = texts.find((t) => t.text === SHEET_LICENCE);
  assert.ok(licence && notes[notes.length - 1].y + 1.25 * 22 <= licence.y, 'the notes end above the licence line');
});

test('a long route makes the sheet taller, with the licence line still clear below the last step', () => {
  // 100 alternating slides never merge, so "To open" has 100 lines plus the last one: two columns of 50, the last line below.
  const route: Cell[] = [[3, 0]];
  for (let i = 0; i < 100; i++) route.push([i % 2 === 0 ? 4 : 3, 0]);
  const maze: MazeForSheet = {
    seed: 1,
    mazeKind: 'dense',
    exitCol: 4,
    route,
    difficulty: { dial: 280, levels: ['expert'] },
    stats: { moves: 100, pushes: 0, wrongSlides: 0 },
    isOpen: () => true,
  };
  const layout = sheetLayout(maze, dotsLabel(1), SHEET_LICENCE);
  assert.equal(layout.height, 340 + 40 * 51);
  const last = layout.ops.find((o): o is TextOp => o.op === 'text' && o.text === '101. Pull the drawer all the way out');
  assert.ok(last, 'the last "To open" line is drawn');
  assert.equal(last.x, 640);
  assert.equal(last.y, 300 + 50 * 40);
  const at = (n: number, x: number) => {
    const line = textOps(layout.ops).find((t) => t.x === x && t.text.trimStart().startsWith(`${n}. `));
    return line && line.y;
  };
  // Read down the first column, then down the second.
  for (const [first, second] of [[640, 925], [1215, 1500]]) {
    assert.deepEqual([at(1, first), at(50, first), at(51, second), at(100, second)], [300, 300 + 49 * 40, 300, 300 + 49 * 40]);
  }
  assert.equal(at(101, 1215), 300 + 50 * 40, 'the last line of the closing list, below both columns');
  const licence = layout.ops.find((o): o is TextOp => o.op === 'text' && o.text === SHEET_LICENCE);
  assert.ok(licence, 'the licence line is drawn');
  // A line of text is under 1.25 times its size tall.
  assert.ok(licence.y >= last.y + 1.25 * last.size, 'below the last step');
  assert.ok(licence.y + 1.25 * licence.size <= layout.height, 'inside the sheet');
});

test("a cash sheet is the card's sheet with its own loading note and a drawing of the folds, with nothing on top of anything else", () => {
  // The last is the longest sparse route.
  for (const [seed, kind] of [[70, 'sparse'], [70, 'dense'], [33338, 'sparse']] as const) {
    const what = `${kind} seed ${seed}`;
    const maze = layOutMaze(seed, kind);
    const [card, cash] = (['card', 'cash'] as const).map((gift) => sheetLayout(maze, dotsLabel(seed), SHEET_LICENCE, gift));
    assert.deepEqual(sheetLayout(maze, dotsLabel(seed), SHEET_LICENCE), card, `${what}: a card unless told otherwise`);

    const [cardNote, cashNote] = (['card', 'cash'] as const).map((gift) => loadingNote(maze.exitCol, kind, gift));
    const captions = ['Fold', 'Flat', 'Cover on top'];
    const said = (ops: SheetOp[], own: string[]) => textOps(ops).map((t) => t.text).filter((text) => !own.includes(text));
    assert.deepEqual(said(cash.ops, [...cashNote, ...captions]).sort(), said(card.ops, cardNote).sort(), `${what}: every other line is the same`);
    const texts = textOps(cash.ops);
    for (const line of [...cashNote, ...captions]) assert.equal(texts.filter((t) => t.text === line).length, 1, `${what}: "${line}" once`);

    // The map, the lists and the header stay where they are.
    const inPlace = (ops: SheetOp[]) => textOps(ops).filter((t) => t.size !== 22 && t.size !== 20);
    assert.deepEqual(inPlace(cash.ops), inPlace(card.ops), what);
    assert.deepEqual(dots(cash.ops), dots(card.ops), what);
    const cardLines = lineKeys(card.ops);
    const drawing = cash.ops.filter((o): o is LineOp => o.op === 'line' && !cardLines.includes(lineKeys([o])[0]));
    assert.equal(drawing.length, lineKeys(cash.ops).length - cardLines.length, `${what}: the map is whole`);
    assert.ok(drawing.length > 0, `${what}: there is a drawing`);

    const y = (text: string) => texts.find((t) => t.text === text)!.y; // each is on the sheet, as checked above
    const points = drawing.flatMap((o) => o.points);
    const [left, top, right, bottom] = [
      Math.min(...points.map(([x]) => x)), Math.min(...points.map(([, at]) => at)), Math.max(...points.map(([x]) => x)), Math.max(...points.map(([, at]) => at)),
    ];
    assert.ok(top > y(cashNote[cashNote.length - 1]) + 1.17 * 22, `${what}: the drawing is below the loading note`);
    assert.ok(left >= 100 && right < 640, `${what}: and left of the lists: x ${left} to ${right}`);
    for (const caption of captions) assert.ok(y(caption) > bottom, `${what}: "${caption}" is below it`);
    const seedLine = y(`Seed ${seed} is engraved behind the front panel`);
    assert.ok(seedLine > y('Fold') + 1.17 * 20, `${what}: the seed is below the captions`);
    const licence = y(SHEET_LICENCE);
    const lowest = Math.max(...texts.filter((t) => t.text !== SHEET_LICENCE).map((t) => t.y + 1.17 * t.size));
    assert.ok(licence >= lowest && licence + 1.17 * 20 <= cash.height, `${what}: the licence is last, inside the sheet`);
  }
});
