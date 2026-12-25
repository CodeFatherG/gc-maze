// Maker Session: reads what the Maker typed and says what happened in plain language.
import {
  DEFAULT_KIND, DIFFICULTIES, MAX_SEED, noSeedFits, rangeOf, type Difficulty, type MazeKind, type Meaning, type NoSeedFits, type Preset,
} from '../maze-design/index.ts';
import type { RunOutcome } from './views.ts';

/** What the page says about an outcome: a warning, or null when there is nothing to warn about. */
export interface OutcomeMessage {
  alert: string | null;
}

/** How serious an outcome's message is. */
export type OutcomeTone = 'problem' | 'notice' | null;

export const INVALID_SEED_MESSAGE = `Seed must be a whole number from 0 to ${MAX_SEED}.`;
export const NOTHING_CHOSEN = 'Choose a difficulty or enter a seed.';
export const SEED_NOTE = "To make this maze again, save this page's link, or note your seed and whether it is sparse or dense.";
export const LINK_COPIED = 'Link copied.';
export const LINK_NOT_COPIED = "Your browser didn't let us copy the link. Here it is to copy yourself:";
export const movesTooFew = (mazeKind: MazeKind): string => `Moves can't be below ${DIFFICULTIES[mazeKind].fewest}.`;
export const movesNotWhole = (mazeKind: MazeKind): string => `Moves must be a whole number, ${DIFFICULTIES[mazeKind].fewest} or more.`;

/** What the Maker calls each kind of maze. */
export const MAZE_KIND_NAMES: Readonly<Record<MazeKind, string>> = { sparse: 'Sparse', dense: 'Dense' };
/** Step 3: which parts belong together. */
export const NO_MIXING = "Sparse and dense drawers and bases can't be mixed.";
/** A seed in the names of pictures: '70', or '70 (dense)', as the same seed makes one maze of each kind. */
export const seedInWords = (seed: number, mazeKind: MazeKind): string => `${seed}${mazeKind === 'dense' ? ' (dense)' : ''}`;

/** Text typed by the Maker → integer 0..65535, or null. Digits only (leading zeros ok). */
export function parseSeed(text: string): number | null {
  if (typeof text !== 'string') return null;
  const t = text.trim();
  if (!/^[0-9]+$/.test(t)) return null;
  // Leading zeros are allowed in any number; compare the significant digits so a long but
  // zero-padded seed is accepted and a huge number never loses precision.
  const digits = t.replace(/^0+(?=\d)/, '');
  if (digits.length > String(MAX_SEED).length) return null;
  const n = Number(digits);
  return n <= MAX_SEED ? n : null;
}

/**
 * A number of moves as typed → a whole number (negative allowed, so it can be refused as too few), or null. There is no
 * ceiling: a number too long to hold exactly is still a whole number, far beyond what any maze reaches.
 */
function parseCount(text: string): number | null {
  const t = text.trim();
  if (!/^-?[0-9]+$/.test(t)) return null;
  const n = Number(t);
  if (Number.isFinite(n)) return n;
  return t.startsWith('-') ? -Number.MAX_VALUE : Number.MAX_VALUE;
}

/** What the Maker typed for the moves → the number, or the reason it is refused. */
export interface MovesCheck {
  moves: number | null;
  error: string | null;
}

/** Check the typed moves against the fewest any maze of that kind has. There is no upper limit. */
export function checkMoves(text: string, mazeKind: MazeKind = DEFAULT_KIND): MovesCheck {
  const moves = parseCount(text);
  if (moves === null) return { moves: null, error: movesNotWhole(mazeKind) };
  return moves < DIFFICULTIES[mazeKind].fewest ? { moves: null, error: movesTooFew(mazeKind) } : { moves, error: null };
}

/** The preset with this number of moves, or null (Custom, or not a number). */
export function presetOf(text: string, mazeKind: MazeKind = DEFAULT_KIND): Preset | null {
  const moves = parseCount(text);
  const { presets } = DIFFICULTIES[mazeKind];
  return (Object.keys(presets) as Preset[]).find((name) => presets[name] === moves) ?? null;
}

const noFitText = ({ difficulty: { moves, meaning }, suggestion }: NoSeedFits): string =>
  `No maze has ${meaning === 'close' ? 'close to' : 'at least'} ${moves} moves. Try ${suggestion} moves.`;

