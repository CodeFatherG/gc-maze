// Checks that read a drawer back out of its STL bytes alone, so they can't share a mistake with the site's code.
// Independent of the site's code: uses the manifold-3d npm package and the numbers in the reference spec (§5.1),
// the way the STL acceptance suite does.
import { execFileSync } from 'node:child_process';
import Module, { type CrossSection, type Manifold, type ManifoldToplevel, type Vec3 } from 'manifold-3d';

/** A binary STL read back: its header, triangle count, and 9 coordinates per triangle. */
export interface StlData {
  header: string;
  count: number;
  positions: Float32Array;
}

// ---- design constants (mm), from the spec
export const W = 97.0;
export const RIM = 1.0;
export const PANEL_T = 3.0;
export const END_D = 2.5;
export const BODY_W = 61.2;
export const BODY_T = 5.0;
export const GROOVE_D = 2.2;
export const PITCH = 6.0;
export const PIN_Y = 7.0;
export const FLOOR = 2.4;
export const SLOT_TOP = 7.8;
export const COLS = 5;
export const ROWS = 15;
export const LABEL_YC = (PANEL_T + END_D) / 2;
export const BODY_L = 92.5;
export const DRAWER_EXTENTS = [97.0, 99.5, 5.0];
/** Where each exported part's minimum corner sits in the assembled box's frame. */
export const DRAWER_MIN: Vec3 = [-W / 2, -4.0, 0.0];
export const LOWER_MIN: Vec3 = [-W / 2, 0, 0];
export const UPPER_MIN: Vec3 = [-W / 2 - RIM, -RIM, SLOT_TOP];

/** The grid of grooves under a drawer: its size, how far apart its positions are, its start and how deep it is cut. */
export interface GrooveGrid {
  cols: number;
  rows: number;
  pitch: number;
  start: readonly [col: number, row: number];
  depth: number;
}
export const SPARSE: GrooveGrid = { cols: COLS, rows: ROWS, pitch: PITCH, start: [2, 0], depth: GROOVE_D };
export const DENSE: GrooveGrid = { cols: 7, rows: 22, pitch: 4.0, start: [3, 0], depth: 1.6 };

export const colX = (c: number, { pitch, start }: GrooveGrid = SPARSE): number => -(c - start[0]) * pitch;
export const rowY = (r: number, { pitch }: GrooveGrid = SPARSE): number => PIN_Y + r * pitch;

let engine: ManifoldToplevel | null = null;
/** The geometry kernel (manifold-3d), loaded once. */
export async function manifold(): Promise<ManifoldToplevel> {
  if (!engine) {
    engine = await Module();
    engine.setup();
  }
  return engine;
}

// ---- reading
/** Binary STL → { header, count, positions: Float32Array (9 per triangle) }. Throws if malformed. */
export function readBinaryStl(bytes: Uint8Array): StlData {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buf.length < 84) throw new Error(`STL too small: ${buf.length} bytes`);
  const count = buf.readUInt32LE(80);
  if (buf.length !== 84 + 50 * count) {
    throw new Error(`binary STL size ${buf.length} doesn't match ${count} triangles`);
  }
  const positions = new Float32Array(count * 9);
  for (let t = 0; t < count; t++) {
    for (let j = 0; j < 9; j++) positions[t * 9 + j] = buf.readFloatLE(84 + t * 50 + 12 + j * 4);
  }
  return { header: buf.subarray(0, 80).toString('latin1'), count, positions };
}

