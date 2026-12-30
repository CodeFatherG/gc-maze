// Print Kit: the box parts, the three bases for each kind of drawer, the ten bow options, the gift tags and the extras. Only the
// drawer changes between mazes of a kind; these never do (BR-14, BR-23, BR-27, BR-39, BR-40).
import { BOX_EARS, DRAWER_EARS, type EarCentre } from './brim-ears.ts';
import { named, type PresentColours, type PrintColour } from './colours.ts';
import type { EngravableTag } from './tag-name.ts';

/**
 * What a part is printed in: one of the present's two colours, or always this one, for a bow that only looks right in its own and
 * for the gift tag, which a pen must show up on.
 */
export type PartColour = keyof PresentColours | 'white' | 'green' | 'red';

/** The colour a part takes in a present of these colours. */
export const colourOf = (part: PartColour, colours: PresentColours): PrintColour =>
  (part === 'box' || part === 'ribbon' ? colours[part] : named(part));

export const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
/** The words as they go in the middle of a sentence. */
export const inSentence = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);

/**
 * Where a part goes in the finished box. Its file lies as it prints, so tip it about its own x axis (degrees), turn it about
 * its upright one (degrees anticlockwise from above), then move it, into the box's frame: in mm, x to the right, y into the box
 * from its front, z up, from the middle of the front's bottom edge.
 */
export interface Place {
  readonly tipped: -90 | 0 | 180;
  readonly turned: 0 | 90;
  readonly at: readonly [x: number, y: number, z: number];
}

/**
 * How a part comes off the finished box. Parts come off one at a time, the last one on first, so each has a stretch of the
 * whole taking apart to itself: from 0, put together, to 1, all apart. The hanging tag shares its strap's, as it stays on the hook.
 */
export interface WayOff {
  /** Its stretch. Maker Session's apartName says the part's name for the same stretch: change them together. */
  readonly during: readonly [from: number, to: number];
  /** How far it goes, in mm in the box's frame. */
  readonly by: readonly [x: number, y: number, z: number];
  /** Degrees to turn before it can move: anticlockwise from above, about the upright line through the middle of the box. */
  readonly turned: 0 | 90;
}

/** A box part, the same for every maze of a kind. Only a gift tag with a name isn't one of the site's own files. */
export interface FixedPart {
  readonly file: string;
  /** Where its file comes from: the site serves it, it is a tag still to be engraved, or these are its bytes. */
  readonly made: 'served' | 'not yet' | Uint8Array<ArrayBuffer>;
  readonly name: string;
  readonly colour: PartColour;
  /** Said straight after the colour, such as when another would do too. */
  readonly colourNote: string;
  /** What it is and how it lies on the bed. */
  readonly what: string;
  /** Its brim ears in the print project; most parts have none. */
  readonly ears: readonly EarCentre[];
  readonly place: Place;
  /** Null for the base, which stays. */
  readonly off: WayOff | null;
}

export type BaseId = 'hidden' | 'window' | 'open';

/**
 * Which drawers a base takes. The pin in its floor fits only the grooves of its own kind, so sparse and dense drawers and
 * bases can't be mixed.
 */
export type BoxKind = 'sparse' | 'dense';

/** A base for the box. Those of one kind differ only in the window in the floor, and every base fits the same box top. */
export interface Base {
  readonly id: BaseId;
  readonly boxKind: BoxKind;
  readonly name: string;
  /** How much of the maze the solver sees from below. */
  readonly shows: string;
  readonly picture: string;
  readonly part: FixedPart;
}

/** One file to print for a bow, in its colour. */
export interface BowFile {
  readonly file: string;
  readonly colour: PartColour;
  readonly what: string;
  readonly place: Place;
  readonly off: WayOff;
}

export type TagId = 'none' | EngravableTag;

/**
 * What goes between the ribbon and the bow: a gift tag, the strap one hangs from, or without a tag a plain disc, as something must
 * fill the room there.
 */
export interface Tag {
  readonly id: TagId;
  readonly name: string;
  readonly detail: string;
  readonly picture: string;
  /** Whether the Maker asked for a name on it. */
  readonly engraved: boolean;
  /** In the order they go on. */
  readonly parts: readonly FixedPart[];
}

export type ExtraId = 'cash-cover';

/** An optional part. The Maker picks each on its own. */
export interface Extra {
  readonly id: ExtraId;
  readonly part: FixedPart;
}

