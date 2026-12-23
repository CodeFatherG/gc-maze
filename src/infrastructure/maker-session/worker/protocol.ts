// The page and the maze worker: the messages they exchange, and the only place either side touches the raw
// worker messaging, so every message between them is checked against these types.
import type { RunOutcome, RunPhase, RunRequest } from '../../../domain/maker-session/index.ts';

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
