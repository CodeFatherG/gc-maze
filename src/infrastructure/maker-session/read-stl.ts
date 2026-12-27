// Maker Session: reads a part's file.

/** The triangles of a binary STL, 9 coordinates each. */
export function readStl(bytes: Uint8Array): Float32Array {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = bytes.byteLength < 84 ? -1 : data.getUint32(80, true);
  if (bytes.byteLength !== 84 + 50 * count) throw new Error('not a binary STL');
  const triangles = new Float32Array(count * 9);
  for (let t = 0; t < count; t++) {
    for (let i = 0; i < 9; i++) triangles[t * 9 + i] = data.getFloat32(84 + t * 50 + 12 + i * 4, true); // after the 12 bytes of its normal
  }
  return triangles;
}
