// Print Kit: the ten bow options. Only the drawer changes between mazes; these never do (BR-14, BR-23).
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

const BRIM = 'Print with a 5 mm brim.';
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

/** 'A'..'J' → the bow, or undefined. */
export function bowByLetter(letter: string): Bow | undefined {
  return BOWS.find((b) => b.letter === letter);
}
