// Drawer Production: the fit tests a drawer must pass before it is released (BR-12). The reference
// generator's check_logic and check_geometry (maze_drawer.py), in the same order, plus a closed-mesh check
// on the exact bytes the Maker will download.
import { COLS, ROWS, START } from '../../src/maze/maze.ts';
import { DIMENSIONS } from './drawer.js';
import { tileShell, tiledCollider } from './collision.js';

const { PITCH, FLOOR } = DIMENSIONS;
const TOUCH = 1e-3; // mm³: more overlap than this means the drawer is blocked

export const FIT_TESTS = Object.freeze([
  'Logic',
  'Route clear',
  'Exit clear',
  'Walls block',
  'No sideways escape',
  'No second exit',
  'No over-push',
  'First pull clear',
  'No lift',
  'Closed mesh',
]);

/** A perfect maze: 74 openings, every position reachable, every route step one open step. */
function logic(maze) {
  let openings = 0;
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (maze.isOpen([c, r], [c + 1, r])) openings++;
      if (maze.isOpen([c, r], [c, r + 1])) openings++;
    }
  }
  if (openings !== COLS * ROWS - 1) return false;

  const seen = new Set([`${START[0]},${START[1]}`]);
  const queue = [START];
  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = [c + dc, r + dr];
      const key = `${next[0]},${next[1]}`;
      if (!seen.has(key) && maze.isOpen([c, r], next)) {
        seen.add(key);
        queue.push(next);
      }
    }
  }
  if (seen.size !== COLS * ROWS) return false;

  const { route } = maze;
  for (let i = 1; i < route.length; i++) {
    const [a, b] = [route[i - 1], route[i]];
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1 || !maze.isOpen(a, b)) return false;
  }
  return true;
}

/**
 * The STL is one clean solid, as a slicer needs it: at least one triangle, no NaN, no zero-area triangle,
 * every edge used once in each direction (closed and consistently wound), all triangles joined into one
 * body, and a positive volume (not inside out). Vertices are matched by exact position.
 */
function closedMesh(stl) {
  if (stl.byteLength < 84) return false;
  const view = new DataView(stl.buffer, stl.byteOffset, stl.byteLength);
  const count = view.getUint32(80, true);
  if (count === 0 || stl.byteLength !== 84 + 50 * count) return false;
  const ids = new Map();
  const edges = new Map();
  const parent = [];
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  let volume = 0;
  for (let t = 0; t < count; t++) {
    const p = [];
    const corner = [];
    for (let k = 0; k < 3; k++) {
      const o = 84 + t * 50 + 12 + k * 12;
      const q = [view.getFloat32(o, true), view.getFloat32(o + 4, true), view.getFloat32(o + 8, true)];
      if (!q.every(Number.isFinite)) return false;
      const key = q.join(',');
      if (!ids.has(key)) {
        ids.set(key, ids.size);
        parent.push(parent.length);
      }
      p.push(q);
      corner.push(ids.get(key));
    }
    const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
    const v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    if (!(area > 1e-9)) return false;
    volume +=
      (p[0][0] * (p[1][1] * p[2][2] - p[1][2] * p[2][1]) -
        p[0][1] * (p[1][0] * p[2][2] - p[1][2] * p[2][0]) +
        p[0][2] * (p[1][0] * p[2][1] - p[1][1] * p[2][0])) / 6;
    for (const [a, b] of [[corner[0], corner[1]], [corner[1], corner[2]], [corner[2], corner[0]]]) {
      const edge = `${a}>${b}`;
      edges.set(edge, (edges.get(edge) || 0) + 1);
      parent[find(a)] = find(b);
    }
  }
  for (const [edge, n] of edges) {
    const [a, b] = edge.split('>');
    if (n !== 1 || edges.get(`${b}>${a}`) !== 1) return false;
  }
  const root = find(0);
  for (let i = 1; i < parent.length; i++) if (find(i) !== root) return false;
  return volume > 0;
}

/**
 * Run the fit tests on a drawer (reference frame) in the box shell.
 * parts: { maze, drawer, shell, stl }. options: stopAtFirstFailure (default true);
 * shellTiles: tiles of this shell from tileShell(), to reuse them across runs.
 * → { passed, failedTest, wallsBlocked, results: [{ name, passed }] }
 */
export function runFitTests(M, { maze, drawer, shell, stl }, { stopAtFirstFailure = true, shellTiles } = {}) {
  const tiles = shellTiles ?? tileShell(M, shell);
  const collider = tiledCollider(M, tiles, drawer);
  // Only "more than TOUCH or not" matters, so each check may stop summing once it passes TOUCH.
  const overlapAt = (c, r, z = FLOOR) => collider.volumeAt((c - 2) * PITCH, -r * PITCH, z, { above: TOUCH });
  const hit = (c, r) => overlapAt(c, r) > TOUCH;
  let wallsBlocked = 0;

  const checks = {
    Logic: () => logic(maze),
    'Route clear': () => {
      const { route } = maze;
      for (let i = 1; i < route.length; i++) {
        const [a, b] = [route[i - 1], route[i]];
        for (const t of [0, 0.25, 0.5, 0.75]) {
          if (hit(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
        }
      }
      return true;
    },
    'Exit clear': () => [0.5, 1, 2, 5, 10, 20].every((extra) => !hit(maze.exitCol, ROWS - 1 + extra)),
    'Walls block': () => {
      let all = true;
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          for (const [dc, dr] of [[1, 0], [0, 1]]) {
            const next = [c + dc, r + dr];
            if (next[0] >= COLS || next[1] >= ROWS || maze.isOpen([c, r], next)) continue;
            if (hit(c + dc * 0.5, r + dr * 0.5)) wallsBlocked++;
            else all = false;
          }
        }
      }
      return all;
    },
    'No sideways escape': () => {
      for (let r = 0; r < ROWS; r++) if (!hit(-0.5, r) || !hit(COLS - 0.5, r)) return false;
      return true;
    },
    'No second exit': () => {
      for (let c = 0; c < COLS; c++) if (c !== maze.exitCol && !hit(c, ROWS - 0.5)) return false;
      return true;
    },
    'No over-push': () => hit(2, -0.2),
    'First pull clear': () => !hit(2, 0.5) && !hit(2, 1),
    'No lift': () => overlapAt(2, 0, FLOOR + 0.5) > TOUCH,
    'Closed mesh': () => closedMesh(stl),
  };

  const results = [];
  try {
    for (const name of FIT_TESTS) {
      const passed = checks[name]();
      results.push({ name, passed });
      if (!passed && stopAtFirstFailure) break;
    }
  } finally {
    collider.dispose();
    if (!shellTiles) tiles.dispose();
  }
  const failed = results.find((r) => !r.passed);
  return { passed: !failed, failedTest: failed ? failed.name : null, wallsBlocked, results };
}
