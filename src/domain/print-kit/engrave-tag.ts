// Print Kit: cuts a name into the face of a blank gift tag (BR-42). Only the letters go: the rest of the tag, and where it lies in its
// file, stays exactly as it is, so it still fits the box and prints as a blank one does.
import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import { outlinesOf, WIDENED, type EngravableTag, type NameLayout } from './tag-name.ts';

/** mm: two layers, so the floor of a letter is clearly below the face. */
const DEEP = 0.4;
/** Straight lines to a full turn, where a widened letter's corners are rounded. */
const ROUNDED = 16;

/**
 * Where the middle of the panel is in each tag's file (mm), and how far its writing is turned there. The tags print face down, so in
 * the file the writing is also mirrored.
 */
const IN_FILE: Readonly<Record<EngravableTag, { middle: readonly [x: number, y: number]; turned: number }>> = {
  'under-bow': { middle: [39.676, 39.676], turned: 135 },
  hanging: { middle: [0.445, 21.669], turned: -160 },
};

/** The finished face as its reader sees it, for a picture: one path to fill by the even-odd rule. In mm, y down. */
export interface TagFace {
  readonly path: string;
  readonly width: number;
  readonly height: number;
}

/** Triangles, 9 coordinates each, as one solid: corners in the same place are one. Throws when it isn't closed. */
function solidOf({ Manifold, Mesh }: ManifoldToplevel, triangles: Float32Array): Manifold {
  const numbers = new Map<string, number>();
  const corners: number[] = [];
  const triVerts = new Uint32Array(triangles.length / 3);
  for (let i = 0; i < triVerts.length; i++) {
    const corner = triangles.subarray(i * 3, i * 3 + 3);
    const key = corner.join();
    let number = numbers.get(key);
    if (number === undefined) {
      number = numbers.size;
      numbers.set(key, number);
      corners.push(...corner);
    }
    triVerts[i] = number;
  }
  const solid = new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(corners), triVerts }));
  if (solid.isEmpty() || solid.status() !== 'NoError') throw new Error('the blank tag is not one closed solid');
  return solid;
}

function trianglesOf(solid: Manifold): Float32Array<ArrayBuffer> {
  const { numProp, vertProperties, triVerts } = solid.getMesh();
  const triangles = new Float32Array(triVerts.length * 3);
  triVerts.forEach((corner, i) => triangles.set(vertProperties.subarray(corner * numProp, corner * numProp + 3), i * 3));
  return triangles;
}

function faceOf(seen: CrossSection): TagFace {
  const { min: [left, bottom], max: [right, top] } = seen.bounds();
  const path = seen.toPolygons()
    .map((ring) => `M${ring.map(([x, y]) => `${(x - left).toFixed(2)} ${(top - y).toFixed(2)}`).join('L')}Z`).join('');
  return { path, width: right - left, height: top - bottom };
}

/** This tag with this name on it. `blank` is its blank file's triangles, 9 coordinates each, and so is what comes back. */
export function engraveTag(M: ManifoldToplevel, blank: Float32Array, tag: EngravableTag, { letters, capitals }: NameLayout): {
  triangles: Float32Array<ArrayBuffer>; face: TagFace;
} {
  const { middle: [x, y], turned } = IN_FILE[tag];
  const written = M.CrossSection.union(letters.map(({ letter, at: [across, up] }) =>
    new M.CrossSection(outlinesOf(letter, capitals)).offset(WIDENED, 'Round', 2, ROUNDED).translate([across, up])));
  const inFile = written.rotate(turned).mirror([1, 0]).translate([x, y]);
  // From below the face, as a cut that starts level with it could leave a skin.
  const engraved = solidOf(M, blank).subtract(inFile.extrude(DEEP + 1).translate([0, 0, -1]));
  const seen = engraved.slice(DEEP / 2).translate([-x, -y]).mirror([1, 0]).rotate(-turned);
  return { triangles: trianglesOf(engraved), face: faceOf(seen) };
}
