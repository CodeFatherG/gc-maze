// Maker Session: one run, from a maze request to the outcome the page shows. Maze Design gives the maze, Drawer
// Production the drawer and Solution Guide the sheet, in that order. The sheet is made only for a released drawer, so
// nothing that might fail in the hand can be printed. The maze worker runs this off the page's main thread.
// Not exported from this context's index: the page must never load the geometry kernel or the route tables.
import { GRIDS, prepareMazes, requestMaze, type MazeAccepted, type MazeOutcome } from '../../domain/maze-design/index.ts';
import { DEFAULT_LABEL_STYLE, labelHasDots } from '../../domain/drawer-production/index.ts';
import { licenceLine } from '../../domain/print-kit/index.ts';
import { mapWalls } from '../../domain/solution-guide/index.ts';
import { releaseDrawer, warmUpDrawers } from '../drawer-production/index.ts';
import { makeSolutionSheet, type SheetPainter } from '../solution-guide/index.ts';
import type { MazeAcceptedView, RunOutcome, RunPhase, RunRequest } from '../../domain/maker-session/index.ts';

export interface RunOptions {
  /** Hears the drawer's phases as they start. */
  onPhase?: (phase: RunPhase) => void;
  /** Paints the solution sheet; the canvas painter when left out. */
  paint?: SheetPainter;
}

/**
 * Get ready for the first run: start loading the drawer kernel and box, and while the kernel downloads, build what mazes
 * are made from. A failure here is silent; the run that needs them tries again and reports it then.
 */
export function prepareRuns(): void {
  warmUpDrawers().catch(() => {});
  try {
    prepareMazes();
  } catch {
    // The next run builds them again.
  }
}

/** Carry one request through the maze, the drawer and the sheet. Any failure is a failed run, never a throw. */
export async function runMaze(request: RunRequest, { onPhase, paint }: RunOptions = {}): Promise<RunOutcome> {
  try {
    const { fault, labelStyle = DEFAULT_LABEL_STYLE, ...asked } = request;
    const outcome = requestMaze(asked);
    if (outcome.kind !== 'accepted') return toPlain(outcome);
    const drawer = await releaseDrawer(outcome.maze, { labelStyle, onPhase, fault });
    const view: MazeAcceptedView = { ...acceptedView(outcome), label: drawer.label, labelStyle };
    if (!drawer.released) return { ...view, drawer: { released: false, failedTest: drawer.failedTest } };
    const sheet = await makeSolutionSheet(outcome.maze, { text: drawer.label, dots: labelHasDots(labelStyle) }, licenceLine(), paint);
    return {
      ...view,
      drawer: { released: true, wallsBlocked: drawer.wallsBlocked, file: { kind: 'stl', name: drawer.fileName, bytes: exactBytes(drawer.stl) } },
      sheet: { file: { kind: 'png', name: sheet.fileName, bytes: exactBytes(sheet.png) } },
    };
  } catch {
    return { kind: 'error' };
  }
}

/** A file's own buffer: the view's bytes alone, copied only when the view shares a larger buffer. */
function exactBytes(view: Uint8Array<ArrayBuffer>): ArrayBuffer {
  const whole = view.byteOffset === 0 && view.byteLength === view.buffer.byteLength;
  return whole ? view.buffer : view.slice().buffer;
}

/** Outcomes carry the maze (with its isOpen function); the page gets only plain data, map included. */
function toPlain(outcome: MazeOutcome): RunOutcome {
  return outcome.kind === 'accepted' ? acceptedView(outcome) : { ...outcome };
}

function acceptedView(outcome: MazeAccepted): MazeAcceptedView {
  const { maze, ...rest } = outcome;
  const { cols, rows } = GRIDS[maze.mazeKind];
  return {
    ...rest,
    mazeKind: maze.mazeKind,
    exitCol: maze.exitCol,
    moveSequence: maze.moveSequence,
    stats: { ...maze.stats },
    map: {
      walls: mapWalls(maze.isOpen, maze.exitCol, maze.mazeKind), route: maze.route.map(([c, r]) => [c, r]), exitCol: maze.exitCol, cols, rows,
    },
  };
}
