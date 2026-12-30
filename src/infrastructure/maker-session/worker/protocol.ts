// The page and its three workers, for mazes, for print projects and for names on gift tags: the messages they exchange, and the only place
// either side touches the raw worker messaging, so every message between them is checked against these types.
import type { Engraved, PrintProjectRequest, RunOutcome, RunPhase, RunRequest, TagNameRequest } from '../../../domain/maker-session/index.ts';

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

// The project worker and the gift tag worker each do one job and end: one request in, one answer out.

/** What such a worker answers: what it made, or that it couldn't. */
export type Answer<Made> = { type: 'made'; made: Made } | { type: 'failed' };

/** The script of each such worker, with what it is asked and what it makes. */
export interface Jobs {
  'print-project-worker.js': { request: PrintProjectRequest; made: Uint8Array<ArrayBuffer> };
  'gift-tag-worker.js': { request: TagNameRequest; made: Engraved };
}

/** Page side: give the worker its job. The request is copied, so the page keeps its own files. */
export function postJob<Script extends keyof Jobs>(worker: Worker, request: Jobs[Script]['request']): void {
  worker.postMessage(request);
}

/** Page side: hear the worker's answer, or that it broke. */
export function listenForAnswer<Script extends keyof Jobs>(
  worker: Worker, handlers: { answer(answer: Answer<Jobs[Script]['made']>): void; error(): void },
): void {
  worker.onmessage = (event: MessageEvent<Answer<Jobs[Script]['made']>>) => handlers.answer(event.data);
  worker.onerror = (event) => {
    event.preventDefault();
    handlers.error();
  };
}

/** Worker side: answer every job the page gives. One that throws is answered too, or the page would wait forever. `move` names the bytes to hand over. */
function serveJobs<Script extends keyof Jobs>(
  make: (request: Jobs[Script]['request']) => Jobs[Script]['made'] | Promise<Jobs[Script]['made']>, move: (made: Jobs[Script]['made']) => Transferable[],
): void {
  const scope = self as unknown as {
    onmessage: ((event: MessageEvent<Jobs[Script]['request']>) => void) | null;
    postMessage(answer: Answer<Jobs[Script]['made']>, transfer?: Transferable[]): void;
  };
  const answer = async (request: Jobs[Script]['request']) => {
    let made: Jobs[Script]['made'];
    try {
      made = await make(request);
    } catch {
      scope.postMessage({ type: 'failed' });
      return;
    }
    scope.postMessage({ type: 'made', made }, move(made));
  };
  scope.onmessage = ({ data }) => void answer(data);
}

/** Project worker side. */
export const serveProjects = (make: (request: PrintProjectRequest) => Uint8Array<ArrayBuffer>): void =>
  serveJobs<'print-project-worker.js'>(make, (bytes) => [bytes.buffer]);

/** Gift tag worker side. */
export const serveTagNames = (make: (request: TagNameRequest) => Promise<Engraved>): void =>
  serveJobs<'gift-tag-worker.js'>(make, (made) => (made.ok ? [made.stl.buffer] : []));
