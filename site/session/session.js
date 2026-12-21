// Maker Session: reads what the Maker typed and says what happened in plain language.
import { MAX_SEED } from '../maze/maze.js';

export const INVALID_SEED_MESSAGE = `Seed must be a whole number from 0 to ${MAX_SEED}.`;
const SUGGESTION = 'Turn on search or pick another seed.';

/** Text typed by the Maker → integer 0..65535, or null. Digits only (leading zeros ok). */
export function parseSeed(text) {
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

/** A maze outcome → { alert, note } for the page. */
export function describeOutcome(outcome) {
  switch (outcome.kind) {
    case 'accepted':
      return {
        alert: null,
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
export function outcomeTone(outcome) {
  switch (outcome.kind) {
    case 'accepted':
      return null;
    case 'rejected':
    case 'invalid-seed':
      return 'notice';
    default:
      return 'problem';
  }
}
