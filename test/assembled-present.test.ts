// The 3D view shows the Maker what they will have once it is built, so the parts must sit where they really go. The files
// are laid out for printing, each in its own way, and only the shapes themselves can tell whether they fit together.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Manifold, ManifoldToplevel, Vec3 } from 'manifold-3d';
import { makeDrawer } from '../src/domain/drawer-production/make-drawer.ts';
import { presentParts, type PresentPart } from '../src/domain/maker-session/index.ts';
import { BASES, BOWS, type Base, type Bow } from '../src/domain/print-kit/index.ts';
import { referenceMaze } from './support/reference-maze.ts';
import { manifold, stlToManifold } from './support/stl-check.ts';

/** mm³. Parts that push together overlap by thin ribs, none as big as this. Anything bigger is a part in the wrong place. */
const RIB = 0.4;

let M: ManifoldToplevel;
let drawer: Uint8Array;

before(async () => {
  M = await manifold();
  const made = makeDrawer(M, referenceMaze(70));
  if (!made.released) throw new Error(`the drawer failed ${made.failedTest}`);
  drawer = made.stl;
});

const nameOf = ({ file }: PresentPart): string => {
  if (file === null) return 'drawer';
  if (/_Box_top/.test(file)) return 'top';
  if (/_Box_base/.test(file)) return 'base';
  if (/_Ribbon_/.test(file)) return 'ribbon';
  if (/_Twist_pin_/.test(file)) return 'pin';
  return /_berry_cap/.test(file) ? 'cap' : 'bow';
};
const RESTS_ON: Record<string, string> = { drawer: 'base', top: 'base', ribbon: 'top', pin: 'top', bow: 'ribbon', cap: 'bow' };

async function assemble(bow: Bow, base: Base): Promise<Map<string, Manifold>> {
  const placed = new Map<string, Manifold>();
  for (const part of presentParts(bow, base)) {
    const bytes = part.file === null ? drawer : fs.readFileSync(new URL(`../site/fixed_parts/${part.file}`, import.meta.url));
    const { tipped, at: [x, y, z] } = part.place;
    placed.set(nameOf(part), (await stlToManifold(bytes)).rotate([tipped, 0, 0]).translate([x, y, z]));
  }
  return placed;
}

/** The biggest single piece shared by `a`, moved by `move`, and `b` (mm³). */
function biggestOverlap(a: Manifold, b: Manifold, move: Vec3 = [0, 0, 0]): number {
  return Math.max(0, ...a.translate(move).intersect(b).decompose().map((piece) => piece.volume()));
}

const HIDDEN = BASES[0];
const [ROSETTE] = BOWS;
const presents = [...BASES.map((base) => [ROSETTE, base] as const), ...BOWS.slice(1).map((bow) => [bow, HIDDEN] as const)];

for (const [bow, base] of presents) {
  test(`with the ${bow.name.toLowerCase()} bow and the ${base.name.toLowerCase()} base, every part rests in its place and none overlap`, async () => {
    const parts = await assemble(bow, base);
    const expected = ['base', 'bow', 'drawer', 'pin', 'ribbon', 'top'];
    assert.deepEqual([...parts.keys()].sort(), bow.files.length > 1 ? [...expected, 'cap'].sort() : expected);

    const names = [...parts.keys()];
    for (const [i, a] of names.entries()) {
      for (const b of names.slice(i + 1)) {
        const overlap = biggestOverlap(parts.get(a)!, parts.get(b)!); // both names come from the map
        assert.ok(overlap < RIB, `the ${a} and the ${b} overlap by ${overlap.toFixed(2)} mm³`);
      }
    }
    // A part that rests on another would go into it if it came down. A gap under half a millimetre is too small to see.
    for (const [part, under] of Object.entries(RESTS_ON)) {
      if (!parts.has(part)) continue;
      const pressed = biggestOverlap(parts.get(part)!, parts.get(under)!, [0, 0, -0.5]);
      assert.ok(pressed > RIB, `the ${part} floats above the ${under}`);
    }
    for (const [name, part] of parts) {
      const lowest = part.boundingBox().min[2];
      if (name === 'base') assert.ok(Math.abs(lowest) < 1e-3, 'the base stands on the table');
      else assert.ok(lowest > -1e-3, `the ${name} is above the table`);
    }
    assert.ok(biggestOverlap(parts.get('drawer')!, parts.get('base')!, [0, 1.2, 0]) > RIB, 'the drawer is pushed all the way in');
  });
}

/** Every bow is red but these. */
const BOW_COLOURS: Record<string, Record<string, string>> = {
  Snowflake: { bow: 'white' },
  Holly: { bow: 'green', cap: 'red' },
};

test('every part of the present has the colour the print notes give it', () => {
  for (const base of BASES) {
    for (const bow of BOWS) {
      const colours = Object.fromEntries(presentParts(bow, base).map((part) => [nameOf(part), part.colour]));
      assert.deepEqual(colours, {
        drawer: 'green', top: 'green', base: 'green', pin: 'green', ribbon: 'red',
        ...(BOW_COLOURS[bow.name] ?? { bow: 'red' }),
      }, `${bow.name} bow`);
    }
  }
});
