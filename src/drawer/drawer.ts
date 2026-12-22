// Drawer Production: the drawer and the box shell it slides in. A line-by-line port of the reference
// generator (Secret_Present_Box/05_Website_scope/maze_drawer.py, build_lower / build_upper /
// build_drawer / seed_label), so the same seed gives the same drawer.
//
// Frame (the reference's): x = width (+ to the viewer's right), y = depth (front face of the panel at
// y = 0, + into the box), z = up. The drawer's bottom is at z = 0; in the box it sits at z = FLOOR.
import type { Manifold, ManifoldToplevel, Vec3 } from 'manifold-3d';
import { COLS, ROWS, type AcceptedMaze, type Cell } from '../maze/maze.ts';
import { DEFAULT_LABEL_STYLE, labelText, type LabelStyle } from './label.ts';
import { scoped, type Scope } from './scope.ts';

/** What Drawer Production reads from an accepted maze. */
export type MazeForDrawer = Pick<AcceptedMaze, 'seed' | 'exitCol' | 'route' | 'isOpen'>;

/** The fixed box: its lower and upper halves, and both together. */
export interface ShellParts {
  lower: Manifold;
  upper: Manifold;
  shell: Manifold;
}

const CARD_POCKET = [56.0, 87.5];
const POCKET_D = 1.8;
const WALL_D = 2.6;
const END_D = 2.5;
const BODY_W = CARD_POCKET[0] + 2 * WALL_D;
const BODY_L = CARD_POCKET[1] + 2 * END_D;
const GROOVE_D = 2.2;
const WEB = 1.0;
const BODY_T = GROOVE_D + WEB + POCKET_D;
const PITCH = 6.0;
const CH_W = 4.0;
const PIN_D = 3.4;
const PIN_H = 1.9;
const PLAY = PITCH * (COLS - 1);
const PANEL_T = 3.0;
const FLOOR = 2.4;
const CLR_Z = 0.4;
const SLOT_TOP = FLOOR + BODY_T + CLR_Z;
const PANEL_H = BODY_T;
const PIN_Y = 7.0;
const INNER_W = BODY_W + PLAY + 0.8;
const W = INNER_W + 2 * 5.5;
const BACK_WALL = 4.0;
const D = PANEL_T + BODY_L + 0.5 + BACK_WALL;
const H = 36.0;
const LID_Z = 26.0;
const RIM = 1.0;
const RIB_G = 12.4;
const SIDE_RECESS = PANEL_T + 0.3;

export const DIMENSIONS = Object.freeze({
  COLS, ROWS, BODY_W, BODY_L, BODY_T, GROOVE_D, PITCH, CH_W, PIN_D, PIN_H, PANEL_T, END_D,
  FLOOR, SLOT_TOP, PIN_Y, INNER_W, W, D, H, RIM,
});

const colX = (c: number): number => -(c - 2) * PITCH;
const rowY = (r: number): number => PIN_Y + r * PITCH;

/** Shape makers that keep every object they create in `s`. */
function shapes(M: ManifoldToplevel, s: Scope) {
  const { Manifold } = M;
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Manifold =>
    s.keep(s.keep(Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0]));
  const cyl = (h: number, r: number, segments = 48): Manifold => s.keep(Manifold.cylinder(h, r, r, segments));
  const cone = (h: number, r0: number, r1: number, segments: number): Manifold => s.keep(Manifold.cylinder(h, r0, r1, segments));
  const at = (m: Manifold, v: Vec3): Manifold => s.keep(m.translate(v));
  const add = (a: Manifold, b: Manifold): Manifold => s.keep(a.add(b));
  const sub = (a: Manifold, b: Manifold): Manifold => s.keep(a.subtract(b));
  const union = (list: Manifold[]): Manifold => s.keep(Manifold.union(list));
  const hull = (m: Manifold): Manifold => s.keep(Manifold.hull([m]));
  return { box, cyl, cone, at, add, sub, union, hull };
}

type Shapes = ReturnType<typeof shapes>;

