// Drawer Production: the drawer file. Binary STL, moved so its lowest corner is at the origin, as the
// reference generator exports it.

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { DEFAULT_KIND, type MazeKind } from '../maze-design/index.ts';

/** Manifold → binary STL bytes: 80-byte header naming the seed (and a dense maze), triangle count, 50 bytes per triangle. */
export function toBinaryStl(
  M: ManifoldToplevel,
  manifold: Manifold,
  seed: number,
  mazeKind: MazeKind = DEFAULT_KIND,
): Uint8Array<ArrayBuffer> {
  const { min } = manifold.boundingBox();
  const placed = manifold.translate([-min[0], -min[1], -min[2]]);
  const mesh = placed.getMesh();
  placed.delete();
  const { vertProperties: vp, triVerts, numProp } = mesh;
  const count = triVerts.length / 3;

  const bytes = new Uint8Array(84 + 50 * count);
  const header = `Gift Card Slide & Seek drawer seed ${seed}${mazeKind === 'dense' ? ' dense maze' : ''}`.padEnd(80, ' ');
  bytes.set(new TextEncoder().encode(header), 0);
  const out = new DataView(bytes.buffer);
  out.setUint32(80, count, true);

  for (let t = 0; t < count; t++) {
    const p = [0, 1, 2].map((k) => {
      const i = triVerts[t * 3 + k] * numProp;
      return [vp[i], vp[i + 1], vp[i + 2]];
    });
    const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
    const v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    const o = 84 + t * 50;
    for (let i = 0; i < 3; i++) out.setFloat32(o + i * 4, n[i] / len, true);
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 3; i++) out.setFloat32(o + 12 + k * 12 + i * 4, p[k][i], true);
    }
    out.setUint16(o + 48, 0, true);
  }
  return bytes;
}
