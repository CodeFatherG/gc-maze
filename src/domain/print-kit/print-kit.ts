// Print Kit: the box parts and the ten bow options. Only the drawer changes between mazes; these never do (BR-14, BR-23).
/** A box part, the same for every maze. */
export interface FixedPart {
  readonly file: string;
  readonly name: string;
  readonly colour: 'green' | 'red';
  /** What it is and how it lies on the bed. */
  readonly what: string;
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

function part(file: string, name: string, colour: FixedPart['colour'], what: string): FixedPart {
  return Object.freeze({ file, name, colour, what });
}

/** One of each makes the box. Every part pushes together, so nothing is glued. */
export const FIXED_PARTS: readonly FixedPart[] = Object.freeze([
  part('1_Box_top.stl', 'Box top', 'green', 'Green. Presses onto the base. Prints with its open side on the bed.'),
  part('2_Box_base.stl', 'Box base', 'green', 'Green. The drawer slides into it. Prints upright, pegs up.'),
  part('4_Ribbon_print_upside_down.stl', 'Ribbon', 'red',
    'Red. One piece that runs over the top and down all four sides. Prints upside down: the cross on the bed, legs up.'),
  part('5_Twist_pin_print_lying_flat.stl', 'Twist pin', 'green',
    'Green, or any colour, as the bow hides it. Locks into the top and holds the ribbon and bow. ' +
      'Prints lying on a flat side; it is small, so a spare is handy.'),
]);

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
