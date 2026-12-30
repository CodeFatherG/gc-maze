// The 3D view shows the Maker what they will have once it is built, so the parts must sit where they really go. The files
// are laid out for printing, each in its own way, and only the shapes themselves can tell whether they fit together.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Manifold, ManifoldToplevel, Vec3 } from 'manifold-3d';
import { makeDrawer } from '../src/domain/drawer-production/make-drawer.ts';
import { presentName, presentParts, type PresentPart } from '../src/domain/maker-session/index.ts';
import { basesFor, BOWS, EXTRAS, movedOff, TAGS, type Base, type Bow, type Tag, type WayOff } from '../src/domain/print-kit/index.ts';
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
  if (/_Tag_strap_/.test(file)) return 'strap';
  if (/_Hanging_tag_/.test(file)) return 'hanging tag';
  if (/_Cash_cover_/.test(file)) return 'cover';
  return /_berry_cap/.test(file) ? 'cap' : 'bow';
};
const [NO_TAG, UNDER_BOW, HANGING] = TAGS;
/** The parts a choice of tag adds, the one between the ribbon and the bow first. */
const partsOf = (tag: Tag): string[] => (tag === NO_TAG ? ['disc'] : tag === UNDER_BOW ? ['tag'] : ['strap', 'hanging tag']);
const underBow = (tag: Tag): string => partsOf(tag)[0];
/** What each part rests on. The hanging tag is on a hook instead, which has a test of its own. */
const restsOn = (tag: Tag): Record<string, string> => ({
  drawer: 'base', top: 'base', ribbon: 'top', pin: 'top', [underBow(tag)]: 'ribbon', bow: underBow(tag), cap: 'bow',
});

