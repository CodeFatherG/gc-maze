// Drawer Production: how much the drawer overlaps the box at a given offset.
//
// The plain collider intersects the whole shell with the whole moved drawer, as the reference does.
// That costs ~3.5 ms per check and a fit test needs ~300, so the site uses the tiled collider: the shell
// (as needed, kept for the visit) and the drawer (once per run) are cut into tiles, and each check only intersects tile
// pairs whose bounding boxes overlap. The tiles of one solid don't overlap each other, so the summed
// volume is the same; unit tests compare both on many positions.
import type { Manifold, ManifoldToplevel, Vec3 } from 'manifold-3d';
import { Scope } from './scope.ts';
import { GRIDS, MAZE_KINDS } from '../maze-design/index.ts';
import { drawerSizes } from './drawer.ts';

const { FLOOR, SLOT_TOP, BODY_T, PIN_Y } = drawerSizes('sparse'); // the same for either kind of maze
const TILE = 16; // mm; measured fastest of 6, 8, 12 and 16
// Heights the drawer can occupy in the fit tests: resting on the floor, or lifted by 0.5 mm.
const Z_LOW = FLOOR - 0.5;
const Z_HIGH = SLOT_TOP + 1.5;
// Shell tiles are split at the floor and the slot top, so a floor or lid tile never reaches into the slot.
const SHELL_BANDS = [Z_LOW, FLOOR, SLOT_TOP, Z_HIGH];
// Most checks only touch the pin, so the grids are placed to keep it in one tile on each side: the shell's
// grid is centred on the pin, and the drawer's middle column is wide enough for every sideways position
// the fit tests use (half a step past either edge column), for either kind of maze.
const PIN_REACH = Math.max(...MAZE_KINDS.map((mazeKind) => {
  const { PITCH, PIN } = drawerSizes(mazeKind);
  return (GRIDS[mazeKind].start[0] + 0.5) * PITCH + PIN.width / 2 + 0.3;
}));
const EPS = 1e-9;

/** A piece of the drawer, with its bounds and size. */
interface DrawerTile {
  solid: Manifold;
  min: Vec3;
  max: Vec3;
  triangles: number;
}
/** A cell of the shell's grid; its piece of the shell is cut on first use (`solid` null until then, or if empty). */
export interface ShellTile {
  cell: [lo: Vec3, hi: Vec3];
  min: Vec3;
  max: Vec3;
  solid: Manifold | null;
  cutDone: boolean;
  triangles: number;
}
export interface ShellTiles {
  tiles: ShellTile[];
  ready(tile: ShellTile): boolean;
  dispose(): void;
}
export interface Collider {
  volumeAt(dx: number, dy: number, dz: number, options?: { above?: number }): number;
  dispose(): void;
}

/** Boundaries every `step` from `anchor`, covering lo…hi. */
function grid(lo: number, hi: number, anchor: number, step: number): number[] {
  const first = anchor + Math.floor((lo - anchor) / step) * step;
  const lines: number[] = [];
  for (let v = first; v < hi; v += step) lines.push(v);
  lines.push(lines[lines.length - 1] + step);
  return lines;
}

/** Cut `solid` into one tile per cell of the xs × ys × zs boundaries; empty cells are dropped. */
function cut(
  M: ManifoldToplevel,
  solid: Manifold,
  xs: readonly number[],
  ys: readonly number[],
  zs: readonly number[],
): { tiles: DrawerTile[]; dispose(): void } {
  const scope = new Scope();
  const tiles: DrawerTile[] = [];
  for (let k = 0; k < zs.length - 1; k++) {
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < ys.length - 1; j++) {
        const block = M.Manifold.cube([xs[i + 1] - xs[i], ys[j + 1] - ys[j], zs[k + 1] - zs[k]]);
        const placed = block.translate([xs[i], ys[j], zs[k]]);
        block.delete();
        const piece = solid.intersect(placed);
        placed.delete();
        if (piece.isEmpty()) {
          piece.delete();
          continue;
        }
        const box = piece.boundingBox();
        tiles.push({ solid: scope.keep(piece), min: box.min, max: box.max, triangles: piece.numTri() });
      }
    }
  }
  return { tiles, dispose: () => scope.end() };
}

/**
 * Shell tiles, reusable for every drawer tested in the same box. Only a few are ever needed (most checks
 * touch the pin and stop at the first overlap), so each tile is cut the first time a check reaches its
 * cell and kept for later runs. Until then a tile's bounds are its whole cell.
 */
