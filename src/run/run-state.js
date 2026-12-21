// What step 2 shows during and after a maze run. Pure: the worker and React live in useMazeRun.js.
import { describeOutcome, outcomeTone } from '../../site/session/session.js';

export const BUILDING = 'Building maze…';

export const initialRun = Object.freeze({ running: false, started: false, status: '', alert: null, result: null });

const cleared = { status: '', alert: null, result: null, started: true };

/** alert text + tone for an outcome, or null when there is nothing to warn about. */
function alertFor(outcome) {
  const { alert } = describeOutcome(outcome);
  return alert ? { text: alert, tone: outcomeTone(outcome) } : null;
}

export function runReducer(state, action) {
  switch (action.type) {
    case 'start':
      return { ...state, ...cleared, running: true, status: BUILDING };
    case 'progress':
      return { ...state, status: `${BUILDING} (trying seed ${action.seed})` };
    case 'invalid':
      return { ...state, ...cleared, running: false, alert: alertFor({ kind: 'invalid-seed', seedEntered: action.seedEntered }) };
    case 'finish': {
      const { outcome } = action;
      if (outcome.kind === 'accepted') {
        return {
          ...state,
          running: false,
          alert: null,
          // The status region is the live region: say the run finished and which seed it used.
          status: `Done. Using seed ${outcome.seedUsed}.`,
          result: { seedUsed: outcome.seedUsed, stats: outcome.stats, note: describeOutcome(outcome).note },
        };
      }
      return { ...state, running: false, status: '', result: null, alert: alertFor(outcome) };
    }
    default:
      return state;
  }
}
