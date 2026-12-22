// What step 2 shows during and after a maze run. Pure: the worker and React live in useMazeRun.js.
import { describeOutcome, outcomeTone, fitSummary } from '../../site/session/session.js';

export const BUILDING = 'Building maze…';
const PHASES = { modelling: 'Modelling drawer…', testing: 'Testing fit…' };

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
    case 'phase':
      return { ...state, status: PHASES[action.phase] ?? state.status };
    case 'invalid':
      return { ...state, ...cleared, running: false, alert: alertFor({ kind: 'invalid-seed', seedEntered: action.seedEntered }) };
    case 'finish': {
      const { outcome } = action;
      if (outcome.kind === 'accepted') {
        // The drawer's files are offered only when it passed every fit test.
        const released = Boolean(outcome.drawer?.released);
        return {
          ...state,
          running: false,
          alert: alertFor(outcome),
          // The status region is the live region: say the run finished and which seed it used.
          status: `Done. Using seed ${outcome.seedUsed}.`,
          result: {
            seedUsed: outcome.seedUsed,
            stats: outcome.stats,
            note: describeOutcome(outcome).note,
            label: outcome.label ?? '',
            summary: released ? fitSummary(outcome.drawer.wallsBlocked) : null,
            released,
            // The map preview; its route stays hidden until the Maker asks (every run starts hidden).
            map: outcome.map ?? null,
            routeShown: false,
          },
        };
      }
      return { ...state, running: false, status: '', result: null, alert: alertFor(outcome) };
    }
    case 'toggle-route':
      return state.result ? { ...state, result: { ...state.result, routeShown: !state.result.routeShown } } : state;
    default:
      return state;
  }
}
