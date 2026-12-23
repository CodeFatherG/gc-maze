// Solution Guide: paints a sheet layout (sheet.js) on a 2D canvas, and makes the PNG in a worker.
// Text is placed by the top of its line box, as the reference (PIL) does, in the reference's font where
// the device has it.

const FONT = '"DejaVu Sans", sans-serif';
// DejaVu Sans's ascent as a share of the font size, for when the canvas can't measure the font.
const ASCENT = 0.93;

import type { Rgb, SheetLayout } from '../../domain/solution-guide/sheet.ts';

/**
 * The parts of a 2D canvas context the sheet uses (a page canvas or an OffscreenCanvas). Described by the
 * offscreen context, which both the page and the worker know, since the sheet is painted in the worker.
 */
export type SheetContext = Pick<
  OffscreenCanvasRenderingContext2D,
  | 'fillStyle' | 'fillRect' | 'font' | 'textBaseline' | 'fillText' | 'measureText' | 'strokeStyle' | 'lineWidth'
  | 'lineCap' | 'lineJoin' | 'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'ellipse' | 'fill'
>;

const rgb = ([r, g, b]: Rgb): string => `rgb(${r}, ${g}, ${b})`;

/** How far below the top of the line box the baseline sits, for the context's current font. */
function ascent(ctx: SheetContext, text: string, size: number): number {
  const m = ctx.measureText(text);
  if (Number.isFinite(m.fontBoundingBoxAscent)) return m.fontBoundingBoxAscent;
  if (Number.isFinite(m.actualBoundingBoxAscent)) return m.actualBoundingBoxAscent;
  return ASCENT * size;
}

/** Draw every op of the layout on ctx, on a white page. */
export function paintSheet(ctx: SheetContext, { width, height, ops }: SheetLayout): void {
  ctx.fillStyle = rgb([255, 255, 255]);
  ctx.fillRect(0, 0, width, height);
  for (const op of ops) {
    if (op.op === 'text') {
      if (!op.text) continue;
      ctx.font = `${op.bold ? 'bold ' : ''}${op.size}px ${FONT}`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = rgb(op.fill);
      ctx.fillText(op.text, op.x, op.y + ascent(ctx, op.text, op.size));
    } else if (op.op === 'line') {
      ctx.strokeStyle = rgb(op.fill);
      ctx.lineWidth = op.width;
      ctx.lineCap = 'butt';
      ctx.lineJoin = op.joint === 'curve' ? 'round' : 'miter';
      ctx.beginPath();
      const [first, ...rest] = op.points;
      ctx.moveTo(first[0], first[1]);
      for (const [x, y] of rest) ctx.lineTo(x, y);
      ctx.stroke();
    } else if (op.op === 'ellipse') {
      const [x0, y0, x1, y1] = op.box;
      ctx.fillStyle = rgb(op.fill);
      ctx.beginPath();
      ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}

/** The layout as PNG bytes. Needs OffscreenCanvas (workers included). */
export async function sheetPng(layout: SheetLayout): Promise<Uint8Array<ArrayBuffer>> {
  const canvas = new OffscreenCanvas(layout.width, layout.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2D canvas');
  paintSheet(ctx, layout);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}
