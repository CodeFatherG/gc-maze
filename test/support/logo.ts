// The PapaG logo as approved, read from its one drawing, docs/papag-logo.svg. Independent of the site's own code for the
// stamp, so the tests notice when a drawer or a base shows anything else.
import fs from 'node:fs';
import type { CrossSection } from 'manifold-3d';
import { manifold } from './stl-check.ts';

type Point = [x: number, y: number];

const DRAWING = new URL('../../docs/papag-logo.svg', import.meta.url);
/** How many straight pieces stand in for each arc. */
const ARC_PIECES = 200;
const STRIPES = 11;

/** The arc from `from` to `to` with radius `r`, without its first point. Only arcs of less than half a turn. */
function arc([x0, y0]: Point, [x1, y1]: Point, r: number, clockwise: boolean): Point[] {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const half = Math.hypot(dx, dy) / 2;
  const toCentre = (Math.sqrt(Math.max(0, r * r - half * half)) / (2 * half)) * (clockwise ? 1 : -1);
  const [cx, cy] = [(x0 + x1) / 2 - dy * toCentre, (y0 + y1) / 2 + dx * toCentre];
  const start = Math.atan2(y0 - cy, x0 - cx);
  let turn = Math.atan2(y1 - cy, x1 - cx) - start;
  if (clockwise && turn < 0) turn += 2 * Math.PI;
  if (!clockwise && turn > 0) turn -= 2 * Math.PI;
  return Array.from({ length: ARC_PIECES }, (_, i): Point => {
    const angle = start + (turn * (i + 1)) / ARC_PIECES;
    return i === ARC_PIECES - 1 ? [x1, y1] : [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  });
}

/** One closed outline of the drawing's path, made of the commands M, H, V and A. */
function outline(path: string): Point[] {
  const points: Point[] = [];
  for (const [, command, rest] of path.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    const last = points[points.length - 1];
    if (command === 'M') points.push([n[0], n[1]]);
    else if (command === 'H') points.push([n[0], last[1]]);
    else if (command === 'V') points.push([last[0], n[0]]);
    else if (command === 'A' && n[3] === 0) points.push(...arc(last, [n[5], n[6]], n[0], n[4] === 1));
    else if (command !== 'Z') throw new Error(`can't read "${command}${rest}" in the logo's drawing`);
  }
  return points;
}

/** The logo `widthMm` across, upright and centred on (0, 0), with y up. */
export async function logoOutline(widthMm: number): Promise<CrossSection> {
  const M = await manifold();
  const svg = fs.readFileSync(DRAWING, 'utf8');
  const [, size] = /viewBox="0 0 (\d+) \1"/.exec(svg) ?? [];
  const [, path] = /<path\s+d="([^"]+)"/.exec(svg) ?? [];
  if (!size || !path) throw new Error("can't read the logo's drawing");
  const scale = widthMm / Number(size);
  const middle = Number(size) / 2;
  // The drawing's y points down. Turning it up reverses each outline, so its points are put back in order.
  const rings = path.trim().split(/(?=M)/).map((ring) =>
    outline(ring).map(([x, y]): Point => [(x - middle) * scale, (middle - y) * scale]).reverse());
  const logo = new M.CrossSection(rings);
  const stripes = logo.decompose().length;
  if (stripes !== STRIPES) throw new Error(`the logo's drawing gives ${stripes} stripes, not ${STRIPES}`);
  return logo;
}
