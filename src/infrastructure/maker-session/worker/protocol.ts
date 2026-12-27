// The page and its two workers, for mazes and for print projects: the messages they exchange, and the only place either side touches the raw
// worker messaging, so every message between them is checked against these types.
import type { PrintProjectRequest, RunOutcome, RunPhase, RunRequest } from '../../../domain/maker-session/index.ts';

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

/** What the project worker answers: the file, or that it couldn't be made. */
export type ProjectAnswer = { type: 'made'; bytes: Uint8Array<ArrayBuffer> } | { type: 'failed' };

/** Page side: ask the project worker for one project. The parts are copied, so the page keeps its own. */
export function postProject(worker: Worker, request: PrintProjectRequest): void {
  worker.postMessage(request);
}

/** Page side: hear the project worker's answer, or that it broke. */
export function listenForProject(worker: Worker, handlers: { answer(answer: ProjectAnswer): void; error(): void }): void {
  worker.onmessage = (event: MessageEvent<ProjectAnswer>) => handlers.answer(event.data);
  worker.onerror = (event) => {
    event.preventDefault();
    handlers.error();
  };
}

/** Project worker side: answer every project the page asks for. One that throws is answered too, or the page would wait forever. */
export function serveProjects(make: (request: PrintProjectRequest) => Uint8Array<ArrayBuffer>): void {
  const scope = self as unknown as {
    onmessage: ((event: MessageEvent<PrintProjectRequest>) => void) | null;
    postMessage(answer: ProjectAnswer, transfer?: Transferable[]): void;
  };
  scope.onmessage = ({ data }) => {
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = make(data);
    } catch {
      scope.postMessage({ type: 'failed' });
      return;
    }
    scope.postMessage({ type: 'made', bytes }, [bytes.buffer]);
  };
}