export interface Bow {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  /** Its colours in words when it keeps its own, or null when it takes the ribbon's. */
  readonly ownColour: string | null;
  readonly thumbnail: string;
  readonly files: readonly BowFile[];
}

interface BowSpec {
  ownColour?: string;
  files: ReadonlyArray<{
    file: string;
    colour?: PartColour;
    what?: string;
    /** The middle of the hole for the twist pin, in the file; bows are not all drawn around it. The file's origin if not given. */
    pinHole?: readonly [x: number, y: number];
    /** Its height in the finished box; on the disc, tag or strap if not given. */
    height?: number;
    /** How it comes off; straight up in the bow's stretch if not given. */
    off?: WayOff;
  }>;
  best?: string;
}

export const PARTS_DIR = 'fixed_parts/';
export const DEFAULT_BOW = 'rosette';
export const DEFAULT_BASE: BaseId = 'hidden';
export const DEFAULT_TAG: TagId = 'none';

function place(tipped: Place['tipped'], ...at: [x: number, y: number, z: number]): Place {
  return Object.freeze({ tipped, turned: 0, at: Object.freeze(at) });
}

/** The way off for a part that goes straight up. */
const up = (from: number, to: number, mm: number, turned: WayOff['turned'] = 0): WayOff =>
  Object.freeze({ during: Object.freeze([from, to] as const), by: Object.freeze([0, 0, mm] as const), turned });

/** The way off for the drawer and what lies in it: straight out, right through the base's pin. A real one has to follow its maze. */
export const DRAWER_OFF: WayOff = Object.freeze({ during: Object.freeze([0, 1 / 6] as const), by: Object.freeze([0, -100, 0] as const), turned: 0 });

/** How much of its stretch a part that turns spends turning. */
const TURNING = 1 / 3;

/** How far a part has turned (degrees) and moved (mm) when the present is `apart`: 0 is put together, 1 all apart. */
export function movedOff(off: WayOff | null, apart: number): { turned: number; by: readonly [x: number, y: number, z: number] } {
  if (!off) return { turned: 0, by: [0, 0, 0] };
  const { during: [from, to], by: [x, y, z], turned } = off;
  const done = Math.min(1, Math.max(0, (apart - from) / (to - from)));
  const turning = turned ? TURNING : 0;
  const gone = Math.max(0, (done - turning) / (1 - turning));
  return { turned: turned && turned * Math.min(1, done / turning), by: [x * gone, y * gone, z * gone] };
}

// Measured from the files: each part rests on the one below without going into it (test/assembled-present.test.ts).
/** The middle of the box, front to back, where the pin stands. */
const PIN_Y = 50;
/** The top of the ribbon's cross, which the disc, tag or strap lies on. */
const RIBBON_TOP = 37;
/** The top of the disc, tag or strap, which every bow sits on. The twist pin leaves room for exactly this much under a bow. */
const UNDER_BOW_TOP = RIBBON_TOP + 1.2;

function part(
  file: string, name: string, colour: PartColour, what: string, where: Place, off: WayOff | null, colourNote = '', ears: readonly EarCentre[] = [],
): FixedPart {
  return Object.freeze({ file, made: 'served', name, colour, colourNote, what, ears, place: where, off });
}

/** The drawer as a part to print. Its file is made for each maze, so it isn't one of the box parts. */
export const DRAWER = Object.freeze({ name: 'Card drawer', colour: 'box', ears: DRAWER_EARS } as const);

/** A part in a line or two: its colour, what it is and how it lies on the bed. */
export const partNote = ({ colour, colourNote, what }: FixedPart, colours: PresentColours): string =>
  `${capital(colourOf(colour, colours).name)}${colourNote}. ${what}`;

function base(boxKind: BoxKind, id: BaseId, name: string, shows: string, file: string): Base {
  const [picture, fileName] = boxKind === 'dense' ? [`base-${id}-dense`, `${file}_dense`] : [`base-${id}`, file];
  return Object.freeze({
    id,
    boxKind,
    name,
    shows,
    picture: `${PARTS_DIR}thumbs/${picture}.png`,
    part: part(`${fileName}.stl`, 'Box base', 'box',
      `For ${boxKind} drawers only. The drawer slides into it. ${name}: ${inSentence(shows)} Prints upright, pegs up.`,
      place(0, -48.5, 0, 0), null, '', BOX_EARS),
  });
}