async function assemble(bow: Bow, base: Base, tag: Tag, extras: typeof EXTRAS = []): Promise<Map<string, Manifold>> {
  const placed = new Map<string, Manifold>();
  for (const part of presentParts(bow, base, tag, extras)) {
    const bytes = part.file === null ? drawer : fs.readFileSync(new URL(`../site/fixed_parts/${part.file}`, import.meta.url));
    const { tipped, turned, at: [x, y, z] } = part.place;
    placed.set(nameOf(part), (await stlToManifold(bytes)).rotate([tipped, 0, 0]).rotate([0, 0, turned]).translate([x, y, z]));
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
  ...[UNDER_BOW, HANGING].flatMap((tag) => BOWS.map((bow) => [bow, HIDDEN, tag] as const)),
];
const inWords = (bow: Bow, base: Base, tag: Tag): string =>
  `with the ${bow.name.toLowerCase()} bow, the ${base.name.toLowerCase()} base and ${tag === NO_TAG ? 'no tag' : tag === UNDER_BOW ? 'a gift tag' : 'a hanging tag'}`;

for (const [bow, base, tag] of presents) {
  test(`${inWords(bow, base, tag)}, every part rests in its place and none overlap`, async () => {
    const parts = await assemble(bow, base, tag);
    const expected = ['base', 'bow', 'drawer', 'pin', 'ribbon', 'top', ...partsOf(tag), ...(bow.files.length > 1 ? ['cap'] : [])];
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

/** Every way `part` can sit on the box with the play it has: it goes on over the pin, and the ribbon stops it turning far. */
function* withPlay(part: Manifold, pin: Manifold, ribbon: Manifold): Generator<{ degrees: number; moved: Manifold }> {
  // Wherever the slot has room on the pin: 0.25 mm to each side and 0.3 mm to the front and back.
  for (let degrees = -6; degrees <= 6; degrees += 0.25) {
    const turned = part.translate([0, -50, 0]).rotate([0, 0, degrees]).translate([0, 50, 0]);
    for (const x of [-0.25, -0.125, 0, 0.125, 0.25]) {
      for (const y of [-0.3, -0.15, 0, 0.15, 0.3]) {
        const moved = turned.translate([x, y, 0]);
        if ([pin, ribbon].every((other) => moved.intersect(other).volume() < 0.005)) yield { degrees, moved };
      }
    }
  }
}

test('the gift tag hardly turns, and stays inside the lid, so it never covers the seed label in front of it', async () => {
  const parts = await assemble(ROSETTE, HIDDEN, UNDER_BOW);
  const [tag, pin, ribbon, top] = ['tag', 'pin', 'ribbon', 'top'].map((name) => parts.get(name)!); // every such present has them
  const lid = top.boundingBox();
  const turnedBy = new Set<number>();
  for (const { degrees, moved } of withPlay(tag, pin, ribbon)) {
    turnedBy.add(degrees);
    const { min, max } = moved.boundingBox();
    assert.ok(max[0] < lid.max[0] && min[1] > lid.min[1], `turned ${degrees}°, it reaches ${max[0].toFixed(2)}, ${min[1].toFixed(2)}`);
  }
  assert.ok(turnedBy.has(0), 'it goes on straight');
  assert.ok(Math.max(...[...turnedBy].map(Math.abs)) <= 4, `it turns ${Math.min(...turnedBy)}° to ${Math.max(...turnedBy)}°`);
});

/** The rosette on a hidden floor, with its strap and hanging tag. */
async function hangingParts() {
  const parts = await assemble(ROSETTE, HIDDEN, HANGING);
  const [strap, tag, pin, ribbon, top, inBox] = ['strap', 'hanging tag', 'pin', 'ribbon', 'top', 'drawer'].map((name) => parts.get(name)!); // every such present has them
  return { strap, tag, pin, ribbon, lid: top.boundingBox(), inBox };
}

/** `part` as seen from the right of the box: to the right is further back, and up is up. */
const fromTheRight = (part: Manifold) => part.rotate([0, 0, -90]).rotate([-90, 0, 0]).project();

/** The point a part balances on, whatever way up it is. */
function centreOfMass(part: Manifold): number[] {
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

/** How far out along the hook to look: past the tag, only the crosspiece that keeps the tag on is left. */
const PAST_THE_TAG = 53.2;

test('the hanging tag hangs from the hook on the right side, and its weight keeps it at 20 degrees', async () => {
  const { strap, tag, lid } = await hangingParts();
  const { min } = tag.boundingBox();
  assert.ok(min[0] > lid.max[0] && min[2] > 0, `beside the lid and above the table: from ${min}`);
  assert.ok(tag.intersect(strap).volume() < 0.01, 'its loop is around the hook');
  assert.ok(biggestOverlap(tag, strap, [0, 0, -1]) > 1, 'the hook holds it up');

  const hook = strap.trimByPlane([1, 0, 0], PAST_THE_TAG).boundingBox();
  const [, back, height] = centreOfMass(tag);
  const middle = (hook.min[1] + hook.max[1]) / 2;
  assert.ok(Math.abs(back - middle) < 0.1, `its weight is ${(back - middle).toFixed(2)} mm to the side of the hook, so it would swing`);
  assert.ok(height < hook.min[2] - 5, 'and well below it');

  const level: number[] = [];
  for (let degrees = -44; degrees <= 44; degrees++) {
    const turned = fromTheRight(tag).rotate(degrees);
    const bottom = turned.bounds().min[1];
    const edge = turned.toPolygons().flat().filter(([, up]) => up < bottom + 0.1).map(([along]) => along);
    if (Math.max(...edge) - Math.min(...edge) > 15) level.push(Math.abs(degrees));
  }
  assert.deepEqual(level, [20], 'turned back by its slant, and no other way, its bottom edge is level');
});

test('the strap hardly turns, and the hanging tag stays on its hook unless it is turned well to the side', async () => {
  const { strap, tag, pin, ribbon } = await hangingParts();
  const turnedBy = [...withPlay(strap, pin, ribbon)].map(({ degrees }) => degrees);
  assert.ok(turnedBy.includes(0), 'it goes on straight');
  assert.ok(Math.max(...turnedBy.map(Math.abs)) <= 3, `it turns ${Math.min(...turnedBy)}° to ${Math.max(...turnedBy)}°`);

  const crosspiece = fromTheRight(strap.trimByPlane([1, 0, 0], PAST_THE_TAG));
  const { min: [back], max: [front] } = tag.boundingBox();
  const neck = fromTheRight(strap.trimByPlane([1, 0, 0], back).trimByPlane([-1, 0, 0], -front));
  // A hole is an outline that goes round the other way.
  const holes = fromTheRight(tag).toPolygons().map((outline) => new M.CrossSection([[...outline].reverse()])).filter((hole) => hole.area() > 0);
  const loop = holes.find((hole) => neck.subtract(hole).area() < 0.01);
  assert.ok(loop, 'the hook goes through its loop');
  const { min: [left, low], max: [right, high] } = crosspiece.bounds();
  /** Whether the crosspiece goes through the loop anywhere, once the tag has turned this far on the hook. */
  const comesOff = (degrees: number): boolean => {
    const hole = loop.rotate(degrees);
    const { min, max } = hole.bounds();
    for (let x = min[0] - left; x <= max[0] - right; x += 0.1) {
      for (let y = min[1] - low; y <= max[1] - high; y += 0.1) {
        if (crosspiece.translate([x, y]).subtract(hole).area() < 0.01) return true;
      }
    }
    return false;
  };
  for (const way of [1, -1]) {
    const off = Array.from({ length: 116 }, (_, degrees) => degrees).filter((degrees) => comesOff(way * degrees));
    assert.ok(off.length > 0, 'it can be put on');
    assert.ok(off[0] >= 45, `it comes off once turned ${way * off[0]}°`);
  }
});

test('the drawer slides out past the hanging tag, and nothing covers the seed label', async () => {
  const { strap, tag, pin, ribbon, lid, inBox } = await hangingParts();
  for (let out = 0; out <= 100; out += 5) {
    for (const part of [strap, tag]) assert.equal(inBox.translate([0, -out, 0]).intersect(part).volume(), 0, `${out} mm out`);
  }
  // The label is on the part of the drawer that stays in front of the lid.
  for (const { degrees, moved } of withPlay(strap, pin, ribbon)) {
    assert.ok(moved.boundingBox().min[1] > lid.min[1], `turned ${degrees}°, the strap stays behind the lid's front`);
  }
  assert.ok(tag.boundingBox().min[1] > lid.min[1], "the tag stays behind the lid's front");
});

/** How many looks to take while the present goes from put together to all apart: each part's stretch starts and ends on one. */
const LOOKS = 60;
/** Holly's berry cap is on its leaves, so it is off before them. */
const COMES_OFF = ['drawer', 'cap', 'bow', 'disc', 'tag', 'strap', 'hanging tag', 'ribbon', 'pin', 'top'];
/** The hanging tag stays on its strap, so the two come off as one. */
const movesWith = (name: string): string => (name === 'hanging tag' ? 'strap' : name);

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
    if (parts.has('hanging tag')) assert.deepEqual(ways.get('hanging tag'), ways.get('strap'), 'the tag stays on its strap');

    const cameOff: string[] = [];
    for (let look = 1; look <= LOOKS; look++) {
      const apart = look / LOOKS;
      const onTheWay = names.filter((name) => at(name, apart) !== at(name, 0) && at(name, apart) !== at(name, 1));
      assert.ok(new Set(onTheWay.map(movesWith)).size <= 1, `${onTheWay.join(' and ')} move at once, ${apart} apart`);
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

test('the cash cover lies in the drawer under its ears, clear of the lid, and comes out with the drawer', async () => {
  const [without, listed] = [[], EXTRAS].map((extras) => presentParts(ROSETTE, HIDDEN, NO_TAG, extras));
  const coverPart = listed.find((part) => nameOf(part) === 'cover');
  assert.ok(coverPart);
  assert.deepEqual(listed.filter((part) => part !== coverPart), without, 'every other part stays as it is');
  assert.equal(coverPart.colour, 'box');
  assert.equal(presentName(70, ROSETTE, HIDDEN, NO_TAG, EXTRAS), `${presentName(70, ROSETTE, HIDDEN, NO_TAG)}, cash cover`);

  const parts = await assemble(ROSETTE, HIDDEN, NO_TAG, EXTRAS);
  const cover = parts.get('cover')!; // it is in the list above
  const inBox = parts.get('drawer')!; // every present has a drawer
  const others = [...parts].filter(([name]) => name !== 'cover');
  for (const [name, part] of others) assert.ok(cover.intersect(part).volume() < 1e-3, `it goes into the ${name}`);
  assert.ok(cover.translate([0, 0, 0.8]).intersect(parts.get('top')!).volume() < 1e-3, 'pushed up by 0.8 mm, it is still clear of the lid');
  assert.ok(cover.translate([0, 0, 0.3]).intersect(inBox).decompose().length === 4, 'and all four ears hold it down');

  for (let look = 0; look <= LOOKS; look++) {
    const apart = look / LOOKS;
    const drawerOff = listed.find((part) => part.file === null)!.off;
    assert.deepEqual(movedOff(coverPart.off, apart), movedOff(drawerOff, apart), `${apart} apart, it is still in the drawer`);
    const moved = moveOff(cover, coverPart.off, apart);
    for (const [name, part] of others) {
      const { off } = listed.find((of) => nameOf(of) === name)!; // the same parts as in the list
      assert.ok(moved.intersect(moveOff(part, off, apart)).volume() < 1e-3, `it goes through the ${name}, ${apart} apart`);
    }
  }
});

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
        ...(tag === NO_TAG ? { disc: 'ribbon' } : tag === UNDER_BOW ? { tag: 'white' } : { strap: 'ribbon', 'hanging tag': 'white' }),
        ...(BOW_COLOURS[bow.name] ?? { bow: 'ribbon' }),
      }, `${bow.name} bow, ${tag.name}`);
    }
  }
});
