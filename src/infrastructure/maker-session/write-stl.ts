// Maker Session: writes a gift tag's file.

/** Triangles, 9 coordinates each, as a binary STL. It says what it is and nothing about whose name is on it (BR-20). */
export function writeStl(triangles: Float32Array): Uint8Array<ArrayBuffer> {
  const count = triangles.length / 9;
  const bytes = new Uint8Array(84 + 50 * count);
  bytes.set(new TextEncoder().encode('Gift Card Slide & Seek engraved gift tag'.padEnd(80, ' ')), 0);
  const data = new DataView(bytes.buffer);
  data.setUint32(80, count, true);
  for (let t = 0; t < count; t++) {
    const at = triangles.subarray(t * 9, t * 9 + 9);
    const [ux, uy, uz, vx, vy, vz] = [at[3] - at[0], at[4] - at[1], at[5] - at[2], at[6] - at[0], at[7] - at[1], at[8] - at[2]];
    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2) || 1; // Math.hypot may differ between browsers
    normal.forEach((of, i) => data.setFloat32(84 + t * 50 + i * 4, of / length, true));
    at.forEach((of, i) => data.setFloat32(84 + t * 50 + 12 + i * 4, of, true));
  }
  return bytes;
}