/** From the hardest to solve to the easiest. */
const bases = (boxKind: BoxKind): readonly Base[] => Object.freeze([
  base(boxKind, 'hidden', 'Hidden floor', 'Shows none of the maze.', '2_Box_base'),
  base(boxKind, 'window', 'Small window', 'Shows the pin and about a quarter of the maze.', '2_Box_base_cutout_peek'),
  base(boxKind, 'open', 'Open floor', 'Shows the whole maze.', '2_Box_base_cutout_open'),
]);
const BASES: Readonly<Record<BoxKind, readonly Base[]>> = { sparse: bases('sparse'), dense: bases('dense') };

/** The bases that take one kind of drawer. */
export const basesFor = (boxKind: BoxKind): readonly Base[] => BASES[boxKind];

/** 'hidden', 'window' or 'open' → the base for that kind of drawer, or undefined. */
export function baseById(id: string, boxKind: BoxKind = 'sparse'): Base | undefined {
  return BASES[boxKind].find((b) => b.id === id);
}

const BOX_TOP = part('1_Box_top.stl', 'Box top', 'box', 'Presses onto the base. Prints with its open side on the bed.',
  place(0, -49.5, -1, 7.8), up(5 / 6, 1, 14), '', BOX_EARS);
const RIBBON = part('4_Ribbon_print_upside_down.stl', 'Ribbon', 'ribbon',
  'One piece that runs over the top and down all four sides. Prints upside down: the cross on the bed, legs up.', place(180, 0, PIN_Y, RIBBON_TOP),
  up(3 / 6, 4 / 6, 52));
const TWIST_PIN = part('5_Twist_pin_print_lying_flat.stl', 'Twist pin', 'box',
  'Locks into the top and holds the ribbon and bow. ' +
    'Prints lying on a flat side; it is small, so a spare is handy.', place(-90, -3.6, PIN_Y - 2, 43.4), up(4 / 6, 5 / 6, 28, 90),
  ', or any colour, as the bow hides it');
/** What a tag's words say while it has no name, and once it has one. */
const [BLANK, NAMED] = ['Blank, to write a name on with a pen.', 'With the name engraved.'];
/** The disc and the tags come off in the same way. */
const UNDER_BOW_OFF = up(2 / 6, 3 / 6, 60);
const DISC = part('5_Disc_print_flat.stl', 'Disc', 'ribbon',
  'Goes over the twist pin, between the ribbon and the bow, so the bow sits firmly. Prints flat.',
  place(0, -8, PIN_Y - 8, RIBBON_TOP), UNDER_BOW_OFF);
const GIFT_TAG = part('5_Gift_tag_print_face_down.stl', 'Gift tag', 'white',
  `${BLANK} ` + 'Goes over the twist pin, between the ribbon and the bow, in place of the disc. Prints face down.',
  place(180, -8, PIN_Y + 8, UNDER_BOW_TOP), UNDER_BOW_OFF);

const TAG_STRAP = part('5_Tag_strap_print_lugs_up.stl', 'Tag strap', 'ribbon',
  'Goes over the twist pin, between the ribbon and the bow, in place of the disc. The gift tag hangs from its hook. Prints flat, lugs up.',
  place(180, 0, PIN_Y, UNDER_BOW_TOP), UNDER_BOW_OFF);
/** The side of the hanging tag that the name goes on. Its back is just clear of the lid. */
const HANGING_X = 51.4;
const HANGING_TAG = part('5_Hanging_tag_print_face_down.stl', 'Hanging tag', 'white',
  `${BLANK} Hangs from the hook on the strap. Prints face down.`,
  Object.freeze({ ...place(-90, HANGING_X, PIN_Y, UNDER_BOW_TOP), turned: 90 }), UNDER_BOW_OFF);

const tag = (id: TagId, name: string, detail: string, ...parts: FixedPart[]): Tag =>
  Object.freeze({ id, name, detail, picture: `${PARTS_DIR}thumbs/tag-${id}.png`, engraved: false, parts: Object.freeze(parts) });

export const TAGS: readonly Tag[] = Object.freeze([
  tag('none', 'No tag', 'A plain disc goes under the bow instead.', DISC),
  tag('under-bow', 'Tag under the bow', 'White, with a name engraved or left blank to write on.', GIFT_TAG),
  tag('hanging', 'Hanging tag', 'White, with a name engraved or left blank to write on. It hangs down the right side of the box from a strap in the ribbon colour.', TAG_STRAP, HANGING_TAG),
]);

/** 'none', 'under-bow' or 'hanging' → the choice of tag, or undefined. */
export function tagById(id: string): Tag | undefined {
  return TAGS.find((t) => t.id === id);
}

