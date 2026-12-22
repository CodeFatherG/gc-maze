// Painting the sheet: what lands on the canvas must sit where the reference puts it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paintSheet, type SheetContext } from '../../src/infrastructure/solution-guide/paint.ts';
import type { SheetLayout } from '../../src/domain/solution-guide/sheet.ts';

/** One recorded call on the stand-in context, with the drawing state at that moment. */
interface Call {
  fn: string | symbol;
  args: unknown[];
  state: Record<string | symbol, unknown>;
}

/** A 2D context stand-in that records what is drawn. metrics: what measureText reports. */
function fakeContext(metrics: Partial<TextMetrics>): SheetContext & { calls: Call[] } {
  const calls: Call[] = [];
  let state: Record<string | symbol, unknown> = {};
  return new Proxy(
    {},
    {
      get(_, prop) {
        if (prop === 'calls') return calls;
        if (prop === 'measureText') return (t: string) => ({ width: t.length * 10, ...metrics });
        return (...args: unknown[]) => calls.push({ fn: prop, args, state: { ...state } });
      },
      set(_, prop, value) {
        state = { ...state, [prop]: value };
        return true;
      },
    },
  ) as SheetContext & { calls: Call[] }; // a Proxy answers every member the sheet uses
}

const layout: SheetLayout = {
  width: 1800,
  height: 2200,
  ops: [
    { op: 'text', x: 60, y: 40, text: 'Title', size: 46, bold: true, fill: [0, 0, 0] },
    { op: 'text', x: 60, y: 110, text: 'Warning', size: 28, bold: false, fill: [180, 0, 0] },
    { op: 'line', points: [[100, 300], [162, 300]], fill: [0, 0, 0], width: 5, joint: null },
    { op: 'line', points: [[131, 331], [131, 393], [193, 393]], fill: [200, 0, 30], width: 7, joint: 'curve' },
    { op: 'ellipse', box: [243, 319, 267, 343], fill: [0, 140, 60] },
  ],
};

const drawn = (ctx: { calls: Call[] }, fn: string) => ctx.calls.filter((c) => c.fn === fn);

test('the page is painted white first', () => {
  const ctx = fakeContext({ fontBoundingBoxAscent: 40 });
  paintSheet(ctx, layout);
  const first = ctx.calls.find((c) => c.fn);
  assert.equal(first?.fn, 'fillRect');
  assert.deepEqual(first?.args, [0, 0, 1800, 2200]);
  assert.equal(first?.state.fillStyle, 'rgb(255, 255, 255)');
});

test('text uses the reference font and colour, with its top at y', () => {
  const ctx = fakeContext({ fontBoundingBoxAscent: 42.7 });
  paintSheet(ctx, layout);
  const [title, warning] = drawn(ctx, 'fillText');
  assert.deepEqual(title.args, ['Title', 60, 40 + 42.7]);
  assert.equal(title.state.font, 'bold 46px "DejaVu Sans", sans-serif');
  assert.equal(title.state.textBaseline, 'alphabetic');
  assert.equal(title.state.fillStyle, 'rgb(0, 0, 0)');
  assert.equal(warning.state.font, '28px "DejaVu Sans", sans-serif');
  assert.equal(warning.state.fillStyle, 'rgb(180, 0, 0)');
});

test('without font metrics the ascent falls back to the glyphs, then to the size', () => {
  let ctx = fakeContext({ actualBoundingBoxAscent: 33 });
  paintSheet(ctx, layout);
  assert.equal(drawn(ctx, 'fillText')[0].args[2], 40 + 33);
  ctx = fakeContext({});
  paintSheet(ctx, layout);
  assert.equal(drawn(ctx, 'fillText')[0].args[2], 40 + 0.93 * 46);
});

test('walls are plain lines and the route has round joins', () => {
  const ctx = fakeContext({ fontBoundingBoxAscent: 40 });
  paintSheet(ctx, layout);
  const [wall, route] = drawn(ctx, 'stroke');
  assert.equal(wall.state.lineWidth, 5);
  assert.equal(wall.state.strokeStyle, 'rgb(0, 0, 0)');
  assert.equal(wall.state.lineJoin, 'miter');
  assert.equal(route.state.lineWidth, 7);
  assert.equal(route.state.strokeStyle, 'rgb(200, 0, 30)');
  assert.equal(route.state.lineJoin, 'round');
  assert.deepEqual(drawn(ctx, 'lineTo').map((c) => c.args), [[162, 300], [131, 393], [193, 393]]);
});

test('the start dot is a filled circle in its box', () => {
  const ctx = fakeContext({ fontBoundingBoxAscent: 40 });
  paintSheet(ctx, layout);
  const [dot] = drawn(ctx, 'ellipse');
  assert.deepEqual(dot.args.slice(0, 4), [255, 331, 12, 12]);
  assert.equal(drawn(ctx, 'fill').at(-1)?.state.fillStyle, 'rgb(0, 140, 60)');
});
