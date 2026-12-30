// Maker Session's view of each event from the core: plain data only, so a run's outcome can cross from the worker to
// the page. Maze Accepted carries the drawer's outcome and, for a released drawer only, Solution Sheet Ready.
import type {
  Cell, Difficulty, InvalidSeed, MazeAccepted, MazeKind, MazeRequest, MazeStats,
} from '../maze-design/index.ts';
import type { Fault, FitTestName, LabelStyle } from '../drawer-production/index.ts';
import type { MapWalls } from '../solution-guide/index.ts';

/**
 * One maze run, as the page asks for it: a typed seed or a pick by level, and how to engrave the seed (binary dots
 * when left out). `fault` is test-only; the page never sends it.
 */
export type RunRequest = MazeRequest & { labelStyle?: LabelStyle; fault?: Fault };

export type FileKind = 'stl' | 'png';
/** A file the Maker can save, named by the context that made it; its bytes are transferred, not copied. */
export interface OfferedFile {
  kind: FileKind;
  name: string;
  bytes: ArrayBuffer;
}

/** Drawer Released, as the page sees it: the drawer file to offer. */
export interface DrawerReleasedView {
  released: true;
  wallsBlocked: number;
  file: OfferedFile;
}
/** Fit Test Failed, as the page sees it. */
export interface FitTestFailedView {
  released: false;
  failedTest: FitTestName;
}
/** Solution Sheet Ready, as the page sees it: the sheet to offer for a gift card, and the one for cash. */
export interface SolutionSheetReadyView {
  file: OfferedFile;
  cashFile: OfferedFile;
}

/** The map preview: closed edges, the route, the exit, and the maze's size in positions. */
export interface MazeMap {
  walls: MapWalls;
  route: Cell[];
  exitCol: number;
  cols: number;
  rows: number;
}

/** Maze Accepted, as the page sees it: plain data only (no maze functions), plus the drawer's outcome. */
export type MazeAcceptedView = Omit<MazeAccepted, 'maze'> & {
  mazeKind: MazeKind;
  exitCol: number;
  moveSequence: string;
  difficulty: Difficulty;
  stats: MazeStats;
  /** Always sent by the worker; the page still copes without it and simply shows no map. */
  map?: MazeMap;
  /** The seed label as engraved, and the style it is engraved in. */
  label?: string;
  labelStyle?: LabelStyle;
  drawer?: DrawerReleasedView | FitTestFailedView;
  /** Only with a released drawer: a sheet is never made for a drawer that might fail in the hand. */
  sheet?: SolutionSheetReadyView;
};

/** The run failed in the worker (or the worker could not run). */
export interface RunFailed {
  kind: 'error';
}

export type RunOutcome = MazeAcceptedView | InvalidSeed | RunFailed;

export type RunPhase = 'modelling' | 'testing';