/** This gift tag with a name on it: made, with the bytes of its file, or still to be. Its file has a name of its own, which never says whose it is. */
export function withName(blank: Tag, made: 'not yet' | Uint8Array<ArrayBuffer>): Tag {
  if (blank.id === 'none') throw new Error('there is no tag to put a name on');
  const [last] = blank.parts.slice(-1); // the tag comes after its strap
  const named = Object.freeze({
    ...last, made, file: last.file.replace('_print_', '_engraved_print_'), what: last.what.replace(BLANK, NAMED),
  });
  return Object.freeze({ ...blank, engraved: true, parts: Object.freeze([...blank.parts.slice(0, -1), named]) });
}

/**
 * The box parts to print, with the chosen base and no other, and the chosen tag's parts or the disc. One of each makes the box. Every part
 * pushes together, so nothing is glued.
 */
export const boxParts = (chosen: Base, { parts }: Tag): readonly FixedPart[] =>
  [BOX_TOP, chosen.part, RIBBON, TWIST_PIN, ...parts];

/** The size of a gift card, but stiff, so the ears that hold a card hold it, with one folded banknote under it. */
export const CASH_COVER: Extra = Object.freeze({
  id: 'cash-cover',
  part: part('3_Cash_cover_print_flat.stl', 'Cash cover', 'box', 'Holds one folded banknote in the drawer, in place of a gift card. Prints flat, logo up.',
    // In the middle of the drawer's pocket, 0.33 mm above its floor, where a folded note lifts it.
    place(0, -26.99, 6.45, 5.93), DRAWER_OFF),
});

export const EXTRAS: readonly Extra[] = Object.freeze([CASH_COVER]);

const BOW_OFF = up(1 / 6, 2 / 6, 68);

function bow(id: string, name: string, { ownColour, files, best = '' }: BowSpec): Bow {
  return Object.freeze({
    id,
    name,
    label: `${name}${best ? ` (${best})` : ''}`,
    ownColour: ownColour ?? null,
    thumbnail: `${PARTS_DIR}thumbs/bow-${id}.png`,
    files: Object.freeze(files.map(({ file, colour: own = 'ribbon', what = `${name} bow`, pinHole: [x, y] = [0, 0], height = UNDER_BOW_TOP, off = BOW_OFF }) =>
      Object.freeze({ file, colour: own, what, place: place(0, 0 - x, PIN_Y - y, height), off }))),
  });
}

export const BOWS: readonly Bow[] = Object.freeze([
  bow('rosette', 'Rosette', { files: [{ file: '6_Bow_rosette.stl' }] }),
  bow('classic', 'Classic', { files: [{ file: '6_Bow_classic.stl', pinHole: [0, 1] }] }),
  bow('pompom', 'Pom-pom', { files: [{ file: '6_Bow_pompom.stl' }] }),
  bow('flat', 'Flat', { files: [{ file: '6_Bow_flat.stl', pinHole: [0, 4] }] }),
  bow('curling-ribbon', 'Curling ribbon', { files: [{ file: '6_Bow_curling_ribbon.stl', pinHole: [0.31, -0.05] }] }),
  bow('star', 'Star', { files: [{ file: '6_Bow_star.stl' }] }),
  bow('big-floppy', 'Big floppy', { files: [{ file: '6_Bow_big_floppy.stl', pinHole: [-0.02, 0] }] }),
  bow('twisted-loops', 'Twisted loops', { files: [{ file: '6_Bow_twisted_loops.stl', pinHole: [0.72, 0.03] }] }),
  bow('snowflake', 'Snowflake', { ownColour: 'white', best: 'best in white', files: [{ file: '6_Bow_snowflake.stl', colour: 'white' }] }),
  bow('holly', 'Holly', {
    ownColour: 'green leaves and a red berry cap',
    files: [
      { file: '6_Bow_holly_leaves.stl', colour: 'green', what: 'Holly leaves', off: up(1.5 / 6, 2 / 6, 68) },
      { file: '6_Bow_holly_berry_cap.stl', colour: 'red', what: 'Holly berry cap', height: UNDER_BOW_TOP + 4.5, off: up(1 / 6, 1.5 / 6, 80) },
    ],
  }),
]);

/** A bow's colours in words, in a present of these colours. */
export const bowColour = (of: Bow, colours: PresentColours): string => of.ownColour ?? colours.ribbon.name;

/** 'rosette', 'classic' and so on → the bow, or undefined. */
export function bowById(id: string): Bow | undefined {
  return BOWS.find((b) => b.id === id);
}
