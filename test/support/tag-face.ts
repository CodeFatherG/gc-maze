// Gift tags as their reader sees them, and the engraved file the site should give, made here in Node.
import fs from 'node:fs';
import type { Manifold } from 'manifold-3d';
import { engraveName } from '../../src/application/print-kit/index.ts';
import { TAGS, type EngravableTag } from '../../src/domain/print-kit/index.ts';
import { readStl } from '../../src/infrastructure/maker-session/read-stl.ts';
import { writeStl } from '../../src/infrastructure/maker-session/write-stl.ts';
import { inTheBox } from './placed-parts.ts';
import { stlToManifold } from './stl-check.ts';

export const ENGRAVABLE: readonly EngravableTag[] = ['under-bow', 'hanging'];

/** The tag itself, which is the last part of its choice: a hanging tag comes after its strap. */
export const tagPart = (id: EngravableTag) => TAGS.find((tag) => tag.id === id)!.parts.at(-1)!;

export const blankTag = (id: EngravableTag): Buffer => fs.readFileSync(new URL(`../../site/fixed_parts/${tagPart(id).file}`, import.meta.url));

/** The file of this tag with this name. Throws when the name is refused. */
export async function engravedTag(id: EngravableTag, text: string): Promise<Buffer> {
  const made = await engraveName({ tag: id, text, blank: readStl(blankTag(id)) });
  if (!made.ok) throw new Error(`"${text}" was refused: ${made.why}`);
  return Buffer.from(writeStl(made.triangles));
}

/** How far the hanging tag's slant is turned back, so that its name is level. */
const SLANT = -20;

/**
 * Where the border leaves room to write, in mm as the reader sees it: from the twist pin for the tag under the bow, and from the
 * middle of the bottom edge for the hanging tag.
 */
export const PANELS: Readonly<Record<EngravableTag, { min: readonly [number, number]; max: readonly [number, number] }>> = {
  'under-bow': { min: [33.95, -7.7], max: [55.65, 7.7] },
  hanging: { min: [-8.95, 2.35], max: [8.95, 17.8] },
};

/** The tag on the finished present, turned so that its reader looks straight down on it with its name level: x to the right, y up the tag. */
export async function asRead(id: EngravableTag, stl: Uint8Array): Promise<Manifold> {
  const { place } = tagPart(id);
  const turn = (part: Manifold) => (id === 'under-bow' ? part.translate([0, -50, 0]).rotate([0, 0, 45])
    : part.rotate([0, 0, -90]).rotate([-90, 0, 0]).rotate([0, 0, SLANT]));
  const seen = turn(inTheBox(await stlToManifold(stl), place));
  if (id === 'under-bow') return seen;
  const { min, max } = turn(inTheBox(await stlToManifold(blankTag(id)), place)).boundingBox();
  return seen.translate([-(min[0] + max[0]) / 2, -min[1], 0]);
}

/** Everything the name took from the blank tag, one piece for each separate stroke, as its reader sees it. */
export async function lettersCut(id: EngravableTag, engraved: Uint8Array): Promise<Manifold[]> {
  const [blank, tag] = [await asRead(id, blankTag(id)), await asRead(id, engraved)];
  return blank.subtract(tag).decompose().filter((piece) => piece.volume() > 1e-3); // rounding in the files leaves slivers
}
