// Maker Session: reads what the Maker typed and says what happened in plain language.
import {
  EASY, MAX_SEED, noSeedFits, PRESETS, rangeOf, type Difficulty, type Meaning, type NoSeedFits, type Preset, type Size,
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
export const SEED_NOTE = "To make this maze again, save this page's link or note your seed.";
export const LINK_COPIED = 'Link copied.';
export const LINK_NOT_COPIED = "Your browser didn't let us copy the link. Here it is to copy yourself:";
export const MOVES_TOO_FEW = `Moves can't be below ${EASY.moves}, Easy's lowest.`;
export const PUSHES_TOO_FEW = `Push-backs can't be below ${EASY.pushes}, Easy's lowest.`;
export const MOVES_NOT_WHOLE = `Moves must be a whole number, ${EASY.moves} or more.`;
export const PUSHES_NOT_WHOLE = `Push-backs must be a whole number, ${EASY.pushes} or more.`;
const BELOW_EASY = `Moves can't be below ${EASY.moves} and push-backs can't be below ${EASY.pushes}, Easy's lowest.`;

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
 * A number of moves or push-backs as typed → a whole number (negative allowed, so it can be refused as below Easy), or
 * null. There is no ceiling: a number too long to hold exactly is still a whole number, far beyond what any maze reaches.
 */
function parseCount(text: string): number | null {
  const t = text.trim();
  if (!/^-?[0-9]+$/.test(t)) return null;
  const n = Number(t);
  if (Number.isFinite(n)) return n;
  return t.startsWith('-') ? -Number.MAX_VALUE : Number.MAX_VALUE;
}

/** What the Maker typed for the moves and push-backs → the numbers, or the reason each field is refused. */
export interface NumberCheck {
  size: Size | null;
  moves: string | null;
  pushes: string | null;
}

/** Check the typed numbers against Easy's floor. There is no upper limit. */
export function checkNumbers(movesText: string, pushesText: string): NumberCheck {
  const askedMoves = parseCount(movesText);
  const askedPushes = parseCount(pushesText);
  const moves = askedMoves === null ? MOVES_NOT_WHOLE : askedMoves < EASY.moves ? MOVES_TOO_FEW : null;
  const pushes = askedPushes === null ? PUSHES_NOT_WHOLE : askedPushes < EASY.pushes ? PUSHES_TOO_FEW : null;
  const ok = moves === null && pushes === null && askedMoves !== null && askedPushes !== null;
  return { size: ok ? { moves: askedMoves, pushes: askedPushes } : null, moves, pushes };
}

/** The preset with these numbers, or null (Custom, or not numbers). */
export function presetOf(movesText: string, pushesText: string): Preset | null {
  const moves = parseCount(movesText);
  const pushes = parseCount(pushesText);
  for (const [name, size] of Object.entries(PRESETS) as Array<[Preset, Size]>) {
    if (size.moves === moves && size.pushes === pushes) return name;
  }
  return null;
}

const plural = (count: number, word: string): string => (count === 1 ? word : `${word}s`);
const sizeText = ({ moves, pushes }: Size): string => `${moves} ${plural(moves, 'move')} and ${pushes} ${plural(pushes, 'push-back')}`;
const span = (fewest: number, most: number, word: string): string =>
  fewest === most ? `${most} ${plural(most, word)}` : `${fewest} to ${most} ${word}s`;

const noFitText = ({ difficulty, suggestion }: NoSeedFits): string =>
  `No maze has ${difficulty.meaning === 'close' ? 'close to' : 'at least'} ${sizeText(difficulty)}. Try ${sizeText(suggestion)}.`;

/** What the typed numbers will give, or what to ask for instead; empty when a number is refused under its field. */
export function rangeText(movesText: string, pushesText: string, meaning: Meaning): string {
  const { size } = checkNumbers(movesText, pushesText);
  if (!size) return '';
  const difficulty: Difficulty = { ...size, meaning };
  const none = noSeedFits(difficulty);
  if (none) return noFitText(none);
  const { fewest, most } = rangeOf(difficulty)!; // some maze fits (checked above)
  return `You'll get ${span(fewest.moves, most.moves, 'move')} and ${span(fewest.pushes, most.pushes, 'push-back')}.`;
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

/** Downloaded files are named after the seed actually used (BR-18). The drawer and the sheet are named by the
 * contexts that make them; Maker Session names what it puts together. */
export const bundleFileName = (seed: number): string => `Gift_Card_Slide_and_Seek_seed${seed}.zip`;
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
      return { alert: BELOW_EASY };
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
