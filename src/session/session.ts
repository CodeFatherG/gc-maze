// Maker Session: reads what the Maker typed and says what happened in plain language.
import { MAX_SEED, EASY, PRESETS, type Difficulty, type Preset } from '../maze/maze.ts';
import type { RunOutcome } from '../worker/protocol.ts';

/** What the page says about an outcome: a warning, or null when there is nothing to warn about. */
export interface OutcomeMessage {
  alert: string | null;
}

/** How serious an outcome's message is. */
export type OutcomeTone = 'problem' | 'notice' | null;

export const INVALID_SEED_MESSAGE = `Seed must be a whole number from 0 to ${MAX_SEED}.`;
export const NOTHING_CHOSEN = 'Choose a difficulty or enter a seed.';
export const SEED_NOTE = 'Note your seed to make this maze again.';
export const MOVES_TOO_FEW = `Moves can't be below ${EASY.minMoves}, Easy's lowest.`;
export const PUSHES_TOO_FEW = `Push-backs can't be below ${EASY.minPushes}, Easy's lowest.`;
export const MOVES_NOT_WHOLE = `Moves must be a whole number, ${EASY.minMoves} or more.`;
export const PUSHES_NOT_WHOLE = `Push-backs must be a whole number, ${EASY.minPushes} or more.`;
const BELOW_EASY = `Moves can't be below ${EASY.minMoves} and push-backs can't be below ${EASY.minPushes}, Easy's lowest.`;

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
 * A minimum as typed → a whole number (negative allowed, so it can be refused as below Easy), or null. There is no
 * ceiling: a number too long to hold exactly is still a whole number, far beyond what any seed reaches.
 */
function parseMinimum(text: string): number | null {
  const t = text.trim();
  if (!/^-?[0-9]+$/.test(t)) return null;
  const n = Number(t);
  if (Number.isFinite(n)) return n;
  return t.startsWith('-') ? -Number.MAX_VALUE : Number.MAX_VALUE;
}

/** What the Maker typed for the minimums → the difficulty, or the reason each field is refused. */
export interface MinimumCheck {
  difficulty: Difficulty | null;
  moves: string | null;
  pushes: string | null;
}

/** Check the typed minimums against Easy's floor. There is no upper limit. */
export function checkMinimums(movesText: string, pushesText: string): MinimumCheck {
  const minMoves = parseMinimum(movesText);
  const minPushes = parseMinimum(pushesText);
  const moves = minMoves === null ? MOVES_NOT_WHOLE : minMoves < EASY.minMoves ? MOVES_TOO_FEW : null;
  const pushes = minPushes === null ? PUSHES_NOT_WHOLE : minPushes < EASY.minPushes ? PUSHES_TOO_FEW : null;
  const ok = moves === null && pushes === null && minMoves !== null && minPushes !== null;
  return { difficulty: ok ? { minMoves, minPushes } : null, moves, pushes };
}

/** The preset whose numbers the minimums hold, or null (Custom, or not numbers). */
export function presetOf(movesText: string, pushesText: string): Preset | null {
  const minMoves = parseMinimum(movesText);
  const minPushes = parseMinimum(pushesText);
  for (const [name, d] of Object.entries(PRESETS) as Array<[Preset, Difficulty]>) {
    if (d.minMoves === minMoves && d.minPushes === minPushes) return name;
  }
  return null;
}

/** Downloaded files are named after the seed actually used (BR-18). */
export const drawerFileName = (seed: number): string => `3_Card_drawer_seed${seed}.stl`;
export const bundleFileName = (seed: number): string => `Gift_Card_Slide_and_Seek_seed${seed}.zip`;
export const sheetFileName = (seed: number): string => `Solution_sheet_seed${seed}.png`;

/** The fit tests a released drawer passed, in the Maker's words. */
export function fitSummary(wallsBlocked: number, { firstPull = true }: { firstPull?: boolean } = {}): string {
  const tested = `Route clear · Exit clear · All ${wallsBlocked} walls block · No sideways escape · Can't lift or over-push`;
  return firstPull ? `${tested} · First pull clear` : tested;
}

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
    case 'no-seed-fits': {
      const { minMoves, minPushes } = outcome.difficulty;
      const pull = outcome.firstPull ? ' with a first pull' : '';
      return { alert: `No seed has at least ${minMoves} moves and ${minPushes} push-backs${pull}. Lower the minimums.` };
    }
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
