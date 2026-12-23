// Print Kit: the box parts, the three bases and the ten bow options. Only the drawer changes between mazes;
// these never do (BR-14, BR-23, BR-27).
/** A box part, the same for every maze. */
export interface FixedPart {
  readonly file: string;
  readonly name: string;
  readonly colour: 'green' | 'red';
  readonly what: string;
  /** How many of it the box needs; the file is supplied once. */
  readonly copies: number;
}

export type BaseId = 'hidden' | 'window' | 'open';

/** A base for the box. They differ only in the window in the floor, so any of them fits the same box. */
export interface Base {
  readonly id: BaseId;
  readonly name: string;
  /** How much of the maze the solver sees from below. */
  readonly shows: string;
  readonly picture: string;
  readonly part: FixedPart;
}

/** One file to print for a bow, in its colour. */
export interface BowFile {
  readonly file: string;
  readonly colour: string;
  readonly what: string;
}

export interface Bow {
  readonly letter: string;
  readonly name: string;
  readonly label: string;
  readonly colour: string;
  readonly thumbnail: string;
  readonly files: readonly BowFile[];
  readonly notes: readonly string[];
}

interface BowSpec {
  colour?: string;
  files: ReadonlyArray<{ file: string; colour?: string; what?: string }>;
  notes?: readonly string[];
  best?: string;
}

export const PARTS_DIR = 'fixed_parts/';
export const DEFAULT_BOW = 'A';
export const DEFAULT_BASE: BaseId = 'hidden';

function part(file: string, name: string, colour: FixedPart['colour'], what: string, copies = 1): FixedPart {
  return Object.freeze({ file, name, colour, what, copies });
}

function base(id: BaseId, name: string, shows: string, file: string): Base {
  return Object.freeze({
    id,
    name,
    shows,
    picture: `${PARTS_DIR}thumbs/base-${id}.png`,
    part: part(file, 'Box base', 'green', `Green. The drawer slides into it. ${name}: ${shows.charAt(0).toLowerCase()}${shows.slice(1)}`),
  });
}

/** From the hardest to solve to the easiest. */
export const BASES: readonly Base[] = Object.freeze([
  base('hidden', 'Hidden floor', 'Shows none of the maze.', '2_Box_base.stl'),
  base('window', 'Small window', 'Shows the pin and about a quarter of the maze.', '2_Box_base_cutout_peek.stl'),
  base('open', 'Open floor', 'Shows the whole maze.', '2_Box_base_cutout_open.stl'),
]);

/** 'hidden', 'window' or 'open' → the base, or undefined. */
export function baseById(id: string): Base | undefined {
  return BASES.find((b) => b.id === id);
}

const BOX_TOP = part('1_Box_top_glue_on.stl', 'Box top', 'green', 'Green. Glues onto the base; print with 10–15% infill.');
const RIBBONS: readonly FixedPart[] = Object.freeze([
  part('4_Ribbon_top_cross.stl', 'Ribbon cross', 'red', 'Red. Glues into the groove on the top.'),
  part('5_Ribbon_side_x3.stl', 'Side ribbon', 'red', 'Red. They cross the joint between top and base.', 3),
  part('6_Ribbon_front_short.stl', 'Short front ribbon', 'red', 'Red. Sits above the drawer slot.'),
]);

/** Every box part to print, with the chosen base and no other. */
export const boxParts = (chosen: Base): readonly FixedPart[] => [BOX_TOP, chosen.part, ...RIBBONS];

/** What the Maker reads about a part: its note, then how many to print when it is more than one. */
export const partNote = ({ what, copies }: FixedPart): string => (copies > 1 ? `${what} Print ${copies} copies.` : what);

const BRIM = 'Print with a 5 mm brim.';
/** Said for every bow that needs no brim, so a Maker printing from the notes alone knows. */
export const NO_BRIM = 'No brim needed.';
const DELICATE = 'The most delicate bow to print.';

function bow(letter: string, name: string, { colour = 'red', files, notes = [], best = '' }: BowSpec): Bow {
  return Object.freeze({
    letter,
    name,
    label: `${letter} ${name}${best ? ` (${best})` : ''}`,
    colour,
    thumbnail: `${PARTS_DIR}thumbs/bow-${letter.toLowerCase()}.png`,
    files: Object.freeze(files.map((f) => Object.freeze({ colour, what: `${letter} ${name} bow`, ...f }))),
    notes: Object.freeze([...notes]),
  });
}

export const BOWS: readonly Bow[] = Object.freeze([
  bow('A', 'rosette', { files: [{ file: '7_Bow_A_rosette.stl' }] }),
  bow('B', 'classic', { files: [{ file: '7_Bow_B_classic.stl' }], notes: [BRIM] }),
  bow('C', 'pom-pom', { files: [{ file: '7_Bow_C_pompom.stl' }] }),
  bow('D', 'flat', { files: [{ file: '7_Bow_D_flat.stl' }] }),
  bow('E', 'curling ribbon', { files: [{ file: '7_Bow_E_curling_ribbon.stl' }] }),
  bow('F', 'star', { files: [{ file: '7_Bow_F_star.stl' }] }),
  bow('G', 'big floppy', { files: [{ file: '7_Bow_G_big_floppy.stl' }] }),
  bow('H', 'twisted loops', { files: [{ file: '7_Bow_H_twisted_loops.stl' }], notes: [BRIM, DELICATE] }),
  bow('I', 'snowflake', { colour: 'white', best: 'best in white', files: [{ file: '7_Bow_I_snowflake.stl' }] }),
  bow('J', 'holly', {
    colour: 'green leaves and red berries',
    files: [
      { file: '7_Bow_J_holly_leaves_green.stl', colour: 'green', what: 'Holly leaves' },
      { file: '7_Bow_J_holly_berries_red.stl', colour: 'red', what: 'Holly berries' },
    ],
  }),
]);

export const needsBrim = (bow: Bow): boolean => bow.notes.includes(BRIM);

/** 'A'..'J' → the bow, or undefined. */
export function bowByLetter(letter: string): Bow | undefined {
  return BOWS.find((b) => b.letter === letter);
}