/** Merge vertices with exactly equal float32 coordinates → { verts: Float32Array, tris: Uint32Array }. */
export function weld({ positions, count }: Pick<StlData, 'positions' | 'count'>): { verts: Float32Array; tris: Uint32Array } {
  const ids = new Map<string, number>();
  const verts: number[] = [];
  const tris = new Uint32Array(count * 3);
  for (let k = 0; k < count * 3; k++) {
    const x = positions[k * 3];
    const y = positions[k * 3 + 1];
    const z = positions[k * 3 + 2];
    const key = `${x},${y},${z}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = verts.length / 3;
      ids.set(key, id);
      verts.push(x, y, z);
    }
    tris[k] = id;
  }
  return { verts: new Float32Array(verts), tris };
}

/** Mesh quality, as a slicer would see it. */
export function meshReport(stl: StlData) {
  const { verts, tris } = weld(stl);
  const n = tris.length / 3;
  let nan = 0;
  for (const v of stl.positions) if (!Number.isFinite(v)) nan++;
  const directed = new Map<string, number>();
  const undirected = new Map<string, number>();
  let degenerate = 0;
  let signedVolume = 0;
  const p = (i: number): number[] => [verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]];
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
    const [A, B, C] = [p(a), p(b), p(c)];
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (a === b || b === c || a === c || Math.hypot(...cross) / 2 < 1e-9) degenerate++;
    signedVolume += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      directed.set(`${x}>${y}`, (directed.get(`${x}>${y}`) || 0) + 1);
      const k = x < y ? `${x}-${y}` : `${y}-${x}`;
      undirected.set(k, (undirected.get(k) || 0) + 1);
    }
  }
  // connected bodies through shared vertices
  const parent = Array.from({ length: verts.length / 3 }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let t = 0; t < n; t++) {
    parent[find(tris[t * 3])] = find(tris[t * 3 + 1]);
    parent[find(tris[t * 3 + 1])] = find(tris[t * 3 + 2]);
  }
  const bodies = new Set<number>();
  for (let t = 0; t < n; t++) bodies.add(find(tris[t * 3]));
  return {
    triangles: n,
    nan,
    degenerate,
    edgesNotSharedByTwo: [...undirected.values()].filter((v) => v !== 2).length,
    directedEdgesRepeated: [...directed.values()].filter((v) => v !== 1).length,
    bodies: bodies.size,
    signedVolume,
  };
}

/** STL bytes → Manifold, moved by `offset`. Throws if the kernel rejects the mesh. */
export async function stlToManifold(bytes: Uint8Array, offset: Vec3 = [0, 0, 0]): Promise<Manifold> {
  const M = await manifold();
  const { verts, tris } = weld(readBinaryStl(bytes));
  const m = new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: verts, triVerts: tris }));
  const status = m.status();
  if (status !== 'NoError') throw new Error(`not a valid solid: ${status}`);
  return m.translate(offset);
}

export function extents(m: Manifold): { min: Vec3; size: number[] } {
  const { min, max } = m.boundingBox();
  return { min, size: [0, 1, 2].map((i) => max[i] - min[i]) };
}

/** Volume of the parts of `a` not in `b` plus the parts of `b` not in `a` (mm³). */
export function shapeDifference(a: Manifold, b: Manifold): number {
  const ab = a.subtract(b);
  const ba = b.subtract(a);
  const v = ab.volume() + ba.volume();
  ab.delete();
  ba.delete();
  return v;
}

// ---- the maker's stamp, drawer in the box frame (see DRAWER_MIN)
const POCKET = { x0: -28, x1: 28, y0: PANEL_T + END_D, y1: PANEL_T + END_D + 87.5, floor: 3.2 };

/**
 * Everything missing from the card pocket's floor, down to just above the maze grooves: the stamp, and nothing else on
 * a good drawer. Its lowest point is how deep the stamp goes, so what is left below it is solid.
 */
export async function stampIn(drawer: Manifold): Promise<Manifold> {
  const M = await manifold();
  const { x0, x1, y0, y1, floor } = POCKET;
  const bottom = GROOVE_D + 1e-3; // the file rounds to 32-bit numbers, so a groove's roof may be a hair higher
  const slab = M.Manifold.cube([x1 - x0, y1 - y0, floor - bottom]).translate([x0, y0, bottom]);
  const missing = slab.subtract(drawer);
  slab.delete();
  return missing;
}

/** What the stamp takes from a drawer (mm³). */
export const STAMP_VOLUME = 56.0;

// ---- what holds the card, drawer in the box frame (see DRAWER_MIN): measured on the drawer that fitted well in print
/** How far each ear runs along both walls of its pocket corner. */
const EAR_LEG = 5.5;
/** The ears' underside. They end level with the top of the drawer. */
export const EAR_Z = 4.4;
const NOTCH = { r: 9, x: BODY_W / 2, y: PANEL_T + BODY_L / 2 };

/** What holding the card takes from a plain drawer (mm³): the second finger notch, less the four ears. */
export const HOLD_VOLUME = 46.64;

/** The four ears as they should be: right-angled triangles, one in each corner of the card pocket. */
export async function cardEars(): Promise<Manifold> {
  const M = await manifold();
  const { x0, x1, y0, y1 } = POCKET;
  const corners = [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]] as const;
  return M.Manifold.union(corners.map(([x, y, dx, dy]) => {
    const triangle: Array<[number, number]> = [[x, y], [x + dx * EAR_LEG, y], [x, y + dy * EAR_LEG]];
    if (dx * dy < 0) triangle.reverse(); // counter-clockwise, or it counts as a hole
    return M.Manifold.extrude([triangle], BODY_T - EAR_Z).translate([0, 0, EAR_Z]);
  }));
}

/** A finger notch as it should be, in the long wall on the left (-1) or right (1), from the pocket floor up. */
async function notchAt(side: -1 | 1): Promise<Manifold> {
  const M = await manifold();
  return M.Manifold.cylinder(BODY_T, NOTCH.r, NOTCH.r, 48).translate([side * NOTCH.x, NOTCH.y, POCKET.floor]);
}

/** A plain drawer, with its one notch on the right and no ears, made to hold the card. */
export async function withCardHold(plain: Manifold): Promise<Manifold> {
  return plain.subtract(await notchAt(-1)).add(await cardEars());
}

/** Everything solid in the card pocket, above its floor. */
export async function inPocket(drawer: Manifold): Promise<Manifold> {
  const M = await manifold();
  const { x0, x1, y0, y1, floor } = POCKET;
  const bottom = floor + 1e-3; // the file rounds to 32-bit numbers, so the floor may be a hair higher
  return drawer.intersect(M.Manifold.cube([x1 - x0, y1 - y0, BODY_T - bottom]).translate([x0, y0, bottom]));
}

/** How far (mm³) the opening in each long wall, beside the pocket, is from a finger notch; and what is missing below it. */
export async function notchFaults(drawer: Manifold): Promise<{ left: number; right: number; missingBelow: number }> {
  const M = await manifold();
  const { x1, y0, y1, floor } = POCKET;
  const wall = (side: -1 | 1, z0: number, z1: number) =>
    M.Manifold.cube([BODY_W / 2 - x1, y1 - y0, z1 - z0]).translate([side < 0 ? -BODY_W / 2 : x1, y0, z0]);
  const fault = async (side: -1 | 1) => {
    const above = wall(side, floor, BODY_T);
    return shapeDifference(above.subtract(drawer), above.intersect(await notchAt(side)));
  };
  const below = ([-1, 1] as const).map((side) => wall(side, GROOVE_D + 1e-3, floor).subtract(drawer).volume());
  return { left: await fault(-1), right: await fault(1), missingBelow: below[0] + below[1] };
}

/** The area facing down at each height of the file (mm² by Z, to 0.01 mm): what a printer needs the bed or a bridge for. */
export function facingDown({ positions, count }: Pick<StlData, 'positions' | 'count'>): Map<number, number> {
  const areas = new Map<number, number>();
  for (let t = 0; t < count; t++) {
    const p = positions.subarray(t * 9, t * 9 + 9);
    const [ux, uy, uz, vx, vy, vz] = [p[3] - p[0], p[4] - p[1], p[5] - p[2], p[6] - p[0], p[7] - p[1], p[8] - p[2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (nz > -1e-3 * Math.hypot(nx, ny, nz)) continue;
    const z = Math.round(Math.max(p[2], p[5], p[8]) * 100) / 100;
    areas.set(z, (areas.get(z) ?? 0) + Math.hypot(nx, ny, nz) / 2);
  }
  return areas;
}

// ---- seed label, drawer in the box frame (see DRAWER_MIN)
const DOT_X = (() => {
  const xs = Array.from({ length: 16 }, (_, i) => i * 3.0 + Math.floor(i / 4) * 2.0);
  return xs.map((x) => x - xs[15] / 2);
})();

/** True if there is material at (x, y, z): a 0.02 mm probe cube overlaps the drawer. */
async function solidAt(drawer: Manifold, x: number, y: number, z: number): Promise<boolean> {
  const M = await manifold();
  const h = 0.01;
  const probe = M.Manifold.cube([2 * h, 2 * h, 2 * h]).translate([x - h, y - h, z - h]);
  const hit = drawer.intersect(probe);
  const solid = hit.volume() > 1e-9;
  hit.delete();
  probe.delete();
  return solid;
}

/**
 * Read the binary label back: every dot centre must be empty; a dot is a 1 when it is still empty
 * 0.9 mm from its centre (big dot, r 1.2) and a 0 when that point is solid (small dot, r 0.6).
 */
export async function decodeBinaryLabel(drawer: Manifold): Promise<{ centresEmpty: boolean[]; bits: string; seed: number }> {
  const z = BODY_T - 0.3;
  const centresEmpty: boolean[] = [];
  let bits = '';
  for (const x of DOT_X) {
    centresEmpty.push(!(await solidAt(drawer, x, LABEL_YC, z)));
    bits += (await solidAt(drawer, x + 0.9, LABEL_YC, z)) ? '0' : '1';
  }
  return { centresEmpty, bits, seed: parseInt(bits, 2) };
}

/** Seven-segment characters by the bars that are engraved: a top, b/c right, d bottom, e/f left, g middle. */
const CHARACTERS: Readonly<Record<string, string>> = {
  abcdef: '0', bc: '1', abdeg: '2', abcdg: '3', bcfg: '4', acdfg: '5', acdefg: '6', abc: '7', abcdefg: '8', abcdfg: '9',
  abcefg: 'A', cdefg: 'b', adef: 'C', bcdeg: 'd', adefg: 'E', aefg: 'F', cefg: 'h',
};
const CHAR = { w: 2.6, h: 3.6, s: 0.7, gap: 1.0, yc: 3.0 };
const BARS: ReadonlyArray<readonly [bar: string, x: number, y: number]> = [
  ['a', CHAR.w / 2, CHAR.h - CHAR.s / 2],
  ['b', CHAR.w - CHAR.s / 2, CHAR.h * 0.75],
  ['c', CHAR.w - CHAR.s / 2, CHAR.h * 0.25],
  ['d', CHAR.w / 2, CHAR.s / 2],
  ['e', CHAR.s / 2, CHAR.h * 0.25],
  ['f', CHAR.s / 2, CHAR.h * 0.75],
  ['g', CHAR.w / 2, CHAR.h / 2],
];

export interface SeedLabel {
  style: 'binary' | 'hex' | 'decimal';
  text: string;
  seed: number;
}

/**
 * Read the engraved seed back in whichever style it is in. Throws when it can't be read. Seven-segment characters are
 * centred on x = 0, so each possible length is tried; a reading counts only when nothing is engraved outside its
 * characters, since a narrow character such as 1 or C leaves blanks that could pass for the end of a shorter label.
 */
export async function decodeSeedLabel(drawer: Manifold): Promise<SeedLabel> {
  const dots = await decodeBinaryLabel(drawer);
  if (dots.centresEmpty.every(Boolean)) {
    return { style: 'binary', text: dots.bits.match(/.{4}/g)!.join(' '), seed: dots.seed }; // always 16 bits
  }
  const M = await manifold();
  const foot = await labelFootprint(drawer);
  try {
    for (let n = 1; n <= 6; n++) {
      const total = n * (CHAR.w + CHAR.gap) - CHAR.gap;
      const [x0, y0] = [-total / 2, CHAR.yc - CHAR.h / 2];
      const block = M.CrossSection.square([total + 0.02, CHAR.h + 0.02]).translate([x0 - 0.01, y0 - 0.01]);
      const outside = foot.subtract(block);
      const strays = outside.area() > 1e-3;
      block.delete();
      outside.delete();
      if (strays) continue;
      let text = '';
      for (let i = 0; i < n; i++) {
        let bars = '';
        for (const [bar, x, y] of BARS) {
          if (!(await solidAt(drawer, x0 + i * (CHAR.w + CHAR.gap) + x, y0 + y, BODY_T - 0.3))) bars += bar;
        }
        text += CHARACTERS[bars] ?? '?';
      }
      if (/^[0-9AbCdEF]{4}h$/.test(text)) return { style: 'hex', text, seed: parseInt(text, 16) };
      if (/^[0-9]+$/.test(text)) return { style: 'decimal', text, seed: Number(text) };
    }
  } finally {
    foot.delete();
  }
  throw new Error('no readable seed label on top of the drawer');
}

/** Volume (mm³) by which two drawers differ on the strip that carries the seed label, in its top 1 mm. */
export async function labelStripDifference(a: Manifold, b: Manifold): Promise<number> {
  const M = await manifold();
  const strip = M.Manifold.cube([BODY_W - 2, PANEL_T + END_D, 1]).translate([-(BODY_W / 2 - 1), 0, BODY_T - 1]);
  const [ours, theirs] = [a.intersect(strip), b.intersect(strip)];
  const difference = shapeDifference(ours, theirs);
  for (const m of [strip, ours, theirs]) m.delete();
  return difference;
}

/** Area (mm²) engraved less than `depth` behind the panel front. */
export async function engravedNearFront(drawer: Manifold, depth: number): Promise<number> {
  const M = await manifold();
  const foot = await labelFootprint(drawer);
  const front = M.CrossSection.square([BODY_W, depth]).translate([-BODY_W / 2, 0]);
  const near = foot.intersect(front);
  const area = near.area();
  for (const x of [foot, front, near]) x.delete();
  return area;
}

/**
 * Where the label shows, seen from above: the label strip minus the drawer's material just under
 * its top face. Returns a CrossSection in the box frame (drawer closed).
 */
async function labelFootprint(drawer: Manifold): Promise<CrossSection> {
  const M = await manifold();
  const strip = M.CrossSection.square([BODY_W - 2, PANEL_T + END_D]).translate([-(BODY_W / 2 - 1), 0]);
  const section = drawer.slice(BODY_T - 0.3);
  const foot = strip.subtract(section);
  strip.delete();
  section.delete();
  return foot;
}

/** What hides the label from above: the box top just above the slot. */
function cover(boxTop: Manifold): CrossSection {
  return boxTop.slice(SLOT_TOP + 0.1);
}

/**
 * Label visibility. `drawer` and `boxTop` are in the box frame (drawer closed); `pull` is how far the first pull goes, in mm.
 * → { labelArea, visibleWhenClosed, coveredAfterFirstPull } (mm²)
 */
export async function labelVisibility(
  drawer: Manifold,
  boxTop: Manifold,
  pull = PITCH,
): Promise<{ labelArea: number; visibleWhenClosed: number; coveredAfterFirstPull: number }> {
  const foot = await labelFootprint(drawer);
  const cov = cover(boxTop);
  const shown = foot.subtract(cov);
  const pulled = foot.translate([0, -pull]);
  const hidden = pulled.intersect(cov);
  const out = {
    labelArea: foot.area(),
    visibleWhenClosed: shown.area(),
    coveredAfterFirstPull: hidden.area(),
  };
  for (const x of [foot, cov, shown, pulled, hidden]) x.delete();
  return out;
}

// ---- zip, read with Python's own zipfile module (an independent implementation)
/** → { ok: true when `zipfile -t` finds no bad entry, names: [...], entries: { name: Buffer } } */
export function readZip(path: string): { ok: boolean; names: string[]; entries: Record<string, Buffer> } {
  const script = [
    'import base64, json, sys, zipfile',
    'z = zipfile.ZipFile(sys.argv[1])',
    'bad = z.testzip()',
    'print(json.dumps({"ok": bad is None, "names": z.namelist(),',
    '  "entries": {n: base64.b64encode(z.read(n)).decode() for n in z.namelist()}}))',
  ].join('\n');
  execFileSync('python3', ['-I', '-m', 'zipfile', '-t', path]);
  const out: { ok: boolean; names: string[]; entries: Record<string, string> } = JSON.parse(
    execFileSync('python3', ['-I', '-c', script, path], { maxBuffer: 64 << 20, encoding: 'utf8' }),
  );
  const entries: Record<string, Buffer> = {};
  for (const [n, b64] of Object.entries(out.entries)) entries[n] = Buffer.from(b64, 'base64');
  return { ok: out.ok, names: out.names, entries };
}

// ---- the maze, read back from the grooves under the drawer (drawer in the box frame, see DRAWER_MIN), as the
// suite's decode_maze, solve and maze_stats do: a groove centre or a gap between two positions with no material is open.
const key = (a: readonly [number, number], b: readonly [number, number]): string =>
  [a.join(','), b.join(',')].sort().join('|');

/** The open steps between neighbouring positions ("c,r|c,r"), and the columns whose last row opens out the back. */
export async function readMaze(drawer: Manifold, grid = SPARSE): Promise<{ open: Set<string>; exits: number[] }> {
  const { cols, rows, depth } = grid;
  const z = depth / 2;
  const open = new Set<string>();
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      for (const [dc, dr] of [[1, 0], [0, 1]]) {
        const n: [number, number] = [c + dc, r + dr];
        if (n[0] >= cols || n[1] >= rows) continue;
        const x = (colX(c, grid) + colX(n[0], grid)) / 2;
        const y = (rowY(r, grid) + rowY(n[1], grid)) / 2;
        if (!(await solidAt(drawer, x, y, z))) open.add(key([c, r], n));
      }
    }
  }
  const exits: number[] = [];
  for (let c = 0; c < cols; c++) if (!(await solidAt(drawer, colX(c, grid), PANEL_T + BODY_L - 0.3, z))) exits.push(c);
  return { open, exits };
}

/** True if the step between two neighbouring positions is open. */
export const isOpenIn = (open: Set<string>, a: readonly [number, number], b: readonly [number, number]): boolean =>
  open.has(key(a, b));

/** The positions on the route from the start to the exit in the last row (breadth-first, like the suite). */
export function routeIn(open: Set<string>, exitCol: number, { rows, start }: GrooveGrid = SPARSE): Array<[number, number]> {
  const goal = `${exitCol},${rows - 1}`;
  const prev = new Map<string, string | null>([[start.join(','), null]]);
  const queue: Array<[number, number]> = [[start[0], start[1]]];
  while (queue.length) {
    const [c, r] = queue.shift()!; // the loop runs only while the queue has items
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n: [number, number] = [c + dc, r + dr];
      if (!isOpenIn(open, [c, r], n) || prev.has(n.join(','))) continue;
      prev.set(n.join(','), `${c},${r}`);
      queue.push(n);
    }
  }
  if (!prev.has(goal)) throw new Error(`no route to the exit at column ${exitCol}`);
  const path: Array<[number, number]> = [];
  for (let at: string | null = goal; at; at = prev.get(at) ?? null) {
    const [c, r] = at.split(',').map(Number);
    path.unshift([c, r]);
  }
  return path;
}

/** Moves and push-backs on that route. */
export function routeStats(open: Set<string>, exitCol: number, grid: GrooveGrid = SPARSE): { moves: number; pushes: number } {
  const path = routeIn(open, exitCol, grid);
  let moves = 0;
  let pushes = 0;
  let last = '';
  for (let i = 1; i < path.length; i++) {
    const [dc, dr] = [path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]];
    if (`${dc},${dr}` === last) continue; // the same slide goes on
    last = `${dc},${dr}`;
    moves++;
    if (dr < 0) pushes++;
  }
  return { moves, pushes };
}