/** What the typed moves will give, or what to ask for instead; empty when they are refused under their field. */
export function rangeText(text: string, meaning: Meaning, mazeKind: MazeKind = DEFAULT_KIND): string {
  const { moves } = checkMoves(text, mazeKind);
  if (moves === null) return '';
  const difficulty: Difficulty = { moves, meaning };
  const none = noSeedFits(difficulty, mazeKind);
  if (none) return noFitText(none);
  const { fewest, most } = rangeOf(difficulty, mazeKind)!; // some maze fits (checked above)
  return `You'll get ${fewest === most ? most : `${fewest} to ${most}`} moves.`;
}

// Step 4: why there is nothing to download yet, and how the full download is going.
export const NO_MAZE_YET = 'Make a maze in step 1 first. Once its drawer passes every fit test, you can download everything here.';
export const MAZE_IN_PROGRESS = 'Your maze is being made. You can download everything once its drawer passes every fit test.';
export const NO_DRAWER = "Your last try didn't give a drawer to download. Step 2 says why.";
export const GETTING_FILES = 'Getting your files together…';
export const PARTS_NOT_LOADED =
  "Some of the box or bow files didn't load, so nothing was downloaded. Check your connection and try again.";

// Step 2: the 3D view of the drawer.
export const VIEW_WAITING = 'Your drawer shows here in 3D once it passes its fit tests.';
export const VIEW_LOADING = 'Loading the 3D view…';
export const VIEW_MIRRORED = "This is the drawer's underside, where the maze is, so it looks like a mirror image of the map.";
export const VIEW_NOT_SUPPORTED = "Your browser can't show the drawer in 3D. Everything else works as usual.";
export const VIEW_NOT_LOADED =
  "The 3D view didn't load. Check your connection and try again. If it still doesn't load, reload the page.";

// Step 4: the 3D view of the whole present.
export const PRESENT_LOADING = 'Putting your present together in 3D…';
export const PRESENT_NOT_SUPPORTED = "Your browser can't show your present in 3D. The download works as usual.";
export const PRESENT_NOT_LOADED =
  "Your present couldn't be shown in 3D. Check your connection and try again. If it still doesn't work, reload the page.";

/** Downloaded files are named after the kind of maze and the seed actually used (BR-18). The drawer and the sheet are named by the
 * contexts that make them; Maker Session names what it puts together. */
export const bundleFileName = (seed: number, mazeKind: MazeKind): string => `Gift_Card_Slide_and_Seek_${mazeKind}_seed${seed}.zip`;
/** The same for every seed: the notes depend only on the base and the bow. */
export const PRINT_NOTES_FILE = 'Print_notes.txt';

/** The fit tests a released drawer passed, in the Maker's words. */
export const fitSummary = (wallsBlocked: number): string =>
  `Route clear · Exit clear · All ${wallsBlocked} walls block · No sideways escape · Can't lift or over-push · First pull clear`;

/** A maze outcome → { alert } for the page. */
export function describeOutcome(outcome: RunOutcome): OutcomeMessage {
  switch (outcome.kind) {
    case 'accepted':
      return {
        alert:
          outcome.drawer && !outcome.drawer.released
            ? `Seed ${outcome.seedUsed}'s drawer failed the fit test '${outcome.drawer.failedTest}', so it can't be downloaded. Please try another seed.`
            : null,
      };
    case 'no-seed-fits':
      return { alert: noFitText(outcome) };
    case 'invalid-difficulty':
      return { alert: movesTooFew(outcome.mazeKind) };
    case 'invalid-seed':
      return { alert: INVALID_SEED_MESSAGE };
    default:
      return { alert: 'Something went wrong while building the maze. Please try again.' };
  }
}

/** How serious an outcome's message is: a request that can't run is a notice; no seed or a failed run is a problem. */
export function outcomeTone(outcome: RunOutcome): OutcomeTone {
  switch (outcome.kind) {
    case 'accepted':
      // A maze that passed has nothing to warn about, unless its drawer then failed a fit test.
      return outcome.drawer && !outcome.drawer.released ? 'problem' : null;
    case 'invalid-difficulty':
    case 'invalid-seed':
      return 'notice';
    default:
      return 'problem';
  }
}
