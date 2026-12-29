// Print Kit: lays the parts out on as few plates as a printer's bed allows, one colour on each (BR-35, BR-36). Each part's outline
// is drawn on a grid, with its hollows open or filled in, and the biggest part is placed first.
import { EAR_RADIUS, type EarCentre } from './brim-ears.ts';
import type { Printer, PrinterBed } from './printers.ts';

/** mm. A finer grid is slower and saves no plate. */
const CELL = 2;
/** mm between two parts. Half of it is kept to the bed's edge and to where the printer can't print. */
const GAP = 4;

/** A part from above, either as its file has it or turned a quarter anticlockwise. */
interface Shape {
  /** The grid squares it needs, its half of the gap included: x, y, x, y… */
  readonly squares: readonly number[];
  readonly columns: number;
  readonly rows: number;
  /** From the file's own origin to the shape's front left corner, in mm. */
  readonly shift: readonly [x: number, y: number];
}
interface BothWays {
  readonly asFiled: Shape;
  readonly turned: Shape;
}
export interface Outline {
  /** Its real outline, so another part can lie in its hollows. */
  readonly open: BothWays;
  /** With its hollows filled in, as if a band were pulled tight round it. */
  readonly filledIn: BothWays;
}

/** What to place: its outline, and the code of its colour. */
export interface PartToPlace {
  readonly outline: Outline;
  readonly colour: string;
}

/** A part on the bed: its file turned a quarter anticlockwise or not, then moved, in the printer's own coordinates. */
export interface PlacedPart<P> {
  readonly part: P;
  readonly turned: boolean;
  readonly at: readonly [x: number, y: number];
}
export interface Plate<P> {
  readonly colour: string;
  readonly parts: ReadonlyArray<PlacedPart<P>>;
}

/** True unless one of the triangle's own edges has the whole square on its outer side, or on either side of a triangle standing on edge. */
function touches(x: readonly number[], y: readonly number[], left: number, front: number): boolean {
  for (let i = 0; i < 3; i++) {
    const [j, k] = [(i + 1) % 3, (i + 2) % 3];
    const [nx, ny] = [y[j] - y[i], x[i] - x[j]];
    const inside = (x[k] - x[i]) * nx + (y[k] - y[i]) * ny;
    const corners = [[left, front], [left + CELL, front], [left, front + CELL], [left + CELL, front + CELL]]
      .map(([cx, cy]) => (cx - x[i]) * nx + (cy - y[i]) * ny);
    if (inside > -1e-9 && Math.max(...corners) < 0) return false;
    if (inside < 1e-9 && Math.min(...corners) > 0) return false;
  }
  return true;
}

/** Grid squares within half the gap of a square, as steps from it. */
const NEARBY = (() => {
  const reach = Math.ceil(GAP / 2 / CELL);
  const steps = Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach);
  const apart = (step: number) => Math.max(0, Math.abs(step) - 1) * CELL;
  return steps.flatMap((dy) => steps.map((dx) => [dx, dy] as const)).filter(([dx, dy]) => Math.hypot(apart(dx), apart(dy)) < GAP / 2);
})();