export function tileShell(M: ManifoldToplevel, shell: Manifold): ShellTiles {
  const scope = new Scope();
  const { min, max } = shell.boundingBox();
  const xs = grid(min[0], max[0], -TILE / 2, TILE);
  const ys = grid(min[1], max[1], PIN_Y - TILE / 2, TILE);
  const zs = SHELL_BANDS;
  const tiles: ShellTile[] = [];
  for (let k = 0; k < zs.length - 1; k++) {
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < ys.length - 1; j++) {
        tiles.push({
          cell: [[xs[i], ys[j], zs[k]], [xs[i + 1], ys[j + 1], zs[k + 1]]],
          min: [xs[i], ys[j], zs[k]],
          max: [xs[i + 1], ys[j + 1], zs[k + 1]],
          solid: null,
          cutDone: false,
          triangles: 0, // set when the tile is cut; read only once it has a solid
        });
      }
    }
  }
  /** Cut the tile's piece of the shell if not done yet. Returns false if the cell holds no shell. */
  const ready = (tile: ShellTile): boolean => {
    if (!tile.cutDone) {
      // Marked done only once the cut has worked: a failed cut must be retried, never taken as empty.
      const [lo, hi] = tile.cell;
      const block = M.Manifold.cube([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]);
      const placed = block.translate(lo);
      block.delete();
      let piece: Manifold;
      try {
        piece = shell.intersect(placed);
      } finally {
        placed.delete();
      }
      if (piece.isEmpty()) {
        piece.delete();
      } else {
        const box = piece.boundingBox();
        tile.triangles = piece.numTri();
        tile.solid = scope.keep(piece);
        tile.min = box.min;
        tile.max = box.max;
      }
      tile.cutDone = true;
    }
    return tile.solid !== null;
  };
  return { tiles, ready, dispose: () => scope.end() };
}

const overlaps = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 - EPS && b0 < a1 - EPS;

/**
 * Overlap volume of the shell and the drawer moved by (dx, dy, dz), using tiles. With `above`, it stops
 * as soon as the volume passes that amount (enough to tell a hit), and returns what it has summed.
 */
export function tiledCollider(M: ManifoldToplevel, shellTiles: ShellTiles, drawer: Manifold): Collider {
  const { min, max } = drawer.boundingBox();
  const xs = [min[0], -PIN_REACH, PIN_REACH, max[0]];
  const drawerTiles = cut(M, drawer, xs, grid(min[1], max[1], min[1], TILE), [-1, BODY_T + 1]);
  return {
    volumeAt(dx: number, dy: number, dz: number, { above = Infinity }: { above?: number } = {}): number {
      if (dz < Z_LOW || dz + BODY_T > Z_HIGH) {
        throw new Error(`height ${dz} is outside the tiled range`);
      }
      let volume = 0;
      for (const d of drawerTiles.tiles) {
        const lo = [d.min[0] + dx, d.min[1] + dy, d.min[2] + dz];
        const hi = [d.max[0] + dx, d.max[1] + dy, d.max[2] + dz];
        for (const s of shellTiles.tiles) {
          if (!overlaps(lo[0], hi[0], s.min[0], s.max[0])) continue;
          if (!overlaps(lo[1], hi[1], s.min[1], s.max[1])) continue;
          if (!overlaps(lo[2], hi[2], s.min[2], s.max[2])) continue;
          if (!s.cutDone) {
            // First use: cut the tile, then test again against its real (smaller) bounds.
            if (!shellTiles.ready(s)) continue;
            if (!overlaps(lo[0], hi[0], s.min[0], s.max[0])) continue;
            if (!overlaps(lo[1], hi[1], s.min[1], s.max[1])) continue;
            if (!overlaps(lo[2], hi[2], s.min[2], s.max[2])) continue;
          }
          if (!s.solid) continue;
          // Move whichever tile is smaller: cheaper, and the overlap volume is the same.
          let both: Manifold;
          if (s.triangles < d.triangles) {
            const moved = s.solid.translate([-dx, -dy, -dz]);
            both = d.solid.intersect(moved);
            moved.delete();
          } else {
            const moved = d.solid.translate([dx, dy, dz]);
            both = s.solid.intersect(moved);
            moved.delete();
          }
          volume += both.volume();
          both.delete();
          if (volume > above) return volume;
        }
      }
      return volume;
    },
    dispose: drawerTiles.dispose,
  };
}

/** Overlap volume of the whole shell and the whole moved drawer (the reference's way). */
export function plainCollider(M: ManifoldToplevel, shell: Manifold, drawer: Manifold): Collider {
  return {
    volumeAt(dx: number, dy: number, dz: number): number {
      const moved = drawer.translate([dx, dy, dz]);
      const both = shell.intersect(moved);
      const volume = both.volume();
      both.delete();
      moved.delete();
      return volume;
    },
    dispose() {},
  };
}
