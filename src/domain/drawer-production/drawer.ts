// Drawer Production: the drawer and the box shell it slides in. The drawer is a line-by-line port of the reference
// generator (its build_drawer / seed_label), so the same maze gives the same drawer,
// plus the maker's stamp (stamp.ts).
//
// Frame (the reference's): x = width (+ to the viewer's right), y = depth (front face of the panel at
// y = 0, + into the box), z = up. The drawer's bottom is at z = 0; in the box it sits at z = FLOOR.
import type { Manifold, ManifoldToplevel, Vec2, Vec3 } from 'manifold-3d';
import { DEFAULT_KIND, GRIDS, type AcceptedMaze, type Cell, type MazeKind } from '../maze-design/index.ts';
import { DEFAULT_LABEL_STYLE, labelText, type LabelStyle } from './label.ts';
import { scoped, type Scope } from './scope.ts';
import { stampCut } from './stamp.ts';

/** What Drawer Production reads from an accepted maze. */
export type MazeForDrawer = Pick<AcceptedMaze, 'seed' | 'mazeKind' | 'exitCol' | 'route' | 'isOpen'>;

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
/** The size that fitted well in a test print: 5.0 mm lets the card slip out, and 8 mm bends it too much to load. */
const EAR_LEG = 5.5;
/** The ears' underside: 0.36 mm above the thickest standard card, and three printed layers below the drawer's top. */
const EAR_Z = 4.4;
const NOTCH_R = 9;
const BODY_W = CARD_POCKET[0] + 2 * WALL_D;
const BODY_L = CARD_POCKET[1] + 2 * END_D;
/** The floor of the card pocket: the grooves and the web above them are this thick together, for either kind of maze. */
const POCKET_FLOOR = 3.2;
const BODY_T = POCKET_FLOOR + POCKET_D;
/** How far the drawer moves sideways, for either kind of maze. */
const PLAY = 24;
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
const SIDE_RECESS = PANEL_T + 0.3;

/** The pin that follows the grooves: `width` is its diameter when round, and its side when square. */
interface Pin {
  readonly shape: 'round' | 'square';
  readonly width: number;
  readonly height: number;
}
/** What differs between the kinds of maze: the distance between positions, the grooves' width and depth, and the pin. */
interface MazeSizes {
  readonly PITCH: number;
  readonly CH_W: number;
  readonly GROOVE_D: number;
  readonly PIN: Pin;
}
const MAZE_SIZES: Readonly<Record<MazeKind, MazeSizes>> = {
  sparse: { PITCH: 6.0, CH_W: 4.0, GROOVE_D: 2.2, PIN: { shape: 'round', width: 3.4, height: 1.9 } },
  // Finer grooves are shallower, which leaves a thicker web above them.
  dense: { PITCH: 4.0, CH_W: 2.45, GROOVE_D: 1.6, PIN: { shape: 'square', width: 1.85, height: 1.2 } },
};

const sizesOf = (mazeKind: MazeKind) => Object.freeze({
  ...MAZE_SIZES[mazeKind], BODY_W, BODY_L, BODY_T, PANEL_T, END_D, FLOOR, SLOT_TOP, PIN_Y, INNER_W, W, D, H, RIM,
});
const SIZES = Object.freeze({ sparse: sizesOf('sparse'), dense: sizesOf('dense') });

/** The sizes of the drawer and its box, in mm. Both kinds of maze go in a present of the same size. */
export const drawerSizes = (mazeKind: MazeKind): ReturnType<typeof sizesOf> => SIZES[mazeKind];

/** Where the corner of the drawer's file goes in the box's frame, with the drawer closed: its pull tab sticks out in front. */
export const DRAWER_IN_BOX: readonly [x: number, y: number, z: number] = Object.freeze([-W / 2, -4, FLOOR] as const);

/** Where a maze's columns and rows are on the drawer. */
function gridLines(mazeKind: MazeKind): { colX(c: number): number; rowY(r: number): number } {
  const { PITCH } = MAZE_SIZES[mazeKind];
  const middle = GRIDS[mazeKind].start[0];
  return { colX: (c) => -(c - middle) * PITCH, rowY: (r) => PIN_Y + r * PITCH };
}

/** Shape makers that keep every object they create in `s`. */
function shapes(M: ManifoldToplevel, s: Scope) {
  const { Manifold } = M;
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Manifold =>
    s.keep(s.keep(Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0]));
  const cyl = (h: number, r: number, segments = 48): Manifold => s.keep(Manifold.cylinder(h, r, r, segments));
  const at = (m: Manifold, v: Vec3): Manifold => s.keep(m.translate(v));
  const add = (a: Manifold, b: Manifold): Manifold => s.keep(a.add(b));
  const sub = (a: Manifold, b: Manifold): Manifold => s.keep(a.subtract(b));
  const union = (list: Manifold[]): Manifold => s.keep(Manifold.union(list));
  const hull = (m: Manifold): Manifold => s.keep(Manifold.hull([m]));
  return { box, cyl, at, add, sub, union, hull };
}

type Shapes = ReturnType<typeof shapes>;

/**
 * The fixed box the drawer moves in: { lower, upper, shell = lower + upper }. Two plain halves: the joints and ribbon
 * grooves of the printed box are out of the drawer's reach, so they are left out. The pin is the one for `mazeKind`.
 * `pin: false` leaves out the pin that follows the grooves (only used to prove the fit tests notice).
 */
