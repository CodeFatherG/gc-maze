// Print Kit: the box parts, the three bases and the ten bow options. Only the drawer changes between mazes;
// these never do (BR-14, BR-23, BR-27).
/** A box part, the same for every maze. */
export interface FixedPart {
  readonly file: string;
  readonly name: string;
  readonly colour: 'green' | 'red';
  /** What it is and how it lies on the bed. */
  readonly what: string;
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
}

interface BowSpec {
  colour?: string;
  files: ReadonlyArray<{ file: string; colour?: string; what?: string }>;
  best?: string;
}

export const PARTS_DIR = 'fixed_parts/';
export const DEFAULT_BOW = 'A';
export const DEFAULT_BASE: BaseId = 'hidden';

function part(file: string, name: string, colour: FixedPart['colour'], what: string): FixedPart {
  return Object.freeze({ file, name, colour, what });
}

/** `shows` in the middle of a sentence. */
const then = (shows: string): string => shows.charAt(0).toLowerCase() + shows.slice(1);

function base(id: BaseId, name: string, shows: string, file: string): Base {
  return Object.freeze({
    id,
    name,
    shows,
    picture: `${PARTS_DIR}thumbs/base-${id}.png`,
    part: part(file, 'Box base', 'green', `Green. The drawer slides into it. ${name}: ${then(shows)} Prints upright, pegs up.`),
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

const BOX_TOP = part('1_Box_top.stl', 'Box top', 'green', 'Green. Presses onto the base. Prints with its open side on the bed.');
const RIBBON = part('4_Ribbon_print_upside_down.stl', 'Ribbon', 'red',
  'Red. One piece that runs over the top and down all four sides. Prints upside down: the cross on the bed, legs up.');
const TWIST_PIN = part('5_Twist_pin_print_lying_flat.stl', 'Twist pin', 'green',
  'Green, or any colour, as the bow hides it. Locks into the top and holds the ribbon and bow. ' +
    'Prints lying on a flat side; it is small, so a spare is handy.');

/**
 * The box parts to print, with the chosen base and no other. One of each makes the box. Every part pushes together, so
 * nothing is glued.
 */
export const boxParts = (chosen: Base): readonly FixedPart[] => [BOX_TOP, chosen.part, RIBBON, TWIST_PIN];

function bow(letter: string, name: string, { colour = 'red', files, best = '' }: BowSpec): Bow {
  return Object.freeze({
    letter,
    name,
    label: `${letter} ${name}${best ? ` (${best})` : ''}`,
    colour,
    thumbnail: `${PARTS_DIR}thumbs/bow-${letter.toLowerCase()}.png`,
    files: Object.freeze(files.map((f) => Object.freeze({ colour, what: `${letter} ${name} bow`, ...f }))),
  });
}

export const BOWS: readonly Bow[] = Object.freeze([
  bow('A', 'rosette', { files: [{ file: '6_Bow_A_rosette.stl' }] }),
  bow('B', 'classic', { files: [{ file: '6_Bow_B_classic.stl' }] }),
  bow('C', 'pom-pom', { files: [{ file: '6_Bow_C_pompom.stl' }] }),
  bow('D', 'flat', { files: [{ file: '6_Bow_D_flat.stl' }] }),
  bow('E', 'curling ribbon', { files: [{ file: '6_Bow_E_curling_ribbon.stl' }] }),
  bow('F', 'star', { files: [{ file: '6_Bow_F_star.stl' }] }),
  bow('G', 'big floppy', { files: [{ file: '6_Bow_G_big_floppy.stl' }] }),
  bow('H', 'twisted loops', { files: [{ file: '6_Bow_H_twisted_loops.stl' }] }),
  bow('I', 'snowflake', { colour: 'white', best: 'best in white', files: [{ file: '6_Bow_I_snowflake.stl' }] }),
  bow('J', 'holly', {
    colour: 'green leaves and a red berry cap',
    files: [
      { file: '6_Bow_J_holly_leaves.stl', colour: 'green', what: 'Holly leaves' },
      { file: '6_Bow_J_holly_berry_cap.stl', colour: 'red', what: 'Holly berry cap' },
    ],
  }),
]);

/** 'A'..'J' → the bow, or undefined. */
export function bowByLetter(letter: string): Bow | undefined {
  return BOWS.find((b) => b.letter === letter);
}
