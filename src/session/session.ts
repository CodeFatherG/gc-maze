// Maker Session: reads what the Maker typed and says what happened in plain language.
import { MAX_SEED } from '../maze/maze.ts';
import type { RunOutcome } from '../worker/protocol.ts';

/** What the page says about an outcome: a warning, and a note on which seed was used. */
export interface OutcomeMessage {
  alert: string | null;
  note: string | null;
}

/** How serious an outcome's message is. */
export type OutcomeTone = 'problem' | 'notice' | null;

export const INVALID_SEED_MESSAGE = `Seed must be a whole number from 0 to ${MAX_SEED}.`;
const SUGGESTION = 'Turn on search or pick another seed.';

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

/** Downloaded files are named after the seed actually used (BR-18). */
export const drawerFileName = (seed: number): string => `3_Card_drawer_seed${seed}.stl`;
export const bundleFileName = (seed: number): string => `Gift_Card_Slide_and_Seek_seed${seed}.zip`;
export const sheetFileName = (seed: number): string => `Solution_sheet_seed${seed}.png`;

/** The fit tests a released drawer passed, in the Maker's words. */
export function fitSummary(wallsBlocked: number): string {
  return `Route clear · Exit clear · All ${wallsBlocked} walls block · No sideways escape · Can't lift or over-push · First pull clear`;
}

/** A maze outcome → { alert, note } for the page. */
export function describeOutcome(outcome: RunOutcome): OutcomeMessage {
  switch (outcome.kind) {
    case 'accepted':
      return {
        alert:
          outcome.drawer && !outcome.drawer.released
            ? `Seed ${outcome.seedUsed}'s drawer failed the fit test '${outcome.drawer.failedTest}', so it can't be downloaded. Please try another seed.`
            : null,
        note:
          outcome.seedUsed === outcome.seedEntered
            ? null
            : `Seed ${outcome.seedEntered} didn't pass, so I used seed ${outcome.seedUsed}`,
      };
    case 'rejected':
      return {
        alert:
          outcome.reason === 'no-first-pull'
            ? `Seed ${outcome.seedEntered}'s first move isn't a pull, so its number couldn't be seen. ${SUGGESTION}`
            : `Seed ${outcome.seedEntered} is too easy. ${SUGGESTION}`,
        note: null,
      };
    case 'exhausted':
      return {
        alert: `No seed from ${outcome.seedEntered} to ${MAX_SEED} passed. Pick a lower seed.`,
        note: null,
      };
    case 'invalid-seed':
      return { alert: INVALID_SEED_MESSAGE, note: null };
    default:
      return { alert: 'Something went wrong while building the maze. Please try again.', note: null };
  }
}

/** How serious an outcome's message is: a seed that won't work is a notice; no seed or a failed run is a problem. */
export function outcomeTone(outcome: RunOutcome): OutcomeTone {
  switch (outcome.kind) {
    case 'accepted':
      // A maze that passed has nothing to warn about, unless its drawer then failed a fit test.
      return outcome.drawer && !outcome.drawer.released ? 'problem' : null;
    case 'rejected':
    case 'invalid-seed':
      return 'notice';
    default:
      return 'problem';
  }
}