function ribbonCuts(g: Shapes): Manifold[] {
  const cy = D / 2;
  const h = RIB_G / 2;
  return [
    g.box(-h, -5, H - 1, h, D + 5, H + 5),
    g.box(-W / 2 - 5, cy - h, H - 1, W / 2 + 5, cy + h, H + 5),
    g.box(-W / 2 - 5, cy - h, -1, -W / 2 + 1, cy + h, H + 5),
    g.box(W / 2 - 1, cy - h, -1, W / 2 + 5, cy + h, H + 5),
    g.box(-h, D - 1, -1, h, D + 5, H + 5),
  ];
}

const PEGS: ReadonlyArray<readonly [x: number, y: number]> = [
  [-(INNER_W / 2 + 2.75), 20],
  [INNER_W / 2 + 2.75, 20],
  [-(INNER_W / 2 + 2.75), D - 20],
  [INNER_W / 2 + 2.75, D - 20],
  [0, D - 2],
];

/**
 * The fixed box the drawer moves in: { lower, upper, shell = lower + upper }.
 * `pin: false` leaves out the pin that follows the grooves (only used to prove the fit tests notice).
 */
export function buildShell(M: ManifoldToplevel, { pin = true }: { pin?: boolean } = {}): ShellParts {
  return scoped((s) => {
    const g = shapes(M, s);
    let lower = g.box(-W / 2, 0, 0, W / 2, D, SLOT_TOP);
    lower = g.sub(lower, g.box(-INNER_W / 2, SIDE_RECESS, FLOOR, INNER_W / 2, D - BACK_WALL, SLOT_TOP + 1));
    lower = g.sub(lower, g.box(-W / 2 - 1, -1, FLOOR, W / 2 + 1, SIDE_RECESS, SLOT_TOP + 1));
    if (pin) lower = g.add(lower, g.at(g.cyl(PIN_H, PIN_D / 2), [0, PIN_Y, FLOOR]));
    for (const [px, py] of PEGS) lower = g.add(lower, g.at(g.cone(2.5, 1.5, 1.2, 32), [px, py, SLOT_TOP]));
    for (const cut of ribbonCuts(g)) lower = g.sub(lower, cut);

    let upper = g.add(g.box(-W / 2, 0, SLOT_TOP, W / 2, D, LID_Z), g.box(-W / 2 - RIM, -RIM, LID_Z, W / 2 + RIM, D + RIM, H));
    upper = g.add(
      upper,
      g.hull(g.add(g.box(-W / 2, 0, LID_Z - RIM, W / 2, D, LID_Z - RIM + 0.01), g.box(-W / 2 - RIM, -RIM, LID_Z - 0.01, W / 2 + RIM, D + RIM, LID_Z))),
    );
    for (const [px, py] of PEGS) upper = g.sub(upper, g.at(g.cyl(3.0, 1.75, 32), [px, py, SLOT_TOP - 0.01]));
    for (const cut of ribbonCuts(g)) upper = g.sub(upper, cut);
    upper = g.sub(upper, g.box(-RIB_G / 2, -5, SLOT_TOP - 0.1, RIB_G / 2, 1, H + 5));

    return { lower, upper, shell: g.add(lower, upper) };
  });
}

/** Every opening of the maze, as [[c, r], [c', r']] pairs. */
function openings(maze: MazeForDrawer): Array<[Cell, Cell]> {
  const list: Array<[Cell, Cell]> = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (maze.isOpen([c, r], [c + 1, r])) list.push([[c, r], [c + 1, r]]);
      if (maze.isOpen([c, r], [c, r + 1])) list.push([[c, r], [c, r + 1]]);
    }
  }
  return list;
}

const LABEL_DEPTH = 0.6;

/** The seed label, engraved on top of the drawer behind the front panel: hidden when closed, shown by the first pull. */
function seedLabel(g: Shapes, seed: number, style: LabelStyle): Manifold {
  return style === 'binary' ? dotLabel(g, seed) : barLabel(g, labelText(seed, style));
}

/** 16 dots, most significant bit on the left (big = 1). */
function dotLabel(g: Shapes, seed: number): Manifold {
  const yc = (PANEL_T + END_D) / 2;
  const pitch = 3.0;
  const nibbleGap = 2.0;
  const bits = seed.toString(2).padStart(16, '0');
  const xs = Array.from({ length: 16 }, (_, i) => i * pitch + Math.floor(i / 4) * nibbleGap);
  const off = -xs[15] / 2;
  const dots = xs.map((x, i) => g.at(g.cyl(LABEL_DEPTH + 1, bits[i] === '1' ? 1.2 : 0.6, 32), [off + x, yc, BODY_T - LABEL_DEPTH]));
  return g.union(dots);
}