export function buildShell(M: ManifoldToplevel, { mazeKind = DEFAULT_KIND, pin = true }: { mazeKind?: MazeKind; pin?: boolean } = {}): ShellParts {
  return scoped((s) => {
    const g = shapes(M, s);
    let lower = g.box(-W / 2, 0, 0, W / 2, D, SLOT_TOP);
    lower = g.sub(lower, g.box(-INNER_W / 2, SIDE_RECESS, FLOOR, INNER_W / 2, D - BACK_WALL, SLOT_TOP + 1));
    lower = g.sub(lower, g.box(-W / 2 - 1, -1, FLOOR, W / 2 + 1, SIDE_RECESS, SLOT_TOP + 1));
    if (pin) {
      const { shape, width, height } = MAZE_SIZES[mazeKind].PIN;
      const solid = shape === 'round' ? g.cyl(height, width / 2) : g.box(-width / 2, -width / 2, 0, width / 2, width / 2, height);
      lower = g.add(lower, g.at(solid, [0, PIN_Y, FLOOR]));
    }

    let upper = g.add(g.box(-W / 2, 0, SLOT_TOP, W / 2, D, LID_Z), g.box(-W / 2 - RIM, -RIM, LID_Z, W / 2 + RIM, D + RIM, H));
    upper = g.add(
      upper,
      g.hull(g.add(g.box(-W / 2, 0, LID_Z - RIM, W / 2, D, LID_Z - RIM + 0.01), g.box(-W / 2 - RIM, -RIM, LID_Z - 0.01, W / 2 + RIM, D + RIM, LID_Z))),
    );

    return { lower, upper, shell: g.add(lower, upper) };
  });
}

/** Every opening of the maze, as [[c, r], [c', r']] pairs. */
function openings(maze: MazeForDrawer): Array<[Cell, Cell]> {
  const { cols, rows } = GRIDS[maze.mazeKind];
  const list: Array<[Cell, Cell]> = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (maze.isOpen([c, r], [c + 1, r])) list.push([[c, r], [c + 1, r]]);
      if (maze.isOpen([c, r], [c, r + 1])) list.push([[c, r], [c, r + 1]]);
    }
  }
  return list;
}

const LABEL_DEPTH = 0.6;

/** The ears: a triangle over each corner of the card pocket, which holds the card in when the box is turned over. */
function cardEars(M: ManifoldToplevel, s: Scope): Manifold {
  const [x, y0, y1] = [CARD_POCKET[0] / 2, PANEL_T + END_D, PANEL_T + END_D + CARD_POCKET[1]];
  const triangles: Vec2[][] = [
    [[-x, y0], [-x + EAR_LEG, y0], [-x, y0 + EAR_LEG]],
    [[x, y0], [x, y0 + EAR_LEG], [x - EAR_LEG, y0]],
    [[x, y1], [x - EAR_LEG, y1], [x, y1 - EAR_LEG]],
    [[-x, y1], [-x, y1 - EAR_LEG], [-x + EAR_LEG, y1]],
  ];
  const outline = s.keep(new M.CrossSection(triangles));
  return s.keep(s.keep(outline.extrude(BODY_T - EAR_Z)).translate([0, 0, EAR_Z]));
}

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

/**
 * The drawer for an accepted maze ({ seed, mazeKind, exitCol, isOpen }), its seed engraved in `labelStyle`, the maker's stamp in
 * the middle of its card pocket, ears to hold the card in and a finger notch in each long wall to lift it out by, in the
 * reference's frame.
 */
export function buildDrawer(M: ManifoldToplevel, maze: MazeForDrawer, labelStyle: LabelStyle = DEFAULT_LABEL_STYLE): Manifold {
  return scoped((s) => {
    const g = shapes(M, s);
    const { cols, rows } = GRIDS[maze.mazeKind];
    const { CH_W, GROOVE_D } = MAZE_SIZES[maze.mazeKind];
    const { colX, rowY } = gridLines(maze.mazeKind);
    const body = g.box(-BODY_W / 2, PANEL_T - 0.01, 0, BODY_W / 2, PANEL_T + BODY_L, BODY_T);
    const pocket = g.box(
      -CARD_POCKET[0] / 2, PANEL_T + END_D, BODY_T - POCKET_D,
      CARD_POCKET[0] / 2, PANEL_T + END_D + CARD_POCKET[1], BODY_T + 1,
    );
    const notches = g.union([-1, 1].map((side) =>
      g.at(g.cyl(BODY_T, NOTCH_R), [side * BODY_W / 2, PANEL_T + BODY_L / 2, POCKET_FLOOR])));
    const panel = g.box(-W / 2, 0, 0, W / 2, PANEL_T, PANEL_H);
    const tab = g.hull(g.add(g.box(-9, -4, 0, 9, 0.01, 3.2), g.box(-8, -4, 0, 8, -3.99, 2.6)));
    const drawer = g.sub(g.sub(g.add(g.add(body, panel), tab), pocket), notches);

    const cuts: Manifold[] = [];
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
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
    const ey = rowY(rows - 1);
    cuts.push(g.box(ex - CH_W / 2, ey - CH_W / 2, -1, ex + CH_W / 2, PANEL_T + BODY_L + 1, GROOVE_D));
    const labelled = g.sub(g.sub(drawer, g.union(cuts)), seedLabel(g, maze.seed, labelStyle));
    const holding = g.add(labelled, cardEars(M, s));
    return g.sub(holding, stampCut(M, s, [0, PANEL_T + END_D + CARD_POCKET[1] / 2, BODY_T - POCKET_D]));
  });
}
