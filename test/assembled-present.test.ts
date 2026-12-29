// The 3D view shows the Maker what they will have once it is built, so the parts must sit where they really go. The files
// are laid out for printing, each in its own way, and only the shapes themselves can tell whether they fit together.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Manifold, ManifoldToplevel, Vec3 } from 'manifold-3d';
import { makeDrawer } from '../src/domain/drawer-production/make-drawer.ts';
import { presentParts, type PresentPart } from '../src/domain/maker-session/index.ts';
import { basesFor, BOWS, movedOff, TAGS, type Base, type Bow, type Tag, type WayOff } from '../src/domain/print-kit/index.ts';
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
  if (/_Disc_/.test(file)) return 'disc';
  if (/_Gift_tag_/.test(file)) return 'tag';
  return /_berry_cap/.test(file) ? 'cap' : 'bow';
};
const [NO_TAG, UNDER_BOW] = TAGS;
/** What is between the ribbon and the bow. */
const underBow = (tag: Tag): string => (tag === NO_TAG ? 'disc' : 'tag');
/** What each part rests on. */
const restsOn = (tag: Tag): Record<string, string> => ({
  drawer: 'base', top: 'base', ribbon: 'top', pin: 'top', [underBow(tag)]: 'ribbon', bow: underBow(tag), cap: 'bow',
});