/** The bars of each seven-segment character: a top, b/c upper and lower right, d bottom, e/f lower and upper left, g middle. */
const CHARACTER_BARS: Readonly<Record<string, string>> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  A: 'abcefg', b: 'cdefg', C: 'adef', d: 'bcdeg', E: 'adefg', F: 'aefg', h: 'cefg',
};

/** Hex or decimal text in seven-segment characters, reading upright from the front. */
function barLabel(g: Shapes, text: string): Manifold {
  const [w, h, s, gap] = [2.6, 3.6, 0.7, 1.0]; // character width and height, bar width, space between characters
  const bars: Readonly<Record<string, readonly [x0: number, y0: number, x1: number, y1: number]>> = {
    a: [0, h - s, w, h],
    b: [w - s, h / 2, w, h],
    c: [w - s, 0, w, h / 2],
    d: [0, 0, w, s],
    e: [0, 0, s, h / 2],
    f: [0, h / 2, s, h],
    g: [0, h / 2 - s / 2, w, h / 2 + s / 2],
  };
  const left = -(text.length * (w + gap) - gap) / 2;
  // Every character stays 1.2 mm behind the panel front, so none shows through the gaps beside the front ribbon.
  const front = 3.0 - h / 2;
  const cuts = [...text].flatMap((character, i) =>
    [...CHARACTER_BARS[character]].map((bar) => {
      const [x0, y0, x1, y1] = bars[bar];
      const x = left + i * (w + gap);
      return g.box(x + x0, front + y0, BODY_T - LABEL_DEPTH, x + x1, front + y1, BODY_T + 1);
    }),
  );
  return g.union(cuts);
}

/** The drawer for an accepted maze ({ seed, exitCol, isOpen }), its seed engraved in `labelStyle`, in the reference's frame. */
export function buildDrawer(M: ManifoldToplevel, maze: MazeForDrawer, labelStyle: LabelStyle = DEFAULT_LABEL_STYLE): Manifold {
  return scoped((s) => {
    const g = shapes(M, s);
    const body = g.box(-BODY_W / 2, PANEL_T - 0.01, 0, BODY_W / 2, PANEL_T + BODY_L, BODY_T);
    const pocket = g.box(
      -CARD_POCKET[0] / 2, PANEL_T + END_D, BODY_T - POCKET_D,
      CARD_POCKET[0] / 2, PANEL_T + END_D + CARD_POCKET[1], BODY_T + 1,
    );
    const notch = g.at(g.cyl(BODY_T, 9), [BODY_W / 2, PANEL_T + BODY_L / 2, GROOVE_D + WEB]);
    const panel = g.box(-W / 2, 0, 0, W / 2, PANEL_T, PANEL_H);
    const tab = g.hull(g.add(g.box(-9, -4, 0, 9, 0.01, 3.2), g.box(-8, -4, 0, 8, -3.99, 2.6)));
    const drawer = g.sub(g.sub(g.add(g.add(body, panel), tab), pocket), notch);

    const cuts: Manifold[] = [];
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const x = colX(c);
        const y = rowY(r);
        cuts.push(g.box(x - CH_W / 2, y - CH_W / 2, -1, x + CH_W / 2, y + CH_W / 2, GROOVE_D));
      }
    }
    for (const [a, b] of openings(maze)) {
      const [xa, ya, xb, yb] = [colX(a[0]), rowY(a[1]), colX(b[0]), rowY(b[1])];
      cuts.push(g.box(
        Math.min(xa, xb) - CH_W / 2, Math.min(ya, yb) - CH_W / 2, -1,
        Math.max(xa, xb) + CH_W / 2, Math.max(ya, yb) + CH_W / 2, GROOVE_D,
      ));
    }
    const ex = colX(maze.exitCol);
    const ey = rowY(ROWS - 1);
    cuts.push(g.box(ex - CH_W / 2, ey - CH_W / 2, -1, ex + CH_W / 2, PANEL_T + BODY_L + 1, GROOVE_D));
    return g.sub(g.sub(drawer, g.union(cuts)), seedLabel(g, maze.seed, labelStyle));
  });
}
