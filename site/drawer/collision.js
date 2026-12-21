// Drawer Production: how much the drawer overlaps the box at a given offset.
//
// The plain collider intersects the whole shell with the whole moved drawer, as the reference does.
// That costs ~3.5 ms per check and a fit test needs ~300, so the site uses the tiled collider: the shell
// (once per visit) and the drawer (once per run) are cut into tiles, and each check only intersects tile
// pairs whose bounding boxes overlap. The tiles of one solid don't overlap each other, so the summed
// volume is the same; unit tests compare both on many positions.
import { Scope } from './scope.js';
import { DIMENSIONS } from './drawer.js';

const { FLOOR, SLOT_TOP, BODY_T } = DIMENSIONS;
const TILE = 16; // mm; measured fastest of 6, 8, 12 and 16
// Heights the drawer can occupy in the fit tests: resting on the floor, or lifted by 0.5 mm.
const Z_LOW = FLOOR - 0.5;
const Z_HIGH = SLOT_TOP + 1.5;
// Shell tiles are split at the floor and the slot top, so a floor or lid tile never reaches into the slot.
const SHELL_BANDS = [Z_LOW, FLOOR, SLOT_TOP, Z_HIGH];
const EPS = 1e-9;

/** Cut `solid` into tiles of TILE × TILE mm in plan, one layer per z band. */
function cut(M, solid, bands) {
  const scope = new Scope();
  const { min, max } = solid.boundingBox();
  const tiles = [];
  for (let k = 0; k < bands.length - 1; k++) {
    for (let x = min[0]; x < max[0]; x += TILE) {
      for (let y = min[1]; y < max[1]; y += TILE) {
        const block = M.Manifold.cube([TILE, TILE, bands[k + 1] - bands[k]]);
        const placed = block.translate([x, y, bands[k]]);
        block.delete();
        const piece = solid.intersect(placed);
        placed.delete();
        if (piece.isEmpty()) {
          piece.delete();
          continue;
        }
        const box = piece.boundingBox();
        tiles.push({ solid: scope.keep(piece), min: box.min, max: box.max });
      }
    }
  }
  return { tiles, dispose: () => scope.end() };
}

/** Shell tiles, reusable for every drawer tested in the same box. */
export function tileShell(M, shell) {
  return cut(M, shell, SHELL_BANDS);
}

const overlaps = (a0, a1, b0, b1) => a0 < b1 - EPS && b0 < a1 - EPS;

/** Overlap volume of the shell and the drawer moved by (dx, dy, dz), using tiles. */
export function tiledCollider(M, shellTiles, drawer) {
  const drawerTiles = cut(M, drawer, [-1, BODY_T + 1]);
  return {
    volumeAt(dx, dy, dz) {
      if (dz < Z_LOW || dz + BODY_T > Z_HIGH) {
        throw new Error(`height ${dz} is outside the tiled range`);
      }
      let volume = 0;
      for (const d of drawerTiles.tiles) {
        const lo = [d.min[0] + dx, d.min[1] + dy, d.min[2] + dz];
        const hi = [d.max[0] + dx, d.max[1] + dy, d.max[2] + dz];
        let moved = null;
        for (const s of shellTiles.tiles) {
          if (!overlaps(lo[0], hi[0], s.min[0], s.max[0])) continue;
          if (!overlaps(lo[1], hi[1], s.min[1], s.max[1])) continue;
          if (!overlaps(lo[2], hi[2], s.min[2], s.max[2])) continue;
          moved ??= d.solid.translate([dx, dy, dz]);
          const both = s.solid.intersect(moved);
          volume += both.volume();
          both.delete();
        }
        moved?.delete();
      }
      return volume;
    },
    dispose: drawerTiles.dispose,
  };
}

/** Overlap volume of the whole shell and the whole moved drawer (the reference's way). */
export function plainCollider(M, shell, drawer) {
  return {
    volumeAt(dx, dy, dz) {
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