async function assemble(bow: Bow, base: Base, tag: Tag): Promise<Map<string, Manifold>> {
  const placed = new Map<string, Manifold>();
  for (const part of presentParts(bow, base, tag)) {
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

const BASES = basesFor('sparse');
const HIDDEN = BASES[0];
const [ROSETTE] = BOWS;
const presents = [
  ...BASES.map((base) => [ROSETTE, base, NO_TAG] as const),
  ...BOWS.slice(1).map((bow) => [bow, HIDDEN, NO_TAG] as const),
  ...BOWS.map((bow) => [bow, HIDDEN, UNDER_BOW] as const),
];
const inWords = (bow: Bow, base: Base, tag: Tag): string =>
  `with the ${bow.name.toLowerCase()} bow, the ${base.name.toLowerCase()} base and ${tag === NO_TAG ? 'no tag' : 'a gift tag'}`;

for (const [bow, base, tag] of presents) {
  test(`${inWords(bow, base, tag)}, every part rests in its place and none overlap`, async () => {
    const parts = await assemble(bow, base, tag);
    const expected = ['base', 'bow', 'drawer', 'pin', 'ribbon', 'top', underBow(tag), ...(bow.files.length > 1 ? ['cap'] : [])];
    assert.deepEqual([...parts.keys()].sort(), expected.sort());

    const names = [...parts.keys()];
    for (const [i, a] of names.entries()) {
      for (const b of names.slice(i + 1)) {
        const overlap = biggestOverlap(parts.get(a)!, parts.get(b)!); // both names come from the map
        assert.ok(overlap < RIB, `the ${a} and the ${b} overlap by ${overlap.toFixed(2)} mm³`);
      }
    }
    // A part that rests on another would go into it if it came down. A gap under half a millimetre is too small to see.
    for (const [part, under] of Object.entries(restsOn(tag))) {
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

/** How far (mm) to pull a part up to feel what holds it, and how much of it (mm³) must then be in the way. */
const PULL = 1;
/** Measured from the box that was printed and holds together. A pin of another height misses the clip in the bow. */
const HOLDS = { topOnPin: 2.8, pinOnRibbon: 0.5, pinOnBow: 1.2 };

for (const tag of TAGS) test(`the twist pin locks into the top, and holds the ribbon and every bow over the ${underBow(tag)}`, async () => {
  const filler = underBow(tag);
  for (const bow of BOWS) {
    const parts = await assemble(bow, HIDDEN, tag);
    const held = (part: string, by: string) => parts.get(part)!.translate([0, 0, PULL]).intersect(parts.get(by)!).volume(); // every present has them
    assert.ok(held('bow', filler) === 0 && parts.get(filler)!.translate([0, 0, PULL]).intersect(parts.get('bow')!).volume() > 1, `${bow.name}: the ${filler} fills the room under the bow`);
    for (const move of [[-2, 0, 0], [2, 0, 0], [0, -1, 0], [0, 1, 0]] as const) {
      assert.ok(biggestOverlap(parts.get(filler)!, parts.get('pin')!, [...move]) > 1, `${bow.name}: the ${filler} is around the pin, so it can't slide by ${move.join(', ')}`);
    }
    for (const [part, by, least] of [['pin', 'top', HOLDS.topOnPin], ['ribbon', 'pin', HOLDS.pinOnRibbon], ['bow', 'pin', HOLDS.pinOnBow]] as const) {
      const inTheWay = held(part, by);
      assert.ok(inTheWay >= least, `${bow.name}: the ${by} holds the ${part} by ${inTheWay.toFixed(2)} mm³, not ${least}`);
    }
  }
});

/** How far (mm) from the pin's middle the part to write on starts; before it are only the round end and the cords. */
const LABEL_FROM = 25;

test('the gift tag points to the front right corner, and with every bow its face can be read from above', async () => {
  for (const bow of BOWS) {
    const parts = await assemble(bow, HIDDEN, UNDER_BOW);
    // Turned so that the way to the front right corner is along x, with the pin at the origin.
    const seen = (part: Manifold) => part.translate([0, -50, 0]).rotate([0, 0, 45]);
    const tag = seen(parts.get('tag')!);
    const { min, max } = tag.boundingBox();
    assert.ok(max[0] > 50 && min[0] > -10 && Math.abs(min[1] + max[1]) < 0.01, `it lies along that line: ${min} to ${max}`);
    const label = tag.trimByPlane([1, 0, 0], LABEL_FROM).project();
    const inTheWay = [...parts].filter(([name]) => name === 'bow' || name === 'cap').map(([, part]) => seen(part).project());
    const shown = inTheWay.reduce((left, above) => left.subtract(above), label).area() / label.area();
    assert.ok(shown >= 0.95, `${bow.name}: ${(shown * 100).toFixed(1)}% shows`);
  }
});

test('the gift tag hardly turns, and stays inside the lid, so it never covers the seed label in front of it', async () => {
  const parts = await assemble(ROSETTE, HIDDEN, UNDER_BOW);
  const [tag, pin, ribbon, top] = ['tag', 'pin', 'ribbon', 'top'].map((name) => parts.get(name)!); // every such present has them
  const lid = top.boundingBox();
  const fits = (moved: Manifold) => [pin, ribbon].every((part) => moved.intersect(part).volume() < 0.005);
  const turnedBy = new Set<number>();
  // Wherever the slot has room on the pin: 0.25 mm to each side and 0.3 mm to the front and back.
  for (let degrees = -6; degrees <= 6; degrees += 0.25) {
    const turned = tag.translate([0, -50, 0]).rotate([0, 0, degrees]).translate([0, 50, 0]);
    for (const x of [-0.25, -0.125, 0, 0.125, 0.25]) {
      for (const y of [-0.3, -0.15, 0, 0.15, 0.3]) {
        const moved = turned.translate([x, y, 0]);
        if (!fits(moved)) continue;
        turnedBy.add(degrees);
        const { min, max } = moved.boundingBox();
        assert.ok(max[0] < lid.max[0] && min[1] > lid.min[1], `turned ${degrees}°, it reaches ${max[0].toFixed(2)}, ${min[1].toFixed(2)}`);
      }
    }
  }
  assert.ok(turnedBy.has(0), 'it goes on straight');
  assert.ok(Math.max(...[...turnedBy].map(Math.abs)) <= 4, `it turns ${Math.min(...turnedBy)}° to ${Math.max(...turnedBy)}°`);
});

/** How many looks to take while the present goes from put together to all apart: each part's stretch starts and ends on one. */
const LOOKS = 60;
/** Holly's berry cap is on its leaves, so it is off before them. */
const COMES_OFF = ['drawer', 'cap', 'bow', 'disc', 'tag', 'ribbon', 'pin', 'top'];

/** Whether a part with this way off has not moved at all yet. */
function inItsPlace(off: WayOff | null, apart: number): boolean {
  const { turned, by } = movedOff(off, apart);
  return turned === 0 && by.every((mm) => mm === 0);
}

/** `part` where it is once it has moved, turning about the upright line through the middle of the box. */
function moveOff(part: Manifold, off: WayOff | null, apart: number): Manifold {
  const { turned, by: [x, y, z] } = movedOff(off, apart);
  return part.translate([0, -50, 0]).rotate([0, 0, turned]).translate([x, y + 50, z]);
}

for (const [bow, base, tag] of presents) {
  test(`${inWords(bow, base, tag)}, the parts come off one at a time, the last one on first, and none goes through another`, async () => {
    const parts = await assemble(bow, base, tag);
    const ways = new Map(presentParts(bow, base, tag).map((part) => [nameOf(part), part.off]));
    const at = (name: string, apart: number) => JSON.stringify(movedOff(ways.get(name)!, apart)); // null for the base
    const names = [...parts.keys()];
    for (const name of names) assert.ok(inItsPlace(ways.get(name)!, 0), `the ${name} starts in its place`);

    const cameOff: string[] = [];
    for (let look = 1; look <= LOOKS; look++) {
      const apart = look / LOOKS;
      const onTheWay = names.filter((name) => at(name, apart) !== at(name, 0) && at(name, apart) !== at(name, 1));
      assert.ok(onTheWay.length <= 1, `${onTheWay.join(' and ')} move at once, ${apart} apart`);
      const moving = names.filter((name) => at(name, apart) !== at(name, (look - 1) / LOOKS));
      for (const name of moving) {
        if (!cameOff.includes(name)) cameOff.push(name);
        const part = moveOff(parts.get(name)!, ways.get(name)!, apart); // both maps hold every part
        for (const other of names) {
          if (other === name) continue;
          // The base's pin sits in the drawer's maze. A real drawer goes round the walls; this one comes straight out.
          if (name === 'drawer' && other === 'base') continue;
          const overlap = biggestOverlap(part, moveOff(parts.get(other)!, ways.get(other)!, apart));
          assert.ok(overlap < RIB, `the ${name} goes ${overlap.toFixed(2)} mm³ into the ${other}, ${apart} apart`);
        }
      }
      assert.ok(inItsPlace(ways.get('base')!, apart), 'the base stays');
      const { turned, by: [x, y, z] } = movedOff(ways.get('drawer')!, apart);
      assert.ok(turned === 0 && x === 0 && z === 0 && y < 0, 'the drawer only slides forward');
    }
    assert.deepEqual(cameOff, COMES_OFF.filter((name) => parts.has(name)));

    const box = moveOff(parts.get('top')!, ways.get('top')!, 1).boundingBox();
    const drawerOut = moveOff(parts.get('drawer')!, ways.get('drawer')!, 1).boundingBox();
    assert.ok(drawerOut.max[1] < box.min[1], 'the drawer is all the way out in front of the box');
    for (const [part, under] of Object.entries(restsOn(tag))) {
      if (part === 'drawer' || !parts.has(part)) continue;
      const rise = (name: string) => movedOff(ways.get(name)!, 1).by[2];
      assert.ok(rise(part) >= rise(under) + 8, `the ${part} ends clear of the ${under}`);
    }
  });
}

test('the twist pin turns a quarter turn anticlockwise, seen from above, and only then comes up', async () => {
  const parts = await assemble(ROSETTE, HIDDEN, NO_TAG);
  const { off } = presentParts(ROSETTE, HIDDEN, NO_TAG).find((part) => nameOf(part) === 'pin')!; // every present has one
  let before = 0;
  for (let look = 0; look <= 1000; look++) {
    const { turned, by } = movedOff(off, look / 1000);
    assert.ok(turned >= before && turned <= 90, `it turns one way only, to 90°: ${turned}° after ${before}°`);
    if (turned < 90) assert.ok(by.every((mm) => mm === 0), 'it is locked until it has turned');
    // Turned the other way, it would go four times this far into the top.
    if (Math.floor(turned / 5) > Math.floor(before / 5)) {
      const overlap = biggestOverlap(moveOff(parts.get('pin')!, off, look / 1000), parts.get('top')!);
      assert.ok(overlap < 0.05, `turned ${turned.toFixed(0)}°, it goes ${overlap.toFixed(2)} mm³ into the top`);
    }
    before = turned;
  }
  assert.equal(before, 90);
});

/** Every bow takes the ribbon colour but these, which only look right in their own. */
const BOW_COLOURS: Record<string, Record<string, string>> = {
  Snowflake: { bow: 'white' },
  Holly: { bow: 'green', cap: 'red' },
};

test('every part of the present has the colour the print notes give it', () => {
  for (const base of BASES) {
    for (const [bow, tag] of BOWS.flatMap((of) => TAGS.map((tag) => [of, tag] as const))) {
      const colours = Object.fromEntries(presentParts(bow, base, tag).map((part) => [nameOf(part), part.colour]));
      assert.deepEqual(colours, {
        drawer: 'box', top: 'box', base: 'box', pin: 'box', ribbon: 'ribbon',
        ...(tag === NO_TAG ? { disc: 'ribbon' } : { tag: 'white' }),
        ...(BOW_COLOURS[bow.name] ?? { bow: 'ribbon' }),
      }, `${bow.name} bow, ${tag.name}`);
    }
  }
});
