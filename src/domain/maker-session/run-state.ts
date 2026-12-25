// What steps 2 and 4 show during and after a maze run. Pure: the worker and React live in useMazeRun.ts.
import { DEFAULT_LABEL_STYLE, type LabelStyle } from '../drawer-production/index.ts';
import type { MazeKind, MazeStats, NoSeedFits } from '../maze-design/index.ts';
import type { MazeMap, RunOutcome, RunPhase } from './views.ts';
import {
  describeOutcome, outcomeTone, fitSummary, MAZE_IN_PROGRESS, NO_DRAWER, NO_MAZE_YET, NOTHING_CHOSEN, type OutcomeTone,
} from './session.ts';

export interface RunAlert {
  text: string;
  tone: OutcomeTone;
}
/** What step 2 shows for an accepted maze. */
export interface RunResult {
  seedUsed: number;
  mazeKind: MazeKind;
  stats: MazeStats;
  label: string;
  /** The style of the last drawer made for this maze. The one chosen differs while another is made, or when that broke. */
  labelStyle: LabelStyle;
  summary: string | null;
  released: boolean;
  map: MazeMap | null;
  routeShown: boolean;
}
export interface RunState {
  running: boolean;
  started: boolean;
  status: string;
  alert: RunAlert | null;
  result: RunResult | null;
}
export type RunAction =
  | { type: 'start' }
  /** The maze shown gets a new drawer, in another label style. */
  | { type: 'restyle' }
  | { type: 'phase'; phase: RunPhase }
  /** The page's own seed check failed: the text the Maker typed. */
  | { type: 'invalid'; seedEntered: string }
  /** Neither a difficulty nor a seed was chosen. */
  | { type: 'nothing-chosen' }
  /** No maze fits the difficulty, so there is nothing to run. */
  | { type: 'refused'; outcome: NoSeedFits }
  | { type: 'finish'; outcome: RunOutcome }
  | { type: 'toggle-route' };

export const BUILDING = 'Building maze…';
const PHASES: Record<RunPhase, string> = { modelling: 'Modelling drawer…', testing: 'Testing fit…' };

export const initialRun: Readonly<RunState> = Object.freeze({ running: false, started: false, status: '', alert: null, result: null });

const cleared: Pick<RunState, 'status' | 'alert' | 'result' | 'started'> = { status: '', alert: null, result: null, started: true };

/** alert text + tone for an outcome, or null when there is nothing to warn about. */
function alertFor(outcome: RunOutcome): RunAlert | null {
  const { alert } = describeOutcome(outcome);
  return alert ? { text: alert, tone: outcomeTone(outcome) } : null;
}

/** The same maze with nothing to download. */
const withoutDrawer = (result: RunResult): RunResult => ({ ...result, summary: null, released: false });

export function runReducer(state: RunState, action: RunAction): RunState {
  switch (action.type) {
    case 'start':
      return { ...state, ...cleared, running: true, status: BUILDING };
    case 'restyle':
      // The maze stays on screen; only its drawer is withdrawn.
      if (!state.result) return state;
      return { ...state, running: true, alert: null, status: PHASES.modelling, result: withoutDrawer(state.result) };
    case 'phase':
      return { ...state, status: PHASES[action.phase] ?? state.status };
    case 'invalid':
      return { ...state, ...cleared, running: false, alert: alertFor({ kind: 'invalid-seed', seedEntered: action.seedEntered }) };
    case 'nothing-chosen':
      return { ...state, ...cleared, running: false, alert: { text: NOTHING_CHOSEN, tone: 'notice' } };
    case 'refused':
      return { ...state, ...cleared, running: false, alert: alertFor(action.outcome) };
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
            mazeKind: outcome.mazeKind,
            stats: outcome.stats,
            label: outcome.label ?? '',
            labelStyle: outcome.labelStyle ?? DEFAULT_LABEL_STYLE,
            summary: outcome.drawer?.released ? fitSummary(outcome.drawer.wallsBlocked) : null,
            released,
            // The map preview; its route stays hidden until the Maker asks. A maze already on screen keeps its route as it was.
            map: outcome.map ?? null,
            routeShown: state.result?.routeShown ?? false,
          },
        };
      }
      // Generate has already cleared the maze before; one that was only being restyled stays, to try again.
      return { ...state, running: false, status: '', alert: alertFor(outcome), result: state.result && withoutDrawer(state.result) };
    }
    case 'toggle-route':
      return state.result ? { ...state, result: { ...state.result, routeShown: !state.result.routeShown } } : state;
    default:
      return state;
  }
}

/** Why the full download can't be used yet, in the Maker's words, or null when a released drawer is ready. */
export function whyNoDownload({ running, started, result }: RunState): string | null {
  if (result?.released) return null;
  if (running) return MAZE_IN_PROGRESS;
  return started ? NO_DRAWER : NO_MAZE_YET;
}