function shapeOf(points: ArrayLike<number>, turned: boolean): Shape {
  const count = points.length / 3;
  const x = Array.from({ length: count }, (_, i) => (turned ? -points[i * 3 + 1] : points[i * 3]));
  const y = Array.from({ length: count }, (_, i) => (turned ? points[i * 3] : points[i * 3 + 1]));
  const range = (values: readonly number[]) => values.reduce(([low, high], v) => [Math.min(low, v), Math.max(high, v)], [Infinity, -Infinity]);
  const [[x0, x1], [y0, y1]] = [range(x), range(y)];
  const shift = [GAP / 2 - x0, GAP / 2 - y0] as const;
  const [columns, rows] = [Math.ceil((x1 - x0 + GAP) / CELL), Math.ceil((y1 - y0 + GAP) / CELL)];

  const needed = new Uint8Array(columns * rows);
  const covered = new Uint8Array(columns * rows);
  for (let i = 0; i < count; i += 3) {
    const [tx, ty] = [[x[i], x[i + 1], x[i + 2]].map((v) => v + shift[0]), [y[i], y[i + 1], y[i + 2]].map((v) => v + shift[1])];
    for (let row = Math.floor(Math.min(...ty) / CELL); row <= Math.min(rows - 1, Math.floor(Math.max(...ty) / CELL)); row++) {
      for (let column = Math.floor(Math.min(...tx) / CELL); column <= Math.min(columns - 1, Math.floor(Math.max(...tx) / CELL)); column++) {
        if (covered[row * columns + column] || !touches(tx, ty, column * CELL, row * CELL)) continue;
        covered[row * columns + column] = 1;
        for (const [dx, dy] of NEARBY) {
          const [nx, ny] = [column + dx, row + dy];
          if (nx >= 0 && ny >= 0 && nx < columns && ny < rows) needed[ny * columns + nx] = 1;
        }
      }
    }
  }
  const squares: number[] = [];
  needed.forEach((is, i) => {
    if (is) squares.push(i % columns, Math.floor(i / columns));
  });
  return { squares, columns, rows, shift };
}

/** The convex hull of these points seen from above, as triangles. */
function filledIn(points: ArrayLike<number>): number[] {
  type Point = readonly [x: number, y: number];
  const sorted = Array.from({ length: points.length / 3 }, (_, i): Point => [points[i * 3], points[i * 3 + 1]])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turnsLeft = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
  /** One side of the hull, without its last point, which starts the other side. */
  const side = (along: readonly Point[]): Point[] => {
    const kept: Point[] = [];
    for (const point of along) {
      while (kept.length > 1 && !turnsLeft(kept[kept.length - 2], kept[kept.length - 1], point)) kept.pop();
      kept.push(point);
    }
    return kept.slice(0, -1);
  };
  const [first, ...others] = [...side(sorted), ...side(sorted.reverse())];
  return others.slice(1).flatMap((point, i) => [first, others[i], point].flatMap(([x, y]) => [x, y, 0]));
}

const bothWays = (triangles: ArrayLike<number>): BothWays => ({ asFiled: shapeOf(triangles, false), turned: shapeOf(triangles, true) });

/** Sides of the shape drawn round an ear. */
const EAR_SIDES = 24;

/** Brim ears as triangles. Each is a many-sided shape just outside the ear's circle, so an ear never has less room than it needs. */
function discs(triangles: ArrayLike<number>, ears: readonly EarCentre[]): number[] {
  const middle = [0, 1].map((axis) => {
    let [low, high] = [Infinity, -Infinity];
    for (let i = axis; i < triangles.length; i += 3) [low, high] = [Math.min(low, triangles[i]), Math.max(high, triangles[i])];
    return (low + high) / 2;
  });
  const reach = EAR_RADIUS / Math.cos(Math.PI / EAR_SIDES);
  return ears.flatMap((ear) => {
    const [x, y] = [middle[0] + ear[0], middle[1] + ear[1]];
    const corner = (i: number) => {
      const angle = (2 * Math.PI * i) / EAR_SIDES;
      return [x + reach * Math.cos(angle), y + reach * Math.sin(angle), 0];
    };
    return Array.from({ length: EAR_SIDES }, (_, i) => [x, y, 0, ...corner(i), ...corner(i + 1)]).flat();
  });
}

/** The outline of a part and its brim ears together, from its triangles, 9 coordinates each, lying as it prints. */
export function outlineOf(triangles: ArrayLike<number>, ears: readonly EarCentre[] = []): Outline {
  const all = ears.length ? [...Array.from(triangles), ...discs(triangles, ears)] : triangles;
  return { open: bothWays(all), filledIn: bothWays(filledIn(all)) };
}

/** What the layout needs to know of the printer. */
type On = Pick<Printer, 'bed' | 'fillHollows'>;

interface OnGrid<P> {
  part: P;
  shape: Shape;
  turned: boolean;
  column: number;
  row: number;
}

