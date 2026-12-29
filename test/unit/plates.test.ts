// Laying simple shapes out, where the right answer is easy to see. The present's own parts are measured in print-project.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layOut, outlineOf, type Printer, type PrinterBed } from '../../src/domain/print-kit/index.ts';

type Box = readonly [x0: number, y0: number, x1: number, y1: number];
/** Flat rectangles, as triangles. */
const outline = (...boxes: Box[]) =>
  outlineOf(boxes.flatMap(([x0, y0, x1, y1]) => [x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0]));
const red = (name: string, ...boxes: Box[]) => ({ name, colour: '#C0282D', outline: outline(...boxes) });
type On = Pick<Printer, 'bed' | 'fillHollows'>;
const bed = (width: number, depth: number, keepOut: PrinterBed['keepOut'] = []): On =>
  ({ bed: { corner: [0, 0], size: [width, depth], keepOut }, fillHollows: true });

test('a part that fits no plate is refused, never left out or hung over the edge', () => {
  const plate = red('plate', [0, 0, 100, 50]);
  assert.equal(layOut([plate], bed(104, 54)).length, 1, '2 mm from each edge is enough');
  assert.throws(() => layOut([plate], bed(102, 54)), /does not fit/);
  assert.throws(() => layOut([plate], bed(104, 54, [[0, 0, 10, 10]])), /does not fit/);
  assert.deepEqual(layOut([], bed(100, 100)), []);
});

test('a part keeps 2 mm from an area the printer keeps clear, in whichever corner it is', () => {
  const corners: Record<string, Box> = {
    'front left': [0, 0, 20, 30], 'front right': [80, 0, 100, 30], 'back left': [0, 70, 20, 100], 'back right': [80, 70, 100, 100],
  };
  for (const [where, area] of Object.entries(corners)) {
    const [{ parts: [{ at: [x, y] }] }] = layOut([red('square', [0, 0, 70, 70])], bed(100, 100, [area]));
    const apart = Math.max(area[0] - (x + 70), x - area[2], area[1] - (y + 70), y - area[3]);
    assert.ok(apart >= 2, `${where}: ${apart} mm`);
    assert.ok(Math.min(x, y, 30 - x, 30 - y) >= 2, `${where}: on the bed`);
  }
});

test("parts use the room in another's hollows, unless the printer's slicer would warn about it", () => {
  // Two L shapes hook round each other, and a small square lies in a frame's hole. Side by side, neither pair would fit.
  const l = red('l', [0, 0, 80, 20], [0, 0, 20, 80]);
  const hooked = red('hooked', [60, 0, 80, 80], [0, 60, 80, 80]);
  assert.equal(layOut([l, hooked], bed(110, 110)).length, 1);
  assert.equal(layOut([l, hooked], { ...bed(110, 110), fillHollows: false }).length, 2);
  const frame = red('frame', [0, 0, 60, 10], [0, 50, 60, 60], [0, 0, 10, 60], [50, 0, 60, 60]);
  const square = red('square', [0, 0, 30, 30]);
  assert.equal(layOut([frame, square], bed(64, 64)).length, 1);
  assert.equal(layOut([frame, square], { ...bed(64, 64), fillHollows: false }).length, 2);
});

test('a slanted wall takes only the room it stands on', () => {
  // Two triangles, walls and all, that make a square with their long sides together.
  const wedge = (name: string, ...corners: Array<readonly [x: number, y: number]>) => ({
    name,
    colour: '#C0282D',
    outline: outlineOf([
      ...corners.flatMap(([x, y]) => [x, y, 0]),
      ...corners.flatMap(([x, y], i) => {
        const [nx, ny] = corners[(i + 1) % 3];
        return [x, y, 0, nx, ny, 0, nx, ny, 5, x, y, 0, nx, ny, 5, x, y, 5];
      }),
    ]),
  });
  const parts = [wedge('front', [0, 0], [80, 0], [0, 80]), wedge('back', [80, 80], [0, 80], [80, 0])];
  assert.equal(layOut(parts, bed(100, 100)).length, 1);
});

test('a part is turned when that saves a plate, and the parts are put in the middle of the bed', () => {
  const [plate, ...others] = layOut([red('wide', [0, 0, 90, 40]), red('tall', [0, 0, 40, 90])], bed(100, 100));
  assert.equal(others.length, 0);
  assert.equal(plate.parts.filter(({ turned }) => turned).length, 1);
  const [{ parts: [{ at }] }] = layOut([red('square', [5, 5, 25, 25])], { ...bed(100, 100), bed: { corner: [-50, -50], size: [100, 100], keepOut: [] } });
  assert.deepEqual(at, [-15, -15], 'its middle, 15 from its own corner, is at the middle of a bed that starts at -50');
});

test('a brim ear takes room beyond its part, at the edge of the bed and beside another part, however the part lies', () => {
  // An ear 5 mm in radius at the middle of the right end reaches 5 mm past it.
  const flat = [10, 10, 0, 90, 10, 0, 90, 50, 0, 10, 10, 0, 90, 50, 0, 10, 50, 0];
  const eared = (name: string) => ({ name, colour: '#C0282D', outline: outlineOf(flat, [[40, 0]]) });
  const plain = red('plain', [10, 10, 90, 50]);
  for (const fillHollows of [true, false]) {
    const on = (width: number, depth: number): On => ({ ...bed(width, depth), fillHollows });
    for (const [long, short] of [[on(84, 44), on(88, 44)], [on(44, 84), on(44, 88)]]) {
      assert.equal(layOut([plain], long).length, 1);
      assert.throws(() => layOut([eared('eared')], long), /does not fit/);
      assert.throws(() => layOut([eared('eared')], short), /does not fit/);
    }
    for (const [width, depth] of [[90, 44], [44, 90]]) {
      const [{ parts: [{ turned, at: [x, y] }] }] = layOut([eared('eared')], on(width, depth));
      assert.equal(turned, width < depth);
      // The tip of the ear, 95 along and 30 across in the part's own file.
      const tip = turned ? depth - (y + 95) : width - (x + 95);
      assert.ok(tip >= 2, `${width} × ${depth}: the ear is ${tip} mm from the edge`);
    }
    // Two in a row need 80 + 5 + 4 + 80 mm and 2 mm at each end, and the second one's own ear.
    assert.equal(layOut([plain, { ...plain }], on(168, 44)).length, 1);
    assert.equal(layOut([eared('one'), eared('two')], on(172, 44)).length, 2);
    assert.equal(layOut([eared('one'), eared('two')], on(180, 44)).length, 1);
  }
});
