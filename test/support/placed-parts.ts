// Parts where they go in the finished box, and how they balance.
import type { Manifold } from 'manifold-3d';
import type { Place } from '../../src/domain/print-kit/index.ts';

/** A part, as its file has it, put in its place in the box. */
export const inTheBox = (part: Manifold, { tipped, turned, at: [x, y, z] }: Place): Manifold =>
  part.rotate([tipped, 0, 0]).rotate([0, 0, turned]).translate([x, y, z]);

/** `part` as seen from the right of the box: to the right is further back, and up is up. */
export const fromTheRight = (part: Manifold) => part.rotate([0, 0, -90]).rotate([-90, 0, 0]).project();

/** The point a part balances on, whatever way up it is. */
export function centreOfMass(part: Manifold): number[] {
  const { vertProperties, triVerts, numProp } = part.getMesh();
  const corner = (i: number) => vertProperties.subarray(triVerts[i] * numProp, triVerts[i] * numProp + 3);
  let volume = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i < triVerts.length; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    // Six times the volume of the piece between this triangle and the origin, which balances on the mean of its four corners.
    const six = a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    volume += six;
    for (const axis of [0, 1, 2]) sum[axis] += six * (a[axis] + b[axis] + c[axis]) / 4;
  }
  return sum.map((of) => of / volume);
}