/** Whether a grid square, moved by `by` mm, is on a rectangle where the printer can't print. */
const blocked = ({ keepOut }: PrinterBed, column: number, row: number, by: readonly number[] = [0, 0]): boolean => {
  const [x, y] = [column * CELL + by[0], row * CELL + by[1]];
  return keepOut.some(([x0, y0, x1, y1]) => x + CELL > x0 && x < x1 && y + CELL > y0 && y < y1);
};

/** The parts of one colour on as few plates as they are found to fit on. */
function platesOf<P extends PartToPlace>(parts: readonly P[], { bed, fillHollows }: On): Array<Array<OnGrid<P>>> {
  const waysOf = ({ outline }: P) => (fillHollows ? outline.open : outline.filledIn);
  const [columns, rows] = bed.size.map((mm) => Math.floor(mm / CELL));
  const plates: Array<{ taken: Uint8Array; on: Array<OnGrid<P>> }> = [];
  const place = ({ taken, on }: (typeof plates)[number], part: P): boolean => {
    const { asFiled, turned } = waysOf(part);
    for (const shape of [asFiled, turned]) {
      const { squares } = shape;
      for (let row = 0; row + shape.rows <= rows; row++) {
        for (let column = 0; column + shape.columns <= columns; column++) {
          let free = true;
          for (let i = 0; free && i < squares.length; i += 2) free = !taken[(row + squares[i + 1]) * columns + column + squares[i]];
          if (!free) continue;
          for (let i = 0; i < squares.length; i += 2) taken[(row + squares[i + 1]) * columns + column + squares[i]] = 1;
          on.push({ part, shape, turned: shape === turned, column, row });
          return true;
        }
      }
    }
    return false;
  };
  for (const part of [...parts].sort((a, b) => waysOf(b).asFiled.squares.length - waysOf(a).asFiled.squares.length)) {
    if (plates.some((plate) => place(plate, part))) continue;
    const taken = Uint8Array.from({ length: columns * rows }, (_, i) => Number(blocked(bed, i % columns, Math.floor(i / columns))));
    const plate = { taken, on: [] };
    if (!place(plate, part)) throw new Error('a part does not fit the bed');
    plates.push(plate);
  }
  return plates.map(({ on }) => on);
}

/**
 * How far to move a plate's parts together to put them in the middle of the bed. If an area where it can't print is in the way, they
 * are centred one way only, or stay where they are.
 */
function toTheMiddle<P>(on: ReadonlyArray<OnGrid<P>>, bed: PrinterBed): readonly [number, number] {
  const spare = (size: number, from: number, to: number) => (size - (from + to) * CELL) / 2;
  const x = spare(bed.size[0], Math.min(...on.map((p) => p.column)), Math.max(...on.map((p) => p.column + p.shape.columns)));
  const y = spare(bed.size[1], Math.min(...on.map((p) => p.row)), Math.max(...on.map((p) => p.row + p.shape.rows)));
  const clear = (by: readonly number[]) =>
    on.every(({ shape: { squares }, column, row }) => {
      for (let i = 0; i < squares.length; i += 2) if (blocked(bed, column + squares[i], row + squares[i + 1], by)) return false;
      return true;
    });
  return ([[x, y], [x, 0], [0, y]] as const).find(clear) ?? [0, 0];
}

/** Lay the parts out, those of one colour together. Throws when a part doesn't fit the bed. */
export function layOut<P extends PartToPlace>(parts: readonly P[], printer: On): Array<Plate<P>> {
  const { bed } = printer;
  const colours = [...new Set(parts.map(({ colour }) => colour))];
  return colours.flatMap((colour) =>
    platesOf(parts.filter((part) => part.colour === colour), printer).map((on) => {
      const by = toTheMiddle(on, bed);
      return {
        colour,
        parts: on.map(({ part, shape, turned, column, row }) => ({
          part,
          turned,
          at: [bed.corner[0] + column * CELL + shape.shift[0] + by[0], bed.corner[1] + row * CELL + shape.shift[1] + by[1]] as const,
        })),
      };
    }));
}
