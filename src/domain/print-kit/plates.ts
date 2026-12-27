// Print Kit: lays the parts out on as few plates as a printer's bed allows, one colour on each (BR-35, BR-36). Each part's real outline
// is drawn on a grid, so parts can reach into each other's gaps, and the biggest part is placed first.
import type { PrinterBed } from './printers.ts';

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
export interface Outline {
  readonly asFiled: Shape;
  readonly turned: Shape;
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

/** True unless one of the triangle's own edges has the whole square on its outer side. */
function touches(x: readonly number[], y: readonly number[], left: number, front: number): boolean {
  for (let i = 0; i < 3; i++) {
    const [j, k] = [(i + 1) % 3, (i + 2) % 3];
    const [nx, ny] = [y[j] - y[i], x[i] - x[j]];
    const inside = (x[k] - x[i]) * nx + (y[k] - y[i]) * ny;
    if (Math.abs(inside) < 1e-9) continue; // it stands on edge, so it has no inner side
    const side = Math.sign(inside);
    const nearest = Math.max(
      ...[[left, front], [left + CELL, front], [left, front + CELL], [left + CELL, front + CELL]]
        .map(([cx, cy]) => side * ((cx - x[i]) * nx + (cy - y[i]) * ny)),
    );
    if (nearest < 0) return false;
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

/** A part's outline from its triangles, 9 coordinates each, lying as it prints. */
export const outlineOf = (triangles: ArrayLike<number>): Outline => ({ asFiled: shapeOf(triangles, false), turned: shapeOf(triangles, true) });

interface OnGrid<P> {
  part: P;
  shape: Shape;
  column: number;
  row: number;
}

/** Whether a grid square, moved by `by` mm, is on a rectangle where the printer can't print. */
const blocked = ({ keepOut }: PrinterBed, column: number, row: number, by: readonly number[] = [0, 0]): boolean => {
  const [x, y] = [column * CELL + by[0], row * CELL + by[1]];
  return keepOut.some(([x0, y0, x1, y1]) => x + CELL > x0 && x < x1 && y + CELL > y0 && y < y1);
};

/** The parts of one colour on as few plates as they are found to fit on. */
function platesOf<P extends PartToPlace>(parts: readonly P[], bed: PrinterBed): Array<Array<OnGrid<P>>> {
  const [columns, rows] = bed.size.map((mm) => Math.floor(mm / CELL));
  const plates: Array<{ taken: Uint8Array; on: Array<OnGrid<P>> }> = [];
  const place = ({ taken, on }: (typeof plates)[number], part: P): boolean => {
    for (const shape of [part.outline.asFiled, part.outline.turned]) {
      const { squares } = shape;
      for (let row = 0; row + shape.rows <= rows; row++) {
        for (let column = 0; column + shape.columns <= columns; column++) {
          let free = true;
          for (let i = 0; free && i < squares.length; i += 2) free = !taken[(row + squares[i + 1]) * columns + column + squares[i]];
          if (!free) continue;
          for (let i = 0; i < squares.length; i += 2) taken[(row + squares[i + 1]) * columns + column + squares[i]] = 1;
          on.push({ part, shape, column, row });
          return true;
        }
      }
    }
    return false;
  };
  for (const part of [...parts].sort((a, b) => b.outline.asFiled.squares.length - a.outline.asFiled.squares.length)) {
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
export function layOut<P extends PartToPlace>(parts: readonly P[], bed: PrinterBed): Array<Plate<P>> {
  const colours = [...new Set(parts.map(({ colour }) => colour))];
  return colours.flatMap((colour) =>
    platesOf(parts.filter((part) => part.colour === colour), bed).map((on) => {
      const by = toTheMiddle(on, bed);
      return {
        colour,
        parts: on.map(({ part, shape, column, row }) => ({
          part,
          turned: shape === part.outline.turned,
          at: [bed.corner[0] + column * CELL + shape.shift[0] + by[0], bed.corner[1] + row * CELL + shape.shift[1] + by[1]] as const,
        })),
      };
    }));
}
