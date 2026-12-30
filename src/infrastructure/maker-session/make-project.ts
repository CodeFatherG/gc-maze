// Maker Session: has a print project made off the page's main thread.
import type { PrintProjectRequest } from '../../domain/maker-session/index.ts';
import { askWorker } from './ask-worker.ts';

/** The project's bytes. Rejects when it can't be made, and as soon as `signal` aborts. */
export const makeProject = (request: PrintProjectRequest, signal: AbortSignal): Promise<Uint8Array> =>
  askWorker('print-project-worker.js', request, signal);
