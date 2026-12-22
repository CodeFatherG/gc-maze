// The page and the maze worker: the messages they exchange, and the only place either side touches the raw
// worker messaging, so every message between them is checked against these types.
import type { Cell, InvalidDifficulty, InvalidSeed, MazeAccepted, MazeRequest, MazeStats, NoSeedFits } from '../../../domain/maze-design/maze.ts';
import type { Fault } from '../../../domain/drawer-production/make-drawer.ts';
import type { FitTestName } from '../../../domain/drawer-production/fit-tests.ts';
import type { LabelStyle } from '../../../domain/drawer-production/label.ts';
import type { MapWalls } from '../../../domain/solution-guide/solution.ts';

/**
 * One maze run, as the page asks for it: a typed seed or a pick by difficulty, and how to engrave the seed (binary dots
 * when left out). `fault` is test-only; the page never sends it.
 */
export type RunRequest = MazeRequest & { labelStyle?: LabelStyle; fault?: Fault };

export type FileKind = 'stl' | 'png';
/** A file the Maker can save; its bytes are transferred, not copied. */
export interface DrawerFile {
  kind: FileKind;
  name: string;
  bytes: ArrayBuffer;
}

/** Drawer Released, as the page sees it: the files to offer. */
export interface DrawerReleasedView {
  released: true;
  wallsBlocked: number;
  files: DrawerFile[];
}
/** Fit Test Failed, as the page sees it. */
export interface FitTestFailedView {
  released: false;
  failedTest: FitTestName;
}

/** The map preview: closed edges, the route, and the exit. */
export interface MazeMap {
  walls: MapWalls;
  route: Cell[];
  exitCol: number;
}

/** Maze Accepted, as the page sees it: plain data only (no maze functions), plus the drawer's outcome. */
export type MazeAcceptedView = Omit<MazeAccepted, 'maze'> & {
  exitCol: number;
  moveSequence: string;
  stats: MazeStats;
  /** Always sent by the worker; the page still copes without it and simply shows no map. */
  map?: MazeMap;
  /** The seed label as engraved, and the style it is engraved in. */
  label?: string;
  labelStyle?: LabelStyle;
  drawer?: DrawerReleasedView | FitTestFailedView;
};

/** The run failed in the worker (or the worker could not run). */
export interface RunFailed {
  kind: 'error';
}

export type RunOutcome = MazeAcceptedView | InvalidSeed | InvalidDifficulty | NoSeedFits | RunFailed;

export type RunPhase = 'modelling' | 'testing';

export type WorkerMessage =
  | { type: 'phase'; phase: RunPhase }
  | { type: 'done'; outcome: RunOutcome };

/** Page side: send one run to the worker. */
export function postRun(worker: Worker, request: RunRequest): void {
  worker.postMessage(request);
}

/**
 * Page side: hear the worker's messages and failures. Handlers are set as properties, not with
 * addEventListener, since a stand-in Worker may offer only these. A failure is marked handled, so the
 * browser does not also report it as an uncaught error.
 */
export function listen(worker: Worker, handlers: { message(message: WorkerMessage): void; error(): void }): void {
  worker.onmessage = (event: MessageEvent<WorkerMessage>) => handlers.message(event.data);
  worker.onerror = (event) => {
    event.preventDefault();
    handlers.error();
  };
}

/** What the worker uses of its global scope. */
interface WorkerScope {
  onmessage: ((event: MessageEvent<RunRequest>) => void) | null;
  postMessage(message: WorkerMessage, transfer?: Transferable[]): void;
}
// The page's DOM types and the worker's types can't be loaded together, so the worker's `self` is
// described here once, with only what it uses.
const workerScope = (): WorkerScope => self as unknown as WorkerScope;

/** Worker side: handle every run the page sends. */
export function serveRuns(handler: (request: RunRequest) => void | Promise<void>): void {
  workerScope().onmessage = ({ data }) => {
    void handler(data);
  };
}

/** Worker side: send a message to the page, transferring the given buffers. */
export function send(message: WorkerMessage, transfer: Transferable[] = []): void {
  workerScope().postMessage(message, transfer);
}
